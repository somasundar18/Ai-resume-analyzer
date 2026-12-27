import { prisma as defaultPrisma } from '../../config/prisma.js';
import { createHttpError } from '../../middleware/errorHandler.js';
import * as defaultAiService from '../ai/service.js';
import {
  computeAdaptiveStep,
  computeReadinessScore,
  getCodingLanguagesForProfile,
  getRemainingSeconds,
  INTERVIEW_MODULES,
  MODULE_CONFIG,
} from './config.js';

async function getCandidateProfile(prisma, userId) {
  const resume = await prisma.resume.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'desc' },
    include: { profile: true },
  });
  return resume?.profile || null;
}

async function buildSessionState(prisma, session, profile = null) {
  const modConfig = MODULE_CONFIG[session.currentModule];
  const remainingSeconds =
    session.interviewStatus === 'COMPLETED'
      ? 0
      : getRemainingSeconds(session.moduleStartedAt, modConfig.durationSeconds);

  const questions = await prisma.interviewQuestion.findMany({
    where: { sessionId: session.id, module: session.currentModule },
    orderBy: { questionNumber: 'asc' },
    include: { answers: true },
  });

  const currentQuestionObj =
    questions.find((q) => q.questionNumber === session.currentQuestion) ||
    questions[questions.length - 1] ||
    null;

  const answeredInModule = questions.filter((q) => q.answers && q.answers.length > 0).length;
  const moduleCompleted =
    session.interviewStatus === 'IN_PROGRESS' && answeredInModule >= modConfig.questionCount;

  const scores = await prisma.interviewScore.findMany({
    where: { sessionId: session.id },
  });

  const lastAnswer = currentQuestionObj?.answers?.[0] || null;

  return {
    session: {
      id: session.id,
      targetRole: session.targetRole,
      currentModule: session.currentModule,
      currentQuestion: session.currentQuestion,
      questionNumber: session.questionNumber,
      difficulty: session.difficulty,
      answerScore: session.answerScore,
      completedModules: session.completedModules || [],
      interviewStatus: session.interviewStatus,
      readinessScore: session.readinessScore,
      overallFeedback: session.overallFeedback,
      startedAt: session.startedAt,
      moduleStartedAt: session.moduleStartedAt,
      completedAt: session.completedAt,
    },
    moduleConfig: {
      ...modConfig,
      module: session.currentModule,
      totalInModule: modConfig.questionCount,
      remainingSeconds,
      moduleCompleted,
      answeredInModule,
    },
    codingLanguages:
      session.currentModule === 'CODING' ? getCodingLanguagesForProfile(profile) : [],
    currentQuestion: currentQuestionObj
      ? {
          id: currentQuestionObj.id,
          module: currentQuestionObj.module,
          questionNumber: currentQuestionObj.questionNumber,
          difficulty: currentQuestionObj.difficulty,
          questionText: currentQuestionObj.questionText,
          metadata: currentQuestionObj.metadata || {},
        }
      : null,
    lastEvaluation: lastAnswer
      ? {
          score: lastAnswer.score,
          ...(lastAnswer.evaluation || {}),
        }
      : null,
    moduleScores: scores,
  };
}

export async function startInterviewSession(userId, { targetRole }, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const aiService = deps.aiService || defaultAiService;

  const profile = await getCandidateProfile(prisma, userId);
  if (!profile) {
    throw createHttpError(
      400,
      'Please upload and parse your resume before starting an interview.'
    );
  }

  const existingActive = await prisma.interviewSession.findFirst({
    where: { userId, interviewStatus: 'IN_PROGRESS' },
    orderBy: { startedAt: 'desc' },
  });
  if (existingActive) {
    return buildSessionState(prisma, existingActive, profile);
  }

  const firstQuestion = await aiService.generateInterviewQuestion({
    module: 'HR',
    targetRole,
    difficulty: 'medium',
    adaptiveAction: null,
    profile,
    previousQuestions: [],
  });

  const session = await prisma.$transaction(async (tx) => {
    const created = await tx.interviewSession.create({
      data: {
        userId,
        targetRole,
        currentModule: 'HR',
        currentQuestion: 1,
        questionNumber: 1,
        difficulty: 'medium',
        completedModules: [],
        interviewStatus: 'IN_PROGRESS',
        moduleStartedAt: new Date(),
      },
    });

    await tx.interviewQuestion.create({
      data: {
        sessionId: created.id,
        module: 'HR',
        questionNumber: 1,
        difficulty: 'medium',
        questionText: firstQuestion.questionText,
        metadata: {
          topic: firstQuestion.topic,
          constraints: firstQuestion.constraints,
          examples: firstQuestion.examples,
        },
      },
    });

    return created;
  });

  return buildSessionState(prisma, session, profile);
}

