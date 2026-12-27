import { prisma as defaultPrisma } from '../../config/prisma.js';
import { createHttpError } from '../../middleware/errorHandler.js';
import * as defaultAiService from '../ai/service.js';
import { detectRealFileType, extractResumeText } from '../resume/service.js';
import {
  collectCandidateSkills,
  computeResumeScore,
  computeWeightedJdScore,
  extractRelevantItems,
  matchSkillList,
} from './scoring.js';
import {
  evaluateGovernmentEligibility,
  getMissingEligibilityFields,
  isJobClosed,
} from './eligibility.js';

export async function getPredefinedJobs(deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  return prisma.jobListing.findMany({
    where: { isPredefined: true, isActive: true, isDeleted: false },
    orderBy: { id: 'asc' },
  });
}

export async function analyzeSelectedJd(userId, payload, file = null, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const aiService = deps.aiService || defaultAiService;

  const latestResume = await prisma.resume.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'desc' },
    include: { profile: true },
  });

  if (!latestResume || !latestResume.profile) {
    throw createHttpError(
      400,
      'Please upload and parse your resume before running JD matching.'
    );
  }

  let jdText = payload?.jdText || '';
  let customTitle = payload?.customTitle || null;
  let jobListingId = payload?.jobListingId || null;

  if (file) {
    const fileType = detectRealFileType(file.buffer);
    if (!fileType) {
      throw createHttpError(400, 'Invalid JD file. Only real PDF and DOCX files are allowed.');
    }
    jdText = await extractResumeText(file.buffer, fileType, deps);
    if (!customTitle) {
      customTitle = file.originalname.replace(/\.(pdf|docx)$/i, '');
    }
  } else if (jobListingId) {
    const job = await prisma.jobListing.findUnique({ where: { id: Number(jobListingId) } });
    if (!job || !job.isActive) {
      throw createHttpError(404, 'Selected predefined job was not found.');
    }
    jdText = `${job.title} at ${job.company} (${job.location})\n${job.jdText}\nRequired Skills: ${(job.requiredSkills || []).join(', ')}\nPreferred Technologies: ${(job.preferredTechnologies || []).join(', ')}\nEducation: ${job.educationReq || 'Not specified'}\nExperience: ${job.experienceMin} to ${job.experienceMax ?? job.experienceMin} years`;
    customTitle = `${job.title} — ${job.company}`;
  }

  if (!jdText || jdText.trim().length < 20) {
    throw createHttpError(400, 'Job description text must be at least 20 characters.');
  }

  // Call Gemini via AI module only. If any AI call fails, abort and save nothing.
  const jdExtracted = await aiService.extractJdRequirements(jdText);
  const jdEmbedding = await aiService.generateEmbedding(jdText);

  const scored = computeWeightedJdScore({
    profile: latestResume.profile,
    resumeEmbedding: latestResume.profile.embedding,
    jdExtracted,
    jdEmbedding,
  });

  const resumeScoreResult = computeResumeScore(latestResume.profile);
  const { relevantProjects, relevantExperience, keywordGaps } = extractRelevantItems(
    latestResume.profile,
    latestResume.rawText,
    jdExtracted
  );

  let aiFeedback = null;
  try {
    aiFeedback = await aiService.generateJdImprovements({
      jdText,
      profile: latestResume.profile,
      missingSkills: scored.missingSkills,
      keywordGaps,
      finalMatchPercent: scored.finalMatchPercent,
    });
  } catch (err) {
    console.warn('[JD Match] Improvement suggestions failed, saving scores without suggestions:', err?.message);
  }

  const saved = await prisma.$transaction(async (tx) => {
    await tx.resume.update({
      where: { id: latestResume.id },
      data: {
        resumeScore: resumeScoreResult.total,
        scoreDetails: resumeScoreResult.breakdown,
      },
    });

    const jdAnalysis = await tx.jdAnalysis.create({
      data: {
        userId,
        resumeId: latestResume.id,
        jobListingId: jobListingId ? Number(jobListingId) : null,
        customTitle,
        jdText,
        skillScore: scored.skillScore,
        technologyScore: scored.technologyScore,
        experienceScore: scored.experienceScore,
        educationScore: scored.educationScore,
        semanticSimilarity: scored.semanticSimilarity,
        finalMatchPercent: scored.finalMatchPercent,
        breakdown: scored.breakdown,
        matchingSkills: scored.matchingSkills,
        missingSkills: scored.missingSkills,
        keywordGaps,
        relevantExperience,
        relevantProjects,
        improvements: aiFeedback ? aiFeedback.improvements : [],
        aiUsed: true,
        isFallback: false,
        aiExplanation: aiFeedback ? aiFeedback.aiExplanation : null,
      },
    });

    await tx.matchResult.create({
      data: {
        userId,
        resumeId: latestResume.id,
        matchType: 'selected_jd',
        jobListingId: jobListingId ? Number(jobListingId) : null,
        matchPercent: scored.finalMatchPercent,
        matchingSkills: scored.matchingSkills,
        missingSkills: scored.missingSkills,
        aiExplanation: aiFeedback ? aiFeedback.aiExplanation : null,
        isFallback: false,
      },
    });

    return jdAnalysis;
  });

  return formatAnalysisResponse(saved, scored.breakdown, resumeScoreResult);
}

