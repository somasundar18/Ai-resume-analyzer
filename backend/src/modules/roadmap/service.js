import { prisma as defaultPrisma } from '../../config/prisma.js';
import { createHttpError } from '../../middleware/errorHandler.js';
import * as defaultAiService from '../ai/service.js';

async function gatherGapContext(prisma, userId) {
  const activeResume = await prisma.resume.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'desc' },
    include: { profile: true },
  });

  if (!activeResume || !activeResume.profile) {
    throw createHttpError(
      400,
      'Please upload and parse your resume before generating learning recommendations or a roadmap.'
    );
  }

  const jdAnalyses = await prisma.jdAnalysis.findMany({
    where: { userId, resumeId: activeResume.id },
    orderBy: { createdAt: 'desc' },
    take: 3,
  });

  const matchResults = await prisma.matchResult.findMany({
    where: { userId, resumeId: activeResume.id },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  const latestCompletedInterview = await prisma.interviewSession.findFirst({
    where: { userId, interviewStatus: 'COMPLETED' },
    orderBy: { completedAt: 'desc' },
    include: { scores: true, answers: true },
  });

  const jdGaps = Array.from(
    new Set(
      jdAnalyses.flatMap((a) => [...(a.missingSkills || []), ...(a.keywordGaps || [])])
    )
  );
  const jobGaps = Array.from(
    new Set(matchResults.flatMap((m) => m.missingSkills || []))
  );

  const interviewWeaknesses = [];
  if (latestCompletedInterview) {
    for (const sc of latestCompletedInterview.scores || []) {
      if (sc.score < 70) {
        interviewWeaknesses.push(`${sc.module} module scored ${sc.score}%`);
      }
    }
    for (const ans of latestCompletedInterview.answers || []) {
      for (const imp of ans.evaluation?.improvements || []) {
        if (imp) interviewWeaknesses.push(imp);
      }
    }
  }

  return {
    activeResume,
    jdGaps,
    jobGaps,
    interviewWeaknesses: Array.from(new Set(interviewWeaknesses)).slice(0, 12),
  };
}

export async function getLearningRecommendations(userId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;

  const activeResume = await prisma.resume.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });

  const latest = await prisma.recommendation.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  if (!latest) {
    return { recommendations: [], resumeChanged: false };
  }

  if (activeResume && latest.resumeId !== activeResume.id) {
    return { recommendations: [], resumeChanged: true };
  }

  const batch = await prisma.recommendation.findMany({
    where: { userId, resumeId: latest.resumeId },
    orderBy: { id: 'asc' },
  });

  return { recommendations: batch, resumeChanged: false };
}

export async function createLearningRecommendations(userId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const aiService = deps.aiService || defaultAiService;

  const { activeResume, jdGaps, jobGaps, interviewWeaknesses } = await gatherGapContext(
    prisma,
    userId
  );

  const aiResult = await aiService.generateLearningRecommendations({
    profile: activeResume.profile,
    jdGaps,
    jobGaps,
    interviewWeaknesses,
  });

  const saved = await prisma.$transaction(async (tx) => {
    await tx.recommendation.deleteMany({
      where: { userId, resumeId: activeResume.id },
    });

    const created = [];
    for (const rec of aiResult.recommendations) {
      const row = await tx.recommendation.create({
        data: {
          userId,
          resumeId: activeResume.id,
          category: rec.category,
          title: rec.title,
          description: rec.description,
          priority: rec.priority,
          skills: rec.skills,
          resources: rec.practiceTasks,
          isFallback: false,
        },
      });
      created.push(row);
    }
    return created;
  });

  return { recommendations: saved, resumeChanged: false };
}

export async function getRoadmap(userId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;

  const activeResume = await prisma.resume.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });

  const latest = await prisma.roadmap.findFirst({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
  });

  if (!latest) {
    return { roadmap: null, resumeChanged: false };
  }

  if (activeResume && latest.resumeId !== activeResume.id) {
    return {
      roadmap: null,
      resumeChanged: true,
      staleTargetRole: latest.targetRole,
    };
  }

  return { roadmap: latest, resumeChanged: false };
}

export async function createRoadmap(userId, { targetRole }, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const aiService = deps.aiService || defaultAiService;

  const { activeResume, jdGaps, jobGaps, interviewWeaknesses } = await gatherGapContext(
    prisma,
    userId
  );

  const aiResult = await aiService.generateRoadmap({
    targetRole,
    profile: activeResume.profile,
    jdGaps,
    jobGaps,
    interviewWeaknesses,
  });

  const roadmap = await prisma.roadmap.create({
    data: {
      userId,
      resumeId: activeResume.id,
      targetRole,
      phases: aiResult.phases,
      summary: aiResult.summary,
      isFallback: false,
    },
  });

  return { roadmap, resumeChanged: false };
}