export async function getActiveInterview(userId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const profile = await getCandidateProfile(prisma, userId);

  const session = await prisma.interviewSession.findFirst({
    where: { userId, interviewStatus: 'IN_PROGRESS' },
    orderBy: { startedAt: 'desc' },
  });

  if (!session) {
    return { active: null };
  }

  const state = await buildSessionState(prisma, session, profile);
  return { active: state };
}

export async function getInterviewHistory(userId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const sessions = await prisma.interviewSession.findMany({
    where: { userId },
    orderBy: { startedAt: 'desc' },
    include: { scores: true },
  });

  return {
    history: sessions.map((s) => ({
      id: s.id,
      targetRole: s.targetRole,
      interviewStatus: s.interviewStatus,
      readinessScore: s.readinessScore,
      overallFeedback: s.overallFeedback,
      completedModules: s.completedModules || [],
      moduleScores: s.scores || [],
      startedAt: s.startedAt,
      completedAt: s.completedAt,
    })),
  };
}

async function finalizeModuleTimeout(prisma, aiService, session, profile, now = new Date()) {
  const mod = session.currentModule;
  const modConfig = MODULE_CONFIG[mod];

  const existingQuestions = await prisma.interviewQuestion.findMany({
    where: { sessionId: session.id, module: mod },
    orderBy: { questionNumber: 'asc' },
    include: { answers: true },
  });

  const answeredCount = existingQuestions.filter((q) => q.answers?.length > 0).length;

  await prisma.$transaction(async (tx) => {
    // Score any unanswered existing questions as 0
    for (const q of existingQuestions) {
      if (!q.answers || q.answers.length === 0) {
        await tx.interviewAnswer.create({
          data: {
            sessionId: session.id,
            questionId: q.id,
            module: mod,
            answerText: '[Time expired - unanswered]',
            score: 0,
            evaluation: {
              score: 0,
              feedback: 'Module time expired before this question was answered.',
              strengths: [],
              improvements: ['Manage time to submit all module questions before timer expiry.'],
            },
            isFallback: false,
          },
        });
      }
    }

    // Create placeholder 0-score questions+answers for remaining ungenerated questions in module
    for (let qNum = existingQuestions.length + 1; qNum <= modConfig.questionCount; qNum += 1) {
      const q = await tx.interviewQuestion.create({
        data: {
          sessionId: session.id,
          module: mod,
          questionNumber: qNum,
          difficulty: session.difficulty,
          questionText: `[Time expired before question ${qNum} was reached]`,
        },
      });
      await tx.interviewAnswer.create({
        data: {
          sessionId: session.id,
          questionId: q.id,
          module: mod,
          answerText: '[Time expired - unanswered]',
          score: 0,
          evaluation: {
            score: 0,
            feedback: 'Module time expired before reaching this question.',
            strengths: [],
            improvements: [],
          },
          isFallback: false,
        },
      });
    }

    const allModuleAnswers = await tx.interviewAnswer.findMany({
      where: { sessionId: session.id, module: mod },
    });
    const avg =
      allModuleAnswers.reduce((sum, a) => sum + (Number(a.score) || 0), 0) /
      modConfig.questionCount;
    const modScore = Math.round(avg * 10) / 10;

    await tx.interviewScore.upsert({
      where: { sessionId_module: { sessionId: session.id, module: mod } },
      update: { score: modScore, feedback: `Completed (${answeredCount}/${modConfig.questionCount} answered before time expired).` },
      create: {
        sessionId: session.id,
        module: mod,
        score: modScore,
        feedback: `Completed (${answeredCount}/${modConfig.questionCount} answered before time expired).`,
      },
    });
  });

  return advanceOrCompleteSession(prisma, aiService, session.id, profile, now);
}