export async function retryJdSuggestions(userId, analysisId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const aiService = deps.aiService || defaultAiService;

  const analysis = await prisma.jdAnalysis.findUnique({
    where: { id: Number(analysisId) },
    include: {
      resume: {
        include: { profile: true },
      },
    },
  });

  if (!analysis || analysis.userId !== userId) {
    throw createHttpError(404, 'JD analysis not found.');
  }

  const aiFeedback = await aiService.generateJdImprovements({
    jdText: analysis.jdText,
    profile: analysis.resume?.profile || {},
    missingSkills: analysis.missingSkills || [],
    keywordGaps: analysis.keywordGaps || [],
    finalMatchPercent: analysis.finalMatchPercent,
  });

  const updated = await prisma.jdAnalysis.update({
    where: { id: analysis.id },
    data: {
      improvements: aiFeedback.improvements,
      aiExplanation: aiFeedback.aiExplanation,
    },
  });

  const breakdown = Array.isArray(updated.breakdown) ? updated.breakdown : [];
  const resumeScoreResult = {
    total: analysis.resume?.resumeScore ?? null,
    breakdown: analysis.resume?.scoreDetails ?? null,
  };

  return formatAnalysisResponse(updated, breakdown, resumeScoreResult);
}

export async function getLatestJdAnalysis(userId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;

  const activeResume = await prisma.resume.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });

  const latest = await prisma.jdAnalysis.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      resume: {
        select: { id: true, fileName: true, resumeScore: true, scoreDetails: true },
      },
    },
  });

  if (!latest) return { analysis: null, resumeChanged: false };

  if (activeResume && latest.resumeId !== activeResume.id) {
    return {
      analysis: null,
      resumeChanged: true,
      staleAnalysis: {
        id: latest.id,
        customTitle: latest.customTitle || 'Custom Job Description',
        finalMatchPercent: latest.finalMatchPercent,
        createdAt: latest.createdAt,
      },
    };
  }

  const breakdown = Array.isArray(latest.breakdown)
    ? latest.breakdown
    : [
        { key: 'skill', label: 'Required Skills', active: latest.skillScore > 0 || (latest.missingSkills?.length || 0) > 0, score: latest.skillScore, baseWeightPercent: 40 },
        { key: 'technology', label: 'Technologies', active: latest.technologyScore > 0, score: latest.technologyScore, baseWeightPercent: 20 },
        { key: 'experience', label: 'Experience', active: latest.experienceScore > 0, score: latest.experienceScore, baseWeightPercent: 15 },
        { key: 'education', label: 'Education', active: latest.educationScore > 0, score: latest.educationScore, baseWeightPercent: 10 },
        { key: 'semantic', label: 'Semantic Similarity', active: true, score: latest.semanticSimilarity, baseWeightPercent: 15 },
      ];

  const resumeScoreResult = {
    total: latest.resume?.resumeScore ?? null,
    breakdown: latest.resume?.scoreDetails ?? null,
  };

  return {
    analysis: formatAnalysisResponse(latest, breakdown, resumeScoreResult),
    resumeChanged: false,
  };
}

