import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { callGeminiWithRetry } from '../src/modules/ai/service.js';
import { submitInterviewAnswer } from '../src/modules/interview/service.js';
import { analyzeSelectedJd, retryJdSuggestions } from '../src/modules/job/service.js';

describe('AI retry/backoff, JD partial save, and interview timer refund', () => {
  it('retries 503/429/500 up to 3 times with 2s, 4s, 8s delays and succeeds on recovery', async () => {
    const delays = [];
    const sleep = async (ms) => delays.push(ms);
    let attempts = 0;

    const result = await callGeminiWithRetry(
      async () => {
        attempts += 1;
        if (attempts === 1) {
          const err = new Error('{"error":{"code":503,"message":"model is experiencing high demand"}}');
          err.status = 503;
          throw err;
        }
        if (attempts === 2) {
          const err = new Error('Rate limit 429');
          err.status = 429;
          throw err;
        }
        if (attempts === 3) {
          const err = new Error('Internal 500');
          err.status = 500;
          throw err;
        }
        return 'ok';
      },
      { context: 'testRetry', sleep }
    );

    assert.equal(result, 'ok');
    assert.equal(attempts, 4);
    assert.deepEqual(delays, [2000, 4000, 8000]);
  });

  it('fails with a short friendly message (no raw JSON) after 3 retries', async () => {
    const delays = [];
    const sleep = async (ms) => delays.push(ms);

    await assert.rejects(
      () =>
        callGeminiWithRetry(
          async () => {
            const err = new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}');
            err.status = 503;
            throw err;
          },
          { context: 'testExhausted', sleep }
        ),
      (err) => {
        assert.equal(err.statusCode, 502);
        assert.doesNotMatch(err.message, /\{|UNAVAILABLE/);
        assert.match(err.message, /temporarily busy/i);
        return true;
      }
    );

    assert.deepEqual(delays, [2000, 4000, 8000]);
  });

  it('does NOT retry 400 or 401/invalid-key errors', async () => {
    const delays = [];
    const sleep = async (ms) => delays.push(ms);
    let attempts = 0;

    await assert.rejects(
      () =>
        callGeminiWithRetry(
          async () => {
            attempts += 1;
            const err = new Error('API_KEY_INVALID');
            err.status = 401;
            throw err;
          },
          { context: 'testInvalidKey', sleep }
        ),
      (err) => err.statusCode === 502 && /authentication/i.test(err.message)
    );

    assert.equal(attempts, 1);
    assert.deepEqual(delays, []);

    attempts = 0;
    await assert.rejects(
      () =>
        callGeminiWithRetry(
          async () => {
            attempts += 1;
            const err = new Error('Bad Request');
            err.status = 400;
            throw err;
          },
          { context: 'testBadRequest', sleep }
        ),
      (err) => err.statusCode === 502 && /could not be processed/i.test(err.message)
    );

    assert.equal(attempts, 1);
    assert.deepEqual(delays, []);
  });

  it('saves and returns calculated JD scores when improvement suggestions fail, and allows retry', async () => {
    let storedAnalysis = null;
    const mockPrisma = {
      resume: {
        findFirst: async () => ({
          id: 10,
          userId: 1,
          rawText: 'JavaScript React Node.js',
          profile: {
            skills: ['JavaScript', 'React'],
            technicalSkills: ['Node.js'],
            softSkills: [],
            projects: [{ title: 'App', description: 'Built with React', technologies: ['React'] }],
            experience: [],
            internships: [],
            education: [{ degree: 'B.Tech CS', institution: 'NIT', year: '2023' }],
            certifications: [],
            achievements: [],
            embedding: [1, 0],
          },
        }),
      },
      jdAnalysis: {
        findUnique: async () => ({
          ...storedAnalysis,
          resume: {
            resumeScore: 43,
            scoreDetails: {},
            profile: { skills: ['JavaScript', 'React'], technicalSkills: ['Node.js'] },
          },
        }),
        update: async ({ data }) => {
          storedAnalysis = { ...storedAnalysis, ...data };
          return storedAnalysis;
        },
      },
      $transaction: async (fn) =>
        fn({
          resume: { update: async () => ({}) },
          jdAnalysis: {
            create: async ({ data }) => {
              storedAnalysis = { id: 77, ...data, createdAt: new Date() };
              return storedAnalysis;
            },
          },
          matchResult: { create: async () => ({}) },
        }),
    };

    const aiPartialFail = {
      extractJdRequirements: async () => ({
        requiredSkills: ['JavaScript', 'SQL'],
        requiredTechnologies: ['React'],
        requiredExperienceMonths: null,
        educationRequirement: { required: false, level: null, fields: [] },
        keywords: ['SQL'],
      }),
      generateEmbedding: async () => [1, 0],
      generateJdImprovements: async () => {
        const err = new Error('AI service is temporarily busy.');
        err.statusCode = 502;
        throw err;
      },
    };

    const result = await analyzeSelectedJd(
      1,
      { jdText: 'Looking for JavaScript and React engineer with SQL knowledge.' },
      null,
      { prisma: mockPrisma, aiService: aiPartialFail }
    );

    assert.equal(result.suggestionsAvailable, false);
    assert.deepEqual(result.improvements, []);
    assert.equal(result.aiExplanation, null);
    assert.ok(result.finalMatchPercent > 0);
    assert.ok(storedAnalysis);

    const retried = await retryJdSuggestions(1, 77, {
      prisma: mockPrisma,
      aiService: {
        generateJdImprovements: async () => ({
          aiExplanation: 'Good frontend match; add SQL.',
          improvements: ['Practice SQL joins and indexing.'],
        }),
      },
    });

    assert.equal(retried.suggestionsAvailable, true);
    assert.deepEqual(retried.improvements, ['Practice SQL joins and indexing.']);
  });

  it('refunds AI delay/retry time to moduleStartedAt on both failure and success in interview', async () => {
    const initialStart = new Date('2026-12-27T10:00:00.000Z');
    let currentModuleStartedAt = initialStart;
    let fakeClockMs = new Date('2026-12-27T10:01:00.000Z').getTime(); // 1 min elapsed

    const mockPrisma = {
      resume: { findFirst: async () => ({ profile: { skills: ['JS'] } }) },
      interviewSession: {
        findUnique: async () => ({
          id: 5,
          userId: 1,
          targetRole: 'Full Stack Engineer',
          currentModule: 'HR',
          currentQuestion: 1,
          questionNumber: 1,
          difficulty: 'medium',
          completedModules: [],
          interviewStatus: 'IN_PROGRESS',
          moduleStartedAt: currentModuleStartedAt,
        }),
        update: async ({ data }) => {
          if (data.moduleStartedAt) currentModuleStartedAt = data.moduleStartedAt;
          return {
            id: 5,
            userId: 1,
            targetRole: 'Full Stack Engineer',
            currentModule: 'HR',
            currentQuestion: data.currentQuestion || 1,
            questionNumber: data.questionNumber || 1,
            difficulty: data.difficulty || 'medium',
            completedModules: [],
            interviewStatus: 'IN_PROGRESS',
            moduleStartedAt: currentModuleStartedAt,
          };
        },
      },
      interviewQuestion: {
        findFirst: async () => ({ id: 51, questionText: 'Why this role?', answers: [] }),
        findMany: async () => [{ id: 51, questionNumber: 1, questionText: 'Why this role?', answers: [] }],
        create: async ({ data }) => ({ id: 52, ...data }),
      },
      interviewAnswer: {
        create: async ({ data }) => data,
      },
      interviewScore: {
        findMany: async () => [],
      },
      $transaction: async (fn) => fn(mockPrisma),
    };

    // Case 1: Gemini takes 14s (retries) and fails -> timer refunded by 14s
    await assert.rejects(
      () =>
        submitInterviewAnswer(
          1,
          5,
          { answerText: 'My preserved answer' },
          {
            prisma: mockPrisma,
            now: new Date(fakeClockMs),
            nowMs: () => fakeClockMs,
            aiService: {
              evaluateInterviewAnswer: async () => {
                fakeClockMs += 14000;
                const err = new Error('AI service is temporarily busy.');
                err.statusCode = 502;
                throw err;
              },
            },
          }
        ),
      (err) => err.statusCode === 502
    );

    assert.equal(currentModuleStartedAt.getTime(), initialStart.getTime() + 14000);

    // Case 2: Retry succeeds after 3s -> timer refunded by additional 3s
    const ok = await submitInterviewAnswer(
      1,
      5,
      { answerText: 'My preserved answer' },
      {
        prisma: mockPrisma,
        now: new Date(fakeClockMs),
        nowMs: () => fakeClockMs,
        aiService: {
          evaluateInterviewAnswer: async () => {
            fakeClockMs += 2000;
            return { score: 80, feedback: 'Clear', strengths: ['Clear'], improvements: [] };
          },
          generateInterviewQuestion: async () => {
            fakeClockMs += 1000;
            return { questionText: 'Next Q', topic: 'HR', constraints: [], examples: [] };
          },
        },
      }
    );

    assert.equal(ok.evaluation.score, 80);
    assert.equal(currentModuleStartedAt.getTime(), initialStart.getTime() + 17000);
  });
});
