import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdaptiveStep,
  computeReadinessScore,
  INTERVIEW_MODULES,
  MODULE_CONFIG,
} from '../src/modules/interview/config.js';
import {
  expireInterviewModule,
  nextInterviewModule,
  submitInterviewAnswer,
} from '../src/modules/interview/service.js';

describe('Step 5: 5-Module Adaptive Interview (mocked Gemini & DB)', () => {
  it('enforces exact 5-module order, question counts, and timer durations without Behavioral', () => {
    assert.deepEqual(INTERVIEW_MODULES, [
      'HR',
      'TECHNICAL',
      'PROJECT',
      'CODING',
      'COMMUNICATION',
    ]);
    assert.equal(MODULE_CONFIG.HR.questionCount, 3);
    assert.equal(MODULE_CONFIG.HR.durationSeconds, 600);
    assert.equal(MODULE_CONFIG.TECHNICAL.questionCount, 4);
    assert.equal(MODULE_CONFIG.TECHNICAL.durationSeconds, 600);
    assert.equal(MODULE_CONFIG.PROJECT.questionCount, 3);
    assert.equal(MODULE_CONFIG.PROJECT.durationSeconds, 600);
    assert.equal(MODULE_CONFIG.CODING.questionCount, 1);
    assert.equal(MODULE_CONFIG.CODING.durationSeconds, 1200);
    assert.equal(MODULE_CONFIG.COMMUNICATION.questionCount, 2);
    assert.equal(MODULE_CONFIG.COMMUNICATION.durationSeconds, 600);
  });

  it('applies adaptive difficulty rules (>=75 harder, 40-74 follow-up, <40 easier)', () => {
    assert.deepEqual(computeAdaptiveStep(85), { adaptiveAction: 'harder', nextDifficulty: 'hard' });
    assert.deepEqual(computeAdaptiveStep(75), { adaptiveAction: 'harder', nextDifficulty: 'hard' });
    assert.deepEqual(computeAdaptiveStep(60), { adaptiveAction: 'follow-up', nextDifficulty: 'medium' });
    assert.deepEqual(computeAdaptiveStep(40), { adaptiveAction: 'follow-up', nextDifficulty: 'medium' });
    assert.deepEqual(computeAdaptiveStep(25), { adaptiveAction: 'easier', nextDifficulty: 'easy' });
  });

  it('calculates readiness score as average of the 5 module scores', () => {
    const scores = [
      { module: 'HR', score: 80 },
      { module: 'TECHNICAL', score: 70 },
      { module: 'PROJECT', score: 90 },
      { module: 'CODING', score: 60 },
      { module: 'COMMUNICATION', score: 75 },
    ];
    assert.equal(computeReadinessScore(scores), 75);
  });

  it('blocks Next Module if required questions are not yet answered', async () => {
    const mockPrisma = {
      resume: { findFirst: async () => ({ profile: { skills: [] } }) },
      interviewSession: {
        findUnique: async () => ({
          id: 1,
          userId: 9,
          currentModule: 'HR',
          currentQuestion: 1,
          interviewStatus: 'IN_PROGRESS',
          moduleStartedAt: new Date(),
        }),
      },
      interviewAnswer: {
        count: async () => 1, // HR requires 3
      },
    };

    await assert.rejects(
      () => nextInterviewModule(9, 1, { prisma: mockPrisma }),
      (err) => err.statusCode === 400 && /HR/.test(err.message)
    );
  });

  it('does not save answer or advance when Gemini evaluation fails', async () => {
    let txCalled = false;
    const mockPrisma = {
      resume: { findFirst: async () => ({ profile: { skills: ['JS'] } }) },
      interviewSession: {
        findUnique: async () => ({
          id: 1,
          userId: 9,
          targetRole: 'Full Stack Engineer',
          currentModule: 'HR',
          currentQuestion: 1,
          questionNumber: 1,
          difficulty: 'medium',
          interviewStatus: 'IN_PROGRESS',
          moduleStartedAt: new Date(),
        }),
      },
      interviewQuestion: {
        findFirst: async () => ({
          id: 11,
          questionText: 'Tell me about yourself.',
          answers: [],
        }),
      },
      $transaction: async () => {
        txCalled = true;
      },
    };

    const failingAi = {
      evaluateInterviewAnswer: async () => {
        const err = new Error('Gemini timeout');
        err.statusCode = 502;
        throw err;
      },
    };

    await assert.rejects(
      () =>
        submitInterviewAnswer(
          9,
          1,
          { answerText: 'My thoughtful answer' },
          { prisma: mockPrisma, aiService: failingAi }
        ),
      (err) => err.statusCode === 502
    );

    assert.equal(txCalled, false);
  });

  it('scores unanswered questions as 0 and advances module when timer expires', async () => {
    const createdAnswers = [];
    let upsertedModuleScore = null;
    let advancedToModule = null;

    const sessionObj = {
      id: 2,
      userId: 9,
      targetRole: 'Backend Engineer',
      currentModule: 'HR',
      currentQuestion: 2,
      questionNumber: 2,
      difficulty: 'medium',
      completedModules: [],
      interviewStatus: 'IN_PROGRESS',
      moduleStartedAt: new Date(Date.now() - 11 * 60 * 1000), // 11 mins ago (> 10m)
      scores: [],
    };

    const mockPrisma = {
      resume: { findFirst: async () => ({ profile: { skills: ['Node.js'] } }) },
      interviewSession: {
        findUnique: async () => ({ ...sessionObj }),
        update: async ({ data }) => {
          advancedToModule = data.currentModule;
          return { ...sessionObj, ...data };
        },
      },
      interviewQuestion: {
        findMany: async () => [
          { id: 21, questionNumber: 1, answers: [{ score: 90 }] },
          { id: 22, questionNumber: 2, answers: [] },
        ],
        create: async ({ data }) => ({ id: 23, ...data }),
      },
      interviewAnswer: {
        create: async ({ data }) => {
          createdAnswers.push(data);
          return data;
        },
        findMany: async () => [
          { score: 90 },
          ...createdAnswers.map((a) => ({ score: a.score })),
        ],
      },
      interviewScore: {
        upsert: async ({ create }) => {
          upsertedModuleScore = create.score;
          return create;
        },
        findMany: async () => [{ module: 'HR', score: upsertedModuleScore }],
      },
      $transaction: async (fn) => fn(mockPrisma),
    };

    const mockAi = {
      generateInterviewQuestion: async () => ({
        questionText: 'Explain event loop in Node.js',
        topic: 'Node.js',
        constraints: [],
        examples: [],
      }),
    };

    const result = await expireInterviewModule(9, 2, {
      prisma: mockPrisma,
      aiService: mockAi,
    });

    assert.equal(createdAnswers.length, 2); // Q2 + Q3 scored 0
    assert.ok(createdAnswers.every((a) => a.score === 0));
    assert.equal(upsertedModuleScore, 30); // (90 + 0 + 0) / 3 = 30
    assert.equal(advancedToModule, 'TECHNICAL');
    assert.equal(result.session.currentModule, 'TECHNICAL');
  });
});