export async function recalculateJdAnalysis(userId, analysisId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;

  const existing = await prisma.jdAnalysis.findUnique({
    where: { id: Number(analysisId) },
  });

  if (!existing || existing.userId !== userId) {
    throw createHttpError(404, 'Previous JD analysis not found.');
  }

  return analyzeSelectedJd(
    userId,
    {
      jobListingId: existing.jobListingId || undefined,
      customTitle: existing.customTitle || undefined,
      jdText: existing.jdText,
    },
    null,
    deps
  );
}

function formatAnalysisResponse(analysis, breakdown, resumeScoreResult) {
  return {
    id: analysis.id,
    jobListingId: analysis.jobListingId,
    customTitle: analysis.customTitle || 'Custom Job Description',
    finalMatchPercent: analysis.finalMatchPercent,
    breakdown,
    matchingSkills: analysis.matchingSkills || [],
    missingSkills: analysis.missingSkills || [],
    keywordGaps: analysis.keywordGaps || [],
    relevantExperience: analysis.relevantExperience || [],
    relevantProjects: analysis.relevantProjects || [],
    improvements: analysis.improvements || [],
    aiExplanation: analysis.aiExplanation || null,
    suggestionsAvailable: Boolean(
      analysis.aiExplanation || (Array.isArray(analysis.improvements) && analysis.improvements.length > 0)
    ),
    resumeScore: resumeScoreResult,
    createdAt: analysis.createdAt,
  };
}

export async function getRecommendedJobs(userId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const aiService = deps.aiService || defaultAiService;

  const latestResume = await prisma.resume.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'desc' },
    include: { profile: true },
  });

  if (!latestResume || !latestResume.profile) {
    throw createHttpError(
      400,
      'Please upload and parse your resume before viewing job recommendations.'
    );
  }

  const jobs = await prisma.jobListing.findMany({
    where: { isActive: true, isDeleted: false },
    orderBy: { id: 'asc' },
  });

  if (jobs.length === 0) {
    return { jobs: [] };
  }

  const scoredJobs = jobs
    .map((job) => {
      const scored = computeWeightedJdScore({
        profile: latestResume.profile,
        resumeEmbedding: null,
        jdExtracted: {
          requiredSkills: job.requiredSkills || [],
          requiredTechnologies: job.preferredTechnologies || [],
          requiredExperienceMonths: job.experienceMin > 0 ? job.experienceMin * 12 : null,
          educationRequirement: {
            required: Boolean(job.educationReq),
            level: job.educationReq || null,
            fields: [],
          },
          keywords: [],
        },
        jdEmbedding: null,
      });

      const closed = isJobClosed(job.closingDate);
      return {
        id: job.id,
        slug: job.slug,
        title: job.title,
        company: job.company,
        location: job.location,
        experienceMin: job.experienceMin,
        experienceMax: job.experienceMax,
        closingDate: job.closingDate,
        lastVerified: job.lastVerified,
        isClosed: closed,
        statusLabel: closed ? 'Closed' : null,
        matchPercent: scored.finalMatchPercent,
        matchingSkills: scored.matchingSkills,
        missingSkills: scored.missingSkills,
      };
    })
    .sort((a, b) => b.matchPercent - a.matchPercent);

  // If Gemini fails, throw 502 and save nothing. Never return made-up explanations.
  const explanations = await aiService.generateJobMatchExplanations({
    profile: latestResume.profile,
    jobs: scoredJobs,
  });

  const enriched = scoredJobs.map((job) => ({
    ...job,
    aiExplanation: explanations[job.id] || '',
  }));

  await prisma.$transaction(async (tx) => {
    await tx.matchResult.deleteMany({
      where: { userId, matchType: 'dataset_job' },
    });
    await tx.matchResult.createMany({
      data: enriched.map((job) => ({
        userId,
        resumeId: latestResume.id,
        matchType: 'dataset_job',
        jobListingId: job.id,
        matchPercent: job.matchPercent,
        matchingSkills: job.matchingSkills,
        missingSkills: job.missingSkills,
        aiExplanation: job.aiExplanation,
        isFallback: false,
      })),
    });
  });

  return { jobs: enriched };
}