async function advanceOrCompleteSession(prisma, aiService, sessionId, profile, now = new Date()) {
  const session = await prisma.interviewSession.findUnique({
    where: { id: sessionId },
    include: { scores: true },
  });

  const currentIdx = INTERVIEW_MODULES.indexOf(session.currentModule);
  const completedSet = new Set(Array.isArray(session.completedModules) ? session.completedModules : []);
  completedSet.add(session.currentModule);
  const completedModules = Array.from(completedSet);

  if (currentIdx === INTERVIEW_MODULES.length - 1) {
    const readinessScore = computeReadinessScore(session.scores);
    const summary = await aiService.generateInterviewSummary({
      targetRole: session.targetRole,
      moduleScores: session.scores,
      readinessScore,
    });

    const completed = await prisma.interviewSession.update({
      where: { id: session.id },
      data: {
        completedModules,
        interviewStatus: 'COMPLETED',
        readinessScore,
        overallFeedback: summary.overallFeedback,
        completedAt: now,
      },
    });

    return {
      completed: true,
      ...(await buildSessionState(prisma, completed, profile)),
    };
  }

  const nextModule = INTERVIEW_MODULES[currentIdx + 1];
  const nextQuestionData = await aiService.generateInterviewQuestion({
    module: nextModule,
    targetRole: session.targetRole,
    difficulty: 'medium',
    adaptiveAction: null,
    profile,
    previousQuestions: [],
  });

  const updated = await prisma.$transaction(async (tx) => {
    const upd = await tx.interviewSession.update({
      where: { id: session.id },
      data: {
        currentModule: nextModule,
        currentQuestion: 1,
        questionNumber: session.questionNumber + 1,
        difficulty: 'medium',
        completedModules,
        moduleStartedAt: now,
      },
    });

    await tx.interviewQuestion.create({
      data: {
        sessionId: session.id,
        module: nextModule,
        questionNumber: 1,
        difficulty: 'medium',
        questionText: nextQuestionData.questionText,
        metadata: {
          topic: nextQuestionData.topic,
          inputFormat: nextQuestionData.inputFormat,
          outputFormat: nextQuestionData.outputFormat,
          constraints: nextQuestionData.constraints,
          examples: nextQuestionData.examples,
        },
      },
    });

    return upd;
  });

  return {
    completed: false,
    ...(await buildSessionState(prisma, updated, profile)),
  };
}

