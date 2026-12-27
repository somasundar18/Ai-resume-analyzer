import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCosineSimilarityScore,
  computeEducationScore,
  computeResumeScore,
  computeWeightedJdScore,
  normalizeSkill,
} from '../src/modules/job/scoring.js';
import { analyzeSelectedJd, getLatestJdAnalysis, recalculateJdAnalysis } from '../src/modules/job/service.js';

describe('JD & Resume deterministic scoring formulas', () => {
  it('normalizes common skill aliases (JS = JavaScript, NodeJS = Node.js, etc.)', () => {
    assert.equal(normalizeSkill('JS'), 'javascript');
    assert.equal(normalizeSkill('JavaScript'), 'javascript');
    assert.equal(normalizeSkill('NodeJS'), 'node.js');
    assert.equal(normalizeSkill('React.js'), 'react');
    assert.equal(normalizeSkill('Postgres'), 'postgresql');
  });

  it('computes weighted JD score with all 5 components and caps experience at 100', () => {
    const profile = {
      skills: ['JS', 'REST', 'SQL'],
      technicalSkills: ['ReactJS', 'Node.js'],
      softSkills: [],
      projects: [],
      experience: [{ role: 'Dev', company: 'Acme', duration: '3 years' }],
      internships: [],
      education: [{ degree: 'B.Tech Computer Science', institution: 'NIT', year: '2022' }],
    };

    const result = computeWeightedJdScore({
      profile,
      resumeEmbedding: [1, 0],
      jdExtracted: {
        requiredSkills: ['JavaScript', 'SQL', 'Docker'], // 2/3 = 66.7
        requiredTechnologies: ['React', 'NodeJS'], // 2/2 = 100
        requiredExperienceMonths: 24, // 36/24 -> capped at 100
        educationRequirement: { required: true, level: 'bachelor', fields: ['Computer Science'] }, // 100
        keywords: [],
      },
      jdEmbedding: [1, 0], // cosine = 1 -> 100
    });

    assert.equal(result.skillScore, 66.7);
    assert.equal(result.technologyScore, 100);
    assert.equal(result.experienceScore, 100);
    assert.equal(result.educationScore, 100);
    assert.equal(result.semanticSimilarity, 100);
    // 66.7*0.4 + 100*0.2 + 100*0.15 + 100*0.1 + 100*0.15 = 26.68 + 60 = 86.7
    assert.equal(result.finalMatchPercent, 86.7);
  });

  it('redistributes weights when JD omits experience and education requirements', () => {
    const profile = {
      skills: ['JavaScript'],
      technicalSkills: ['React'],
      softSkills: [],
      projects: [],
      experience: [],
      internships: [],
      education: [],
    };

    const result = computeWeightedJdScore({
      profile,
      resumeEmbedding: [1, 0],
      jdExtracted: {
        requiredSkills: ['JavaScript'], // 100 (weight 0.40)
        requiredTechnologies: ['React'], // 100 (weight 0.20)
        requiredExperienceMonths: null, // omitted
        educationRequirement: { required: false, level: null, fields: [] }, // omitted
        keywords: [],
      },
      jdEmbedding: [0, 1], // 0 (weight 0.15)
    });

    // Active weights: 0.40 + 0.20 + 0.15 = 0.75
    // Weighted sum: (100*0.40 + 100*0.20 + 0*0.15) / 0.75 = 60 / 0.75 = 80
    assert.equal(result.finalMatchPercent, 80);
    const expPart = result.breakdown.find((b) => b.key === 'experience');
    assert.equal(expPart.active, false);
    assert.equal(expPart.effectiveWeightPercent, 0);
  });

  it('scores education as 100 (met), 50 (pursuing or related), and 0 (not met)', () => {
    const req = { required: true, level: 'bachelor', fields: ['Computer Science'] };

    assert.equal(
      computeEducationScore([{ degree: 'B.Tech Computer Science', institution: 'IIT', year: '2022' }], req),
      100
    );
    assert.equal(
      computeEducationScore([{ degree: 'B.Tech Computer Science (Pursuing)', institution: 'IIT', year: '2027' }], req),
      50
    );
    assert.equal(
      computeEducationScore([{ degree: 'B.A. History', institution: 'DU', year: '2022' }], req),
      0
    );
  });

  it('clamps negative cosine similarity to 0', () => {
    assert.equal(computeCosineSimilarityScore([1, 0], [-1, 0]), 0);
    assert.equal(computeCosineSimilarityScore([1, 1], [1, 1]), 100);
  });

  it('computes deterministic resume score out of 100 (30/25/20/15/10)', () => {
    const fullProfile = {
      skills: ['JS', 'TS', 'Python', 'Java', 'SQL', 'React', 'Node.js', 'Docker', 'Git', 'AWS'],
      projects: [
        { title: 'P1', description: 'Desc', technologies: ['React'] },
        { title: 'P2', description: 'Desc', technologies: ['Node.js'] },
        { title: 'P3', description: 'Desc', technologies: ['SQL'] },
      ],
      experience: [{ role: 'SWE', company: 'A' }, { role: 'SWE2', company: 'B' }],
      internships: [],
      education: [{ degree: 'B.Tech', institution: 'IIT', year: '2023' }],
      certifications: [{ name: 'AWS' }, { name: 'GCP' }],
      achievements: ['Hackathon Winner'],
    };

    const score = computeResumeScore(fullProfile);
    assert.equal(score.total, 100);
    assert.equal(score.breakdown.skills.score, 30);
    assert.equal(score.breakdown.projects.score, 25);
    assert.equal(score.breakdown.experience.score, 20);
    assert.equal(score.breakdown.education.score, 15);
    assert.equal(score.breakdown.certificationsAndAchievements.score, 10);
  });

  it('aborts and saves nothing to DB if Gemini fails during analyzeSelectedJd', async () => {
    let transactionCalled = false;
    const mockPrisma = {
      resume: {
        findFirst: async () => ({
          id: 1,
          userId: 5,
          rawText: 'JavaScript React developer',
          profile: {
            skills: ['JavaScript'],
            technicalSkills: ['React'],
            softSkills: [],
            projects: [],
            experience: [],
            internships: [],
            education: [],
            certifications: [],
            achievements: [],
            embedding: [1, 0],
          },
        }),
      },
      $transaction: async () => {
        transactionCalled = true;
      },
    };

    const failingAi = {
      extractJdRequirements: async () => {
        const err = new Error('Gemini unavailable');
        err.statusCode = 502;
        throw err;
      },
    };

    await assert.rejects(
      () =>
        analyzeSelectedJd(
          5,
          { jdText: 'Looking for a React developer with 2 years experience.' },
          null,
          { prisma: mockPrisma, aiService: failingAi }
        ),
      (err) => err.statusCode === 502
    );

    assert.equal(transactionCalled, false);
  });

  it('flags resumeChanged=true when latest JD analysis belongs to an older resume and recalculates against active resume', async () => {
    let createdCount = 0;
    const oldAnalysis = {
      id: 10,
      userId: 5,
      resumeId: 1,
      jobListingId: null,
      customTitle: 'Backend Engineer',
      jdText: 'Need Node.js and SQL experience.',
      finalMatchPercent: 55,
      createdAt: new Date(),
      resume: { id: 1, fileName: 'old.pdf', resumeScore: 60, scoreDetails: {} },
    };

    const mockPrisma = {
      resume: {
        findFirst: async () => ({
          id: 2,
          userId: 5,
          rawText: 'Node.js SQL React',
          profile: {
            skills: ['Node.js', 'SQL', 'React'],
            technicalSkills: ['Node.js', 'SQL'],
            softSkills: [],
            projects: [{ title: 'API', description: 'Node API', technologies: ['Node.js'] }],
            experience: [],
            internships: [],
            education: [{ degree: 'B.Tech CS', institution: 'NIT', year: '2024' }],
            certifications: [],
            achievements: [],
            embedding: [1, 0],
          },
        }),
      },
      jdAnalysis: {
        findFirst: async () => oldAnalysis,
        findUnique: async () => oldAnalysis,
      },
      $transaction: async (fn) =>
        fn({
          resume: { update: async () => ({}) },
          jdAnalysis: {
            create: async ({ data }) => {
              createdCount += 1;
              return { id: 11, ...data, createdAt: new Date() };
            },
          },
          matchResult: { create: async () => ({}) },
        }),
    };

    const latestRes = await getLatestJdAnalysis(5, { prisma: mockPrisma });
    assert.equal(latestRes.analysis, null);
    assert.equal(latestRes.resumeChanged, true);
    assert.equal(latestRes.staleAnalysis.id, 10);

    const recalc = await recalculateJdAnalysis(5, 10, {
      prisma: mockPrisma,
      aiService: {
        extractJdRequirements: async () => ({
          requiredSkills: ['Node.js', 'SQL'],
          requiredTechnologies: [],
          requiredExperienceMonths: null,
          educationRequirement: { required: false, level: null, fields: [] },
          keywords: ['Node.js'],
        }),
        generateEmbedding: async () => [1, 0],
        generateJdImprovements: async () => ({
          aiExplanation: 'Strong match with new resume.',
          improvements: ['Add Docker'],
        }),
      },
    });

    assert.equal(createdCount, 1);
    assert.equal(recalc.id, 11);
    assert.equal(recalc.finalMatchPercent, 100);
  });
});