export async function saveCandidateEligibility(userId, eligibilityData, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;

  const latestResume = await prisma.resume.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'desc' },
    include: { profile: true },
  });

  if (!latestResume || !latestResume.profile) {
    throw createHttpError(
      400,
      'Please upload and parse your resume before saving eligibility details.'
    );
  }

  const updated = await prisma.resumeProfile.update({
    where: { id: latestResume.profile.id },
    data: { eligibilityInfo: eligibilityData },
  });

  return { eligibilityInfo: updated.eligibilityInfo };
}

const ELIGIBILITY_RANK = {
  ELIGIBLE: 0,
  CANNOT_DETERMINE: 1,
  NOT_ELIGIBLE: 2,
};

export async function getRecommendedGovJobs(userId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const aiService = deps.aiService || defaultAiService;

  const latestResume = await prisma.resume.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'desc' },
    include: { profile: true },
  });

  if (!latestResume || !latestResume.profile) {
    throw createHttpError(
      400,
      'Please upload and parse your resume before viewing government job recommendations.'
    );
  }

  const govJobs = await prisma.governmentJob.findMany({
    where: { isActive: true, isDeleted: false },
    include: { eligibilityRule: true },
    orderBy: { id: 'asc' },
  });

  if (govJobs.length === 0) {
    return {
      needsEligibilityInfo: false,
      missingFields: [],
      eligibilityInfo: latestResume.profile.eligibilityInfo || {},
      jobs: [],
    };
  }

  const eligibilityInfo = latestResume.profile.eligibilityInfo || {};
  const missingFields = getMissingEligibilityFields(eligibilityInfo, govJobs);

  if (missingFields.length > 0) {
    return {
      needsEligibilityInfo: true,
      missingFields,
      eligibilityInfo,
      jobs: [],
    };
  }

  const candidateSkills = collectCandidateSkills(latestResume.profile);

  const evaluated = govJobs
    .map((job) => {
      const eligibility = evaluateGovernmentEligibility(eligibilityInfo, job.eligibilityRule);
      const skillMatch = matchSkillList(job.requiredSkills || [], candidateSkills);
      const closed = isJobClosed(job.closingDate);

      return {
        id: job.id,
        slug: job.slug,
        organization: job.organization,
        title: job.title,
        qualification: job.qualification,
        requiredSkills: job.requiredSkills || [],
        recruitmentProcess: job.recruitmentProcess,
        officialNotificationUrl: job.officialNotificationUrl,
        closingDate: job.closingDate,
        lastVerified: job.lastVerified,
        isClosed: closed,
        statusLabel: closed ? 'Closed' : null,
        eligibilityStatus: eligibility.status,
        eligibilityReasons: eligibility.reasons,
        matchPercent: skillMatch.score,
        matchingSkills: skillMatch.matched,
        missingSkills: skillMatch.missing,
      };
    })
    .sort((a, b) => {
      const rankDiff = ELIGIBILITY_RANK[a.eligibilityStatus] - ELIGIBILITY_RANK[b.eligibilityStatus];
      if (rankDiff !== 0) return rankDiff;
      return b.matchPercent - a.matchPercent;
    });

  // If Gemini fails, throw 502 and save nothing. Never return made-up explanations.
  const explanations = await aiService.generateGovJobExplanations({
    profile: latestResume.profile,
    eligibilityInfo,
    govJobs: evaluated,
  });

  const enriched = evaluated.map((job) => ({
    ...job,
    aiExplanation: explanations[job.id] || '',
  }));

  await prisma.$transaction(async (tx) => {
    await tx.matchResult.deleteMany({
      where: { userId, matchType: 'government_job' },
    });
    await tx.matchResult.createMany({
      data: enriched.map((job) => ({
        userId,
        resumeId: latestResume.id,
        matchType: 'government_job',
        governmentJobId: job.id,
        matchPercent: job.matchPercent,
        eligibilityStatus: job.eligibilityStatus,
        eligibilityReason: job.eligibilityReasons,
        matchingSkills: job.matchingSkills,
        missingSkills: job.missingSkills,
        aiExplanation: job.aiExplanation,
        isFallback: false,
      })),
    });
  });

  return {
    needsEligibilityInfo: false,
    missingFields: [],
    eligibilityInfo,
    jobs: enriched,
  };
}