export async function submitInterviewAnswer(
  userId,
  sessionId,
  { answerText, language = null },
  deps = {}
) {
  const prisma = deps.prisma || defaultPrisma;
  const aiService = deps.aiService || defaultAiService;
  const now = deps.now || new Date();
  const nowMs = deps.nowMs || (() => Date.now());

  const session = await prisma.interviewSession.findUnique({
    where: { id: Number(sessionId) },
  });

  if (!session || session.userId !== userId) {
    throw createHttpError(404, 'Interview session not found.');
  }
  if (session.interviewStatus !== 'IN_PROGRESS') {
    throw createHttpError(400, 'This interview session is already completed.');
  }

  const profile = await getCandidateProfile(prisma, userId);
  const modConfig = MODULE_CONFIG[session.currentModule];
  const remainingSeconds = getRemainingSeconds(
    session.moduleStartedAt,
    modConfig.durationSeconds,
    now
  );

  if (remainingSeconds <= 0) {
    const expiredResult = await finalizeModuleTimeout(prisma, aiService, session, profile, now);
    return { expired: true, ...expiredResult };
  }

  const currentQuestionObj = await prisma.interviewQuestion.findFirst({
    where: {
      sessionId: session.id,
      module: session.currentModule,
      questionNumber: session.currentQuestion,
    },
    include: { answers: true },
  });

  if (!currentQuestionObj) {
    throw createHttpError(404, 'Active question not found.');
  }
  if (currentQuestionObj.answers && currentQuestionObj.answers.length > 0) {
    throw createHttpError(400, 'This question has already been answered.');
  }

  // Evaluate with Gemini. If Gemini fails, refund AI wait/retry time and save nothing.
  const aiStartMs = nowMs();
  let evaluation;
  try {
    evaluation = await aiService.evaluateInterviewAnswer({
      module: session.currentModule,
      targetRole: session.targetRole,
      questionText: currentQuestionObj.questionText,
      answerText,
      language,
    });
  } catch (err) {
    const aiElapsedMs = Math.max(0, nowMs() - aiStartMs);
    if (aiElapsedMs > 0) {
      await prisma.interviewSession
        .update({
          where: { id: session.id },
          data: {
            moduleStartedAt: new Date(new Date(session.moduleStartedAt).getTime() + aiElapsedMs),
          },
        })
        .catch(() => {});
    }
    throw err;
  }

  const { adaptiveAction, nextDifficulty } = computeAdaptiveStep(evaluation.score);
  const isLastInModule = session.currentQuestion >= modConfig.questionCount;

  let nextQuestionData = null;
  if (!isLastInModule) {
    const prevQuestions = await prisma.interviewQuestion.findMany({
      where: { sessionId: session.id, module: session.currentModule },
      select: { questionText: true },
    });

    try {
      nextQuestionData = await aiService.generateInterviewQuestion({
        module: session.currentModule,
        targetRole: session.targetRole,
        difficulty: nextDifficulty,
        adaptiveAction,
        profile,
        previousQuestions: prevQuestions.map((p) => p.questionText),
        lastQa: {
          questionText: currentQuestionObj.questionText,
          score: evaluation.score,
        },
      });
    } catch (err) {
      const aiElapsedMs = Math.max(0, nowMs() - aiStartMs);
      if (aiElapsedMs > 0) {
        await prisma.interviewSession
          .update({
            where: { id: session.id },
            data: {
              moduleStartedAt: new Date(new Date(session.moduleStartedAt).getTime() + aiElapsedMs),
            },
          })
          .catch(() => {});
      }
      throw err;
    }
  }

  const totalAiElapsedMs = Math.max(0, nowMs() - aiStartMs);
  const refundedModuleStartedAt = new Date(
    new Date(session.moduleStartedAt).getTime() + totalAiElapsedMs
  );

  const updatedSession = await prisma.$transaction(async (tx) => {
    await tx.interviewAnswer.create({
      data: {
        sessionId: session.id,
        questionId: currentQuestionObj.id,
        module: session.currentModule,
        answerText,
        language,
        score: evaluation.score,
        evaluation,
        isFallback: false,
      },
    });

    if (isLastInModule) {
      const allModuleAnswers = await tx.interviewAnswer.findMany({
        where: { sessionId: session.id, module: session.currentModule },
      });
      const avg =
        allModuleAnswers.reduce((sum, a) => sum + (Number(a.score) || 0), 0) /
        modConfig.questionCount;
      const modScore = Math.round(avg * 10) / 10;

      await tx.interviewScore.upsert({
        where: {
          sessionId_module: { sessionId: session.id, module: session.currentModule },
        },
        update: { score: modScore, feedback: evaluation.feedback },
        create: {
          sessionId: session.id,
          module: session.currentModule,
          score: modScore,
          feedback: evaluation.feedback,
        },
      });

      return tx.interviewSession.update({
        where: { id: session.id },
        data: {
          answerScore: evaluation.score,
          difficulty: nextDifficulty,
          moduleStartedAt: refundedModuleStartedAt,
        },
      });
    }

    await tx.interviewQuestion.create({
      data: {
        sessionId: session.id,
        questionNumber: session.currentQuestion + 1,
        module: session.currentModule,
        difficulty: nextDifficulty,
        questionText: nextQuestionData.questionText,
        metadata: {
          topic: nextQuestionData.topic,
          inputFormat: nextQuestionData.inputFormat,
          outputFormat: nextQuestionData.outputFormat,
          constraints: nextQuestionData.constraints,
          examples: nextQuestionData.examples,
        },
      },
    });

    return tx.interviewSession.update({
      where: { id: session.id },
      data: {
        currentQuestion: session.currentQuestion + 1,
        questionNumber: session.questionNumber + 1,
        difficulty: nextDifficulty,
        answerScore: evaluation.score,
        moduleStartedAt: refundedModuleStartedAt,
      },
    });
  });

  const state = await buildSessionState(prisma, updatedSession, profile);
  return {
    expired: false,
    evaluation,
    adaptiveAction,
    ...state,
  };
}

