import { prisma as defaultPrisma } from '../../config/prisma.js';
import { createHttpError } from '../../middleware/errorHandler.js';
import * as defaultAiService from '../ai/service.js';
import { detectRealFileType, extractResumeText } from '../resume/service.js';
import {
  computeResumeScore,
  computeWeightedJdScore,
  extractRelevantItems,
} from './scoring.js';

export async function getPredefinedJobs(deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  return prisma.jobListing.findMany({
    where: { isPredefined: true, isActive: true },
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

  const aiFeedback = await aiService.generateJdImprovements({
    jdText,
    profile: latestResume.profile,
    missingSkills: scored.missingSkills,
    keywordGaps,
    finalMatchPercent: scored.finalMatchPercent,
  });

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
        matchingSkills: scored.matchingSkills,
        missingSkills: scored.missingSkills,
        keywordGaps,
        relevantExperience,
        relevantProjects,
        improvements: aiFeedback.improvements,
        aiUsed: true,
        isFallback: false,
        aiExplanation: aiFeedback.aiExplanation,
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
        aiExplanation: aiFeedback.aiExplanation,
        isFallback: false,
      },
    });

    return jdAnalysis;
  });

  return formatAnalysisResponse(saved, scored.breakdown, resumeScoreResult);
}

export async function getLatestJdAnalysis(userId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;

  const latest = await prisma.jdAnalysis.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      resume: {
        select: { id: true, fileName: true, resumeScore: true, scoreDetails: true },
      },
    },
  });

  if (!latest) return { analysis: null };

  const breakdown = [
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
  };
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
    aiExplanation: analysis.aiExplanation,
    resumeScore: resumeScoreResult,
    createdAt: analysis.createdAt,
  };
}
