import { afterEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { seedGovernmentJobs, seedJobs } from '../prisma/seed.js';
import { getCompletedInterviewFeedback } from '../src/modules/interview/service.js';
import { processResumeUpload } from '../src/modules/resume/service.js';
import {
  createLearningRecommendations,
  createRoadmap,
  getLearningRecommendations,
  getRoadmap,
} from '../src/modules/roadmap/service.js';

describe('Step 6: Feedback, Learning, Roadmap, Eligibility Preservation & Admin', () => {
  afterEach(() => {
    delete prisma.user;
    mock.restoreAll();
  });

  it('excludes ABANDONED attempts from interview feedback and returns completed attempt details', async () => {
    let queriedStatus = null;
    const mockPrisma = {
      interviewSession: {
        findMany: async ({ where }) => {
          queriedStatus = where.interviewStatus;
          return [
            {
              id: 10,
              targetRole: 'Full Stack Engineer',
              readinessScore: 76,
              overallFeedback: 'Solid fundamentals.',
              completedAt: new Date(),
              startedAt: new Date(),
              scores: [
                { module: 'HR', score: 85 },
                { module: 'CODING', score: 65 },
              ],
              answers: [
                {
                  evaluation: {
                    strengths: ['Clear communication'],
                    improvements: ['Optimize time complexity'],
                  },
                },
              ],
            },
          ];
        },
      },
    };

    const res = await getCompletedInterviewFeedback(1, null, { prisma: mockPrisma });
    assert.equal(queriedStatus, 'COMPLETED');
    assert.equal(res.attempts.length, 1);
    assert.equal(res.selected.readinessScore, 76);
    assert.deepEqual(res.selected.strengths, ['Clear communication']);
    assert.ok(res.selected.weaknesses.includes('Optimize time complexity'));
  });

  it('flags resumeChanged=true on learning and roadmap when active resume changes, and generates fresh ones', async () => {
    const mockPrisma = {
      resume: {
        findFirst: async () => ({
          id: 2,
          userId: 1,
          profile: { skills: ['React'], technicalSkills: ['Node.js'] },
        }),
      },
      jdAnalysis: {
        findMany: async () => [{ missingSkills: ['Docker'], keywordGaps: ['CI/CD'] }],
      },
      matchResult: {
        findMany: async () => [{ missingSkills: ['MySQL'] }],
      },
      interviewSession: {
        findFirst: async () => ({
          scores: [{ module: 'CODING', score: 55 }],
          answers: [{ evaluation: { improvements: ['Practice hashing'] } }],
        }),
      },
      recommendation: {
        findFirst: async () => ({ id: 1, resumeId: 1 }),
        deleteMany: async () => ({ count: 0 }),
        create: async ({ data }) => ({ id: 99, ...data }),
      },
      roadmap: {
        findFirst: async () => ({ id: 1, resumeId: 1, targetRole: 'Backend Engineer' }),
        create: async ({ data }) => ({ id: 50, ...data }),
      },
      $transaction: async (fn) => fn(mockPrisma),
    };

    const staleLearning = await getLearningRecommendations(1, { prisma: mockPrisma });
    assert.equal(staleLearning.resumeChanged, true);
    assert.deepEqual(staleLearning.recommendations, []);

    const staleRoadmap = await getRoadmap(1, { prisma: mockPrisma });
    assert.equal(staleRoadmap.resumeChanged, true);
    assert.equal(staleRoadmap.roadmap, null);
    assert.equal(staleRoadmap.staleTargetRole, 'Backend Engineer');

    const mockAi = {
      generateLearningRecommendations: async () => ({
        recommendations: [
          {
            category: 'Technical Skill',
            title: 'Learn Docker & Containers',
            description: 'Containerize Node.js apps.',
            priority: 'high',
            skills: ['Docker'],
            practiceTasks: ['Write a Dockerfile for Express'],
          },
        ],
      }),
      generateRoadmap: async () => ({
        summary: 'Focus on Docker, SQL, and DSA.',
        phases: [
          {
            phase: 'Phase 1: Core Gaps',
            duration: 'Week 1-2',
            priority: 'high',
            focusAreas: ['Docker', 'MySQL'],
            tasks: ['Practice SQL joins'],
            milestone: 'Build containerized API',
          },
        ],
      }),
    };

    const genLearning = await createLearningRecommendations(1, {
      prisma: mockPrisma,
      aiService: mockAi,
    });
    assert.equal(genLearning.resumeChanged, false);
    assert.equal(genLearning.recommendations[0].resumeId, 2);

    const genRoadmap = await createRoadmap(
      1,
      { targetRole: 'Backend Engineer' },
      { prisma: mockPrisma, aiService: mockAi }
    );
    assert.equal(genRoadmap.resumeChanged, false);
    assert.equal(genRoadmap.roadmap.resumeId, 2);
  });

  it('preserves saved eligibilityInfo when candidate uploads a new resume', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cp-elig-'));
    try {
      const pdfBuffer = Buffer.from('%PDF-1.7 new resume content', 'ascii');
      const savedEligibility = {
        dob: '2001-01-01',
        degreeCompleted: 'completed',
        percentage: 80,
        branch: 'CSE',
        graduationYear: 2023,
        experienceYears: 1,
      };
      let createdProfileData = null;

      const mockPrisma = {
        $transaction: async (fn) =>
          fn({
            resume: {
              findFirst: async () => ({
                id: 1,
                profile: { eligibilityInfo: savedEligibility },
              }),
              updateMany: async () => ({ count: 1 }),
              create: async ({ data }) => {
                createdProfileData = data.profile.create;
                return {
                  id: 2,
                  ...data,
                  createdAt: new Date(),
                  profile: { id: 2, ...createdProfileData, updatedAt: new Date() },
                };
              },
            },
          }),
      };

      await processResumeUpload(
        7,
        { originalname: 'new.pdf', size: pdfBuffer.length, buffer: pdfBuffer },
        {
          uploadsDir: tempDir,
          prisma: mockPrisma,
          parsePdf: async () => ({
            text: 'Updated resume with JavaScript React Node.js SQL and projects.',
          }),
          aiService: {
            extractResumeProfile: async () => ({
              education: [],
              skills: ['JavaScript'],
              technicalSkills: ['React'],
              softSkills: [],
              projects: [],
              internships: [],
              certifications: [],
              experience: [],
              achievements: [],
            }),
            generateEmbedding: async () => [0.1, 0.2],
          },
        }
      );

      assert.deepEqual(createdProfileData.eligibilityInfo, savedEligibility);
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it('enforces admin role on admin APIs and preserves admin edits/deletes across re-seeding', async () => {
    const origSecret = env.jwtSecret;
    env.jwtSecret = 'unit-test-jwt-secret';

    try {
      Object.defineProperty(prisma, 'user', {
        configurable: true,
        value: {
          findUnique: async ({ where }) =>
            where.id === 99
              ? { id: 99, name: 'Cand', email: 'c@test.com', role: 'candidate', createdAt: new Date() }
              : null,
        },
      });

      const app = createApp();
      const server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address();

      try {
        const candToken = jwt.sign({ userId: 99, role: 'candidate' }, env.jwtSecret);
        const res = await fetch(`http://127.0.0.1:${port}/api/jobs/admin/overview`, {
          headers: { Authorization: `Bearer ${candToken}` },
        });
        assert.equal(res.status, 403);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }

      // Seed preservation test
      let updatedSlugs = [];
      let createdSlugs = [];
      const seedPrisma = {
        jobListing: {
          findUnique: async ({ where }) => {
            if (where.slug === 'edited-job') return { id: 1, isAdminModified: true, isDeleted: false };
            if (where.slug === 'deleted-job') return { id: 2, isAdminModified: true, isDeleted: true };
            return null;
          },
          update: async ({ where }) => updatedSlugs.push(where.id),
          create: async ({ data }) => createdSlugs.push(data.slug),
        },
        governmentJob: {
          findUnique: async ({ where }) => {
            if (where.slug === 'edited-gov') return { id: 10, isAdminModified: true, isDeleted: false };
            return null;
          },
          update: async () => {},
          create: async ({ data }) => {
            createdSlugs.push(data.slug);
            return { id: 11 };
          },
        },
        eligibilityRule: { upsert: async () => {} },
      };

      await seedJobs(seedPrisma, [
        { slug: 'edited-job', company: 'A', title: 'T', location: 'L', jdText: 'JD', requiredSkills: [] },
        { slug: 'deleted-job', company: 'B', title: 'T', location: 'L', jdText: 'JD', requiredSkills: [] },
        { slug: 'fresh-job', company: 'C', title: 'T', location: 'L', jdText: 'JD', requiredSkills: [] },
      ]);
      await seedGovernmentJobs(seedPrisma, [
        {
          slug: 'edited-gov',
          organization: 'Org',
          title: 'T',
          qualification: 'Q',
          requiredSkills: [],
          recruitmentProcess: 'P',
          officialNotificationUrl: 'https://example.gov.in',
        },
      ]);

      assert.deepEqual(updatedSlugs, []);
      assert.deepEqual(createdSlugs, ['fresh-job']);
    } finally {
      env.jwtSecret = origSecret;
    }
  });
});
