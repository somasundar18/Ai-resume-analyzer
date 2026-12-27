import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { extractResumeProfile, generateEmbedding } from '../src/modules/ai/service.js';
import {
  detectRealFileType,
  processResumeUpload,
} from '../src/modules/resume/service.js';

const VALID_EXTRACTED_PROFILE = {
  education: [{ degree: 'B.Tech CS', institution: 'IIT Delhi', year: '2024', score: '8.7 CGPA' }],
  skills: ['JavaScript', 'React', 'Node.js', 'SQL', 'Teamwork'],
  technicalSkills: ['JavaScript', 'React', 'Node.js', 'SQL'],
  softSkills: ['Teamwork'],
  projects: [{ title: 'Career Pulse', description: 'Resume analyzer', technologies: ['React', 'Node.js'] }],
  internships: [{ role: 'SWE Intern', company: 'TechCorp', duration: '3 months', description: 'Built APIs' }],
  certifications: [{ name: 'AWS Cloud Practitioner', issuer: 'AWS', year: '2024' }],
  experience: [],
  achievements: ['Smart India Hackathon Finalist'],
};

describe('Resume & AI modules (mocked Gemini and DB)', () => {
  let tempDir;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'career-pulse-test-'));
  });

  afterEach(async () => {
    mock.restoreAll();
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('detects real PDF and DOCX magic bytes and rejects disguised files', () => {
    const pdfBuffer = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>', 'ascii');
    assert.equal(detectRealFileType(pdfBuffer), 'pdf');

    const docxBuffer = Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      Buffer.from('word/document.xml[Content_Types].xml', 'ascii'),
    ]);
    assert.equal(detectRealFileType(docxBuffer), 'docx');

    const fakePdf = Buffer.from('This is plain text pretending to be a PDF', 'utf-8');
    assert.equal(detectRealFileType(fakePdf), null);
  });

  it('validates Gemini JSON with Zod and throws on Gemini failure without fallback', async () => {
    const okClient = {
      models: {
        generateContent: async () => ({
          text: JSON.stringify(VALID_EXTRACTED_PROFILE),
        }),
        embedContent: async () => ({
          embeddings: [{ values: [0.1, 0.2, 0.3] }],
        }),
      },
    };

    const profile = await extractResumeProfile('Sample resume text with React and Node.js', {
      client: okClient,
    });
    assert.deepEqual(profile.technicalSkills, ['JavaScript', 'React', 'Node.js', 'SQL']);

    const embedding = await generateEmbedding('Sample resume text', { client: okClient });
    assert.deepEqual(embedding, [0.1, 0.2, 0.3]);

    const failingClient = {
      models: {
        generateContent: async () => {
          throw new Error('Quota exceeded');
        },
      },
    };

    await assert.rejects(
      () => extractResumeProfile('Sample resume text', { client: failingClient, sleep: async () => {} }),
      (err) => err.statusCode === 502 && /try again/i.test(err.message)
    );
  });

  it('processes valid PDF upload, saves generated filename, and stores profile + embedding in mocked DB', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.7 mock pdf content', 'ascii');
    let savedRecord = null;

    const mockPrisma = {
      $transaction: async (fn) => {
        const tx = {
          resume: {
            findFirst: async () => null,
            updateMany: async () => ({ count: 0 }),
            create: async ({ data }) => {
              savedRecord = {
                id: 1,
                ...data,
                createdAt: new Date(),
                profile: {
                  id: 1,
                  ...data.profile.create,
                  updatedAt: new Date(),
                },
              };
              return savedRecord;
            },
          },
        };
        return fn(tx);
      },
    };

    const mockAiService = {
      extractResumeProfile: async () => VALID_EXTRACTED_PROFILE,
      generateEmbedding: async () => [0.11, 0.22, 0.33],
    };

    const result = await processResumeUpload(
      42,
      {
        originalname: 'my-resume.pdf',
        size: pdfBuffer.length,
        buffer: pdfBuffer,
      },
      {
        uploadsDir: tempDir,
        prisma: mockPrisma,
        aiService: mockAiService,
        parsePdf: async () => ({
          text: 'Aarav Sharma B.Tech CS IIT Delhi Skills: JavaScript React Node.js SQL Projects: Career Pulse',
        }),
      }
    );

    assert.equal(result.resume.fileType, 'pdf');
    assert.match(result.resume.fileName, /^[0-9a-f-]+\.pdf$/);
    assert.equal(result.profile.hasEmbedding, true);
    assert.deepEqual(result.profile.technicalSkills, ['JavaScript', 'React', 'Node.js', 'SQL']);
    assert.deepEqual(savedRecord.profile.embedding, [0.11, 0.22, 0.33]);

    const filesOnDisk = await fs.readdir(tempDir);
    assert.equal(filesOnDisk.length, 1);
    assert.equal(filesOnDisk[0], result.resume.fileName);
  });

  it('does not save file or DB record when Gemini fails during upload', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.7 mock pdf content', 'ascii');
    let dbCalled = false;

    const mockPrisma = {
      $transaction: async () => {
        dbCalled = true;
      },
    };

    const failingAiService = {
      extractResumeProfile: async () => {
        const err = new Error('AI resume extraction failed. Please retry.');
        err.statusCode = 502;
        throw err;
      },
      generateEmbedding: async () => [0.1],
    };

    await assert.rejects(
      () =>
        processResumeUpload(
          42,
          { originalname: 'resume.pdf', size: pdfBuffer.length, buffer: pdfBuffer },
          {
            uploadsDir: tempDir,
            prisma: mockPrisma,
            aiService: failingAiService,
            parsePdf: async () => ({
              text: 'Valid readable resume text that is definitely longer than twenty characters.',
            }),
          }
        ),
      (err) => err.statusCode === 502
    );

    assert.equal(dbCalled, false);
    const filesOnDisk = await fs.readdir(tempDir);
    assert.equal(filesOnDisk.length, 0);
  });

  it('enforces candidate role and user ownership on GET /api/resume/profile', async () => {
    const origSecret = env.jwtSecret;
    env.jwtSecret = 'unit-test-jwt-secret';

    try {
      const candidateUser = {
        id: 7,
        name: 'Candidate Seven',
        email: 'c7@example.com',
        role: 'candidate',
        createdAt: new Date(),
      };
      const adminUser = {
        id: 1,
        name: 'Admin',
        email: 'admin@example.com',
        role: 'admin',
        createdAt: new Date(),
      };

      Object.defineProperty(prisma, 'user', {
        configurable: true,
        value: {
          findUnique: async ({ where }) => {
            if (where.id === 7) return candidateUser;
            if (where.id === 1) return adminUser;
            return null;
          },
        },
      });

      let queriedUserId = null;
      Object.defineProperty(prisma, 'resume', {
        configurable: true,
        value: {
          findFirst: async ({ where }) => {
            queriedUserId = where.userId;
            return {
              id: 99,
              userId: where.userId,
              fileName: 'abc.pdf',
              fileType: 'pdf',
              createdAt: new Date(),
              profile: {
                id: 55,
                ...VALID_EXTRACTED_PROFILE,
                embedding: [0.5, 0.6],
                updatedAt: new Date(),
              },
            };
          },
        },
      });

      const app = createApp();
      const server = http.createServer(app);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address();

      try {
        const candidateToken = jwt.sign({ userId: 7, role: 'candidate' }, env.jwtSecret);
        const adminToken = jwt.sign({ userId: 1, role: 'admin' }, env.jwtSecret);

        const adminRes = await fetch(`http://127.0.0.1:${port}/api/resume/profile`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        assert.equal(adminRes.status, 403);

        const candRes = await fetch(`http://127.0.0.1:${port}/api/resume/profile`, {
          headers: { Authorization: `Bearer ${candidateToken}` },
        });
        assert.equal(candRes.status, 200);
        const body = await candRes.json();
        assert.equal(queriedUserId, 7);
        assert.equal(body.resume.id, 99);
        assert.equal(body.profile.hasEmbedding, true);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    } finally {
      env.jwtSecret = origSecret;
      delete prisma.user;
      delete prisma.resume;
    }
  });
});
