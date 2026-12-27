import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdaptiveStep,
  computeReadinessScore,
  getCodingLanguagesForProfile,
  INTERVIEW_MODULES,
  MODULE_CONFIG,
} from '../src/modules/interview/config.js';
import { generateInterviewQuestion } from '../src/modules/ai/service.js';
import {
  abandonInterviewSession,
  expireInterviewModule,
  getActiveInterview,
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
        update: async () => ({}),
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
        update: async () => ({}),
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

  it('returns only DSA languages (C++, Java, Python, JavaScript, no SQL) and prioritizes resume skills', () => {
    const langs = getCodingLanguagesForProfile({
      technicalSkills: ['SQL', 'Python', 'React'],
      skills: ['C++'],
    });
    assert.equal(langs.includes('SQL'), false);
    assert.deepEqual(new Set(langs), new Set(['C++', 'Java', 'Python', 'JavaScript']));
    assert.deepEqual(langs.slice(0, 2), ['C++', 'Python']);
  });

  it('generates DSA Coding question with input/output format, constraints, and 2 examples', async () => {
    let capturedPrompt = '';
    const mockClient = {
      models: {
        generateContent: async ({ contents }) => {
          capturedPrompt = contents;
          return {
            text: JSON.stringify({
              questionText: 'Given an array of integers nums and an integer target, return indices of two numbers that add up to target.',
              topic: 'Hashing / Arrays',
              inputFormat: 'First line: n and target. Second line: n space-separated integers.',
              outputFormat: 'Two 0-based indices i and j.',
              constraints: ['2 <= nums.length <= 10^4', '-10^9 <= nums[i] <= 10^9'],
              examples: [
                'Input: nums = [2,7,11,15], target = 9 Output: [0,1]',
                'Input: nums = [3,2,4], target = 6 Output: [1,2]',
              ],
            }),
          };
        },
      },
    };

    const q = await generateInterviewQuestion(
      {
        module: 'CODING',
        targetRole: 'Full Stack Engineer',
        difficulty: 'medium',
        profile: { technicalSkills: ['Python', 'React'] },
      },
      { client: mockClient }
    );

    assert.match(capturedPrompt, /Data Structures & Algorithms/i);
    assert.match(capturedPrompt, /easy-to-medium/i);
    assert.equal(q.examples.length, 2);
    assert.ok(q.inputFormat.length > 0);
    assert.ok(q.outputFormat.length > 0);
    assert.equal(q.constraints.length, 2);
  });

  it('abandons an active interview with no readiness score and stops resuming it on refresh', async () => {
    let sessionRecord = {
      id: 33,
      userId: 9,
      targetRole: 'Full Stack Engineer',
      currentModule: 'CODING',
      currentQuestion: 1,
      questionNumber: 11,
      difficulty: 'medium',
      completedModules: ['HR', 'TECHNICAL', 'PROJECT'],
      interviewStatus: 'IN_PROGRESS',
      readinessScore: null,
      moduleStartedAt: new Date(),
    };

    const mockPrisma = {
      resume: { findFirst: async () => ({ profile: { skills: ['Python'] } }) },
      interviewSession: {
        findUnique: async () => sessionRecord,
        findFirst: async ({ where }) =>
          sessionRecord.interviewStatus === where.interviewStatus ? sessionRecord : null,
        update: async ({ data }) => {
          sessionRecord = { ...sessionRecord, ...data };
          return sessionRecord;
        },
      },
      interviewQuestion: {
        findMany: async () => [{ id: 1, questionNumber: 1, questionText: 'Two Sum', answers: [] }],
      },
      interviewScore: {
        findMany: async () => [],
      },
    };

    // Before exiting, refresh resumes the active interview
    const beforeExit = await getActiveInterview(9, { prisma: mockPrisma });
    assert.equal(beforeExit.active.session.id, 33);

    // Exit interview -> ABANDONED, readinessScore null
    const exited = await abandonInterviewSession(9, 33, { prisma: mockPrisma });
    assert.equal(exited.abandoned, true);
    assert.equal(exited.session.interviewStatus, 'ABANDONED');
    assert.equal(exited.session.readinessScore, null);

    // After exiting, active interview is null so a new one can be started
    const afterExit = await getActiveInterview(9, { prisma: mockPrisma });
    assert.equal(afterExit.active, null);
  });
});