export async function nextInterviewModule(userId, sessionId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const aiService = deps.aiService || defaultAiService;
  const now = deps.now || new Date();
  const nowMs = deps.nowMs || (() => Date.now());

  const session = await prisma.interviewSession.findUnique({
    where: { id: Number(sessionId) },
  });

  if (!session || session.userId !== userId) {
    throw createHttpError(404, 'Interview session not found.');
  }
  if (session.interviewStatus !== 'IN_PROGRESS') {
    throw createHttpError(400, 'Interview session is already completed.');
  }

  const profile = await getCandidateProfile(prisma, userId);
  const modConfig = MODULE_CONFIG[session.currentModule];
  const answeredCount = await prisma.interviewAnswer.count({
    where: { sessionId: session.id, module: session.currentModule },
  });

  if (answeredCount < modConfig.questionCount) {
    const remainingSeconds = getRemainingSeconds(
      session.moduleStartedAt,
      modConfig.durationSeconds,
      now
    );
    if (remainingSeconds <= 0) {
      return finalizeModuleTimeout(prisma, aiService, session, profile, now);
    }
    throw createHttpError(
      400,
      `All ${modConfig.questionCount} questions in ${session.currentModule} must be submitted before advancing.`
    );
  }

  return advanceOrCompleteSession(prisma, aiService, session.id, profile, now);
}

export async function expireInterviewModule(userId, sessionId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const aiService = deps.aiService || defaultAiService;
  const now = deps.now || new Date();
  const nowMs = deps.nowMs || (() => Date.now());

  const session = await prisma.interviewSession.findUnique({
    where: { id: Number(sessionId) },
  });

  if (!session || session.userId !== userId) {
    throw createHttpError(404, 'Interview session not found.');
  }
  if (session.interviewStatus !== 'IN_PROGRESS') {
    throw createHttpError(400, 'Interview session is already completed.');
  }

  const profile = await getCandidateProfile(prisma, userId);
  return finalizeModuleTimeout(prisma, aiService, session, profile, now);
}

export async function abandonInterviewSession(userId, sessionId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const now = deps.now || new Date();

  const session = await prisma.interviewSession.findUnique({
    where: { id: Number(sessionId) },
  });

  if (!session || session.userId !== userId) {
    throw createHttpError(404, 'Interview session not found.');
  }
  if (session.interviewStatus !== 'IN_PROGRESS') {
    throw createHttpError(400, 'Only an in-progress interview can be exited.');
  }

  const abandoned = await prisma.interviewSession.update({
    where: { id: session.id },
    data: {
      interviewStatus: 'ABANDONED',
      readinessScore: null,
      completedAt: now,
    },
  });

  return {
    abandoned: true,
    session: {
      id: abandoned.id,
      interviewStatus: abandoned.interviewStatus,
      readinessScore: abandoned.readinessScore,
      completedAt: abandoned.completedAt,
    },
  };
}

export async function getCompletedInterviewFeedback(userId, sessionId = null, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;

  const completedSessions = await prisma.interviewSession.findMany({
    where: { userId, interviewStatus: 'COMPLETED' },
    orderBy: { completedAt: 'desc' },
    include: {
      scores: true,
      answers: {
        orderBy: { submittedAt: 'asc' },
      },
    },
  });

  if (!completedSessions || completedSessions.length === 0) {
    return { attempts: [], selected: null };
  }

  const chosen =
    (sessionId && completedSessions.find((s) => s.id === Number(sessionId))) ||
    completedSessions[0];

  const strengthsSet = new Set();
  const weaknessesSet = new Set();

  for (const ans of chosen.answers || []) {
    const ev = ans.evaluation || {};
    for (const s of ev.strengths || []) {
      if (s && String(s).trim()) strengthsSet.add(String(s).trim());
    }
    for (const w of ev.improvements || []) {
      if (w && String(w).trim()) weaknessesSet.add(String(w).trim());
    }
  }

  const weakModules = (chosen.scores || [])
    .filter((sc) => sc.score < 70)
    .map((sc) => `Focus on ${sc.module} (scored ${sc.score}%)`);

  return {
    attempts: completedSessions.map((s) => ({
      id: s.id,
      targetRole: s.targetRole,
      readinessScore: s.readinessScore,
      completedAt: s.completedAt,
      startedAt: s.startedAt,
    })),
    selected: {
      id: chosen.id,
      targetRole: chosen.targetRole,
      readinessScore: chosen.readinessScore,
      overallFeedback: chosen.overallFeedback,
      completedAt: chosen.completedAt,
      moduleScores: chosen.scores || [],
      strengths: Array.from(strengthsSet),
      weaknesses: Array.from(weaknessesSet),
      suggestions: [...weakModules, ...Array.from(weaknessesSet).slice(0, 5)],
    },
  };
}
