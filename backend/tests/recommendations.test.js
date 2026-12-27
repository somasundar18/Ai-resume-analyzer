import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateGovernmentEligibility,
  getMissingEligibilityFields,
  isJobClosed,
} from '../src/modules/job/eligibility.js';
import {
  getLatestJdAnalysis,
  getRecommendedGovJobs,
  getRecommendedJobs,
} from '../src/modules/job/service.js';

const SAMPLE_PROFILE = {
  id: 1,
  skills: ['JavaScript', 'React', 'SQL'],
  technicalSkills: ['Node.js', 'MySQL'],
  softSkills: [],
  projects: [],
  experience: [{ role: 'Dev', company: 'X', duration: '1 year' }],
  internships: [],
  education: [{ degree: 'B.Tech CS', institution: 'NIT', year: '2023' }],
  eligibilityInfo: null,
};

describe('Step 4: Private & Government Job Recommendations (mocked Gemini & DB)', () => {
  it('labels expired closingDate as Closed and leaves null/future open', () => {
    const now = new Date('2026-12-27T00:00:00Z');
    assert.equal(isJobClosed('2026-12-01T00:00:00Z', now), true);
    assert.equal(isJobClosed('2027-02-01T00:00:00Z', now), false);
    assert.equal(isJobClosed(null, now), false);
  });

  it('detects missing eligibility fields and evaluates ELIGIBLE / NOT_ELIGIBLE / CANNOT_DETERMINE', () => {
    assert.deepEqual(getMissingEligibilityFields({}), [
      'dob',
      'degreeCompleted',
      'percentage',
      'branch',
      'graduationYear',
      'experienceYears',
    ]);

    const rule = {
      minAge: 18,
      maxAge: 28,
      minPercentage: 65,
      degreeRequired: true,
      allowedBranches: ['CSE', 'CS', 'IT'],
      minExperienceYears: 0,
    };

    const eligible = evaluateGovernmentEligibility(
      {
        dob: '2001-05-10',
        degreeCompleted: 'completed',
        percentage: 78,
        branch: 'CSE',
        graduationYear: 2023,
        experienceYears: 1,
      },
      rule,
      new Date('2026-12-27T00:00:00Z')
    );
    assert.equal(eligible.status, 'ELIGIBLE');

    const notEligible = evaluateGovernmentEligibility(
      {
        dob: '1990-01-01',
        degreeCompleted: 'completed',
        percentage: 55,
        branch: 'Mechanical',
        graduationYear: 2012,
        experienceYears: 0,
      },
      rule,
      new Date('2026-12-27T00:00:00Z')
    );
    assert.equal(notEligible.status, 'NOT_ELIGIBLE');
    assert.equal(notEligible.reasons.length, 3);

    const cannotDetermine = evaluateGovernmentEligibility({}, null);
    assert.equal(cannotDetermine.status, 'CANNOT_DETERMINE');
  });

  it('ranks private dataset jobs, labels expired jobs Closed, and throws on Gemini failure', async () => {
    let savedMatches = [];
    const mockPrisma = {
      resume: {
        findFirst: async () => ({ id: 10, userId: 1, profile: SAMPLE_PROFILE }),
      },
      jobListing: {
        findMany: async () => [
          {
            id: 1,
            slug: 'python-role',
            title: 'Python Dev',
            company: 'A',
            location: 'Pune',
            requiredSkills: ['Python', 'Docker'],
            preferredTechnologies: [],
            experienceMin: 0,
            educationReq: null,
            closingDate: new Date('2025-01-01T00:00:00Z'),
            lastVerified: null,
          },
          {
            id: 2,
            slug: 'js-role',
            title: 'Full Stack JS',
            company: 'B',
            location: 'Bengaluru',
            requiredSkills: ['JavaScript', 'React', 'SQL'],
            preferredTechnologies: ['Node.js'],
            experienceMin: 1,
            educationReq: 'B.Tech',
            closingDate: null,
            lastVerified: null,
          },
        ],
      },
      $transaction: async (fn) => {
        const tx = {
          matchResult: {
            deleteMany: async () => ({ count: 0 }),
            createMany: async ({ data }) => {
              savedMatches = data;
            },
          },
        };
        return fn(tx);
      },
    };

    const okAi = {
      generateJobMatchExplanations: async ({ jobs }) => {
        const map = {};
        for (const j of jobs) map[j.id] = `Strong match for ${j.title}`;
        return map;
      },
    };

    const res = await getRecommendedJobs(1, { prisma: mockPrisma, aiService: okAi });
    assert.equal(res.jobs.length, 2);
    assert.equal(res.jobs[0].id, 2);
    assert.equal(res.jobs[0].isClosed, false);
    assert.equal(res.jobs[1].isClosed, true);
    assert.equal(res.jobs[1].statusLabel, 'Closed');
    assert.equal(savedMatches.length, 2);

    const failingAi = {
      generateJobMatchExplanations: async () => {
        const err = new Error('Gemini error');
        err.statusCode = 502;
        throw err;
      },
    };

    await assert.rejects(
      () => getRecommendedJobs(1, { prisma: mockPrisma, aiService: failingAi }),
      (err) => err.statusCode === 502
    );
  });

  it('asks for missing eligibility info first, then evaluates and ranks gov jobs', async () => {
    const profileMissing = { ...SAMPLE_PROFILE, eligibilityInfo: null };
    const profileComplete = {
      ...SAMPLE_PROFILE,
      eligibilityInfo: {
        dob: '2001-05-10',
        degreeCompleted: 'completed',
        percentage: 75,
        branch: 'CSE',
        graduationYear: 2023,
        experienceYears: 1,
      },
    };

    const govJobs = [
      {
        id: 101,
        slug: 'gov-1',
        organization: 'Org A',
        title: 'Engineer',
        qualification: 'B.Tech',
        requiredSkills: ['SQL', 'JavaScript'],
        recruitmentProcess: 'Exam',
        officialNotificationUrl: 'https://example.gov.in',
        closingDate: null,
        lastVerified: null,
        eligibilityRule: {
          minAge: 18,
          maxAge: 28,
          minPercentage: 60,
          degreeRequired: true,
          allowedBranches: ['CSE'],
          minExperienceYears: 0,
        },
      },
      {
        id: 102,
        slug: 'gov-2',
        organization: 'Org B',
        title: 'Senior Officer',
        qualification: 'B.Tech',
        requiredSkills: ['SQL', 'JavaScript'],
        recruitmentProcess: 'Exam',
        officialNotificationUrl: 'https://example.gov.in',
        closingDate: null,
        lastVerified: null,
        eligibilityRule: {
          minAge: 18,
          maxAge: 28,
          minPercentage: 85, // fails 75%
          degreeRequired: true,
          allowedBranches: ['CSE'],
          minExperienceYears: 0,
        },
      },
    ];

    const makePrisma = (profile) => ({
      resume: { findFirst: async () => ({ id: 10, userId: 1, profile }) },
      governmentJob: { findMany: async () => govJobs },
      $transaction: async (fn) =>
        fn({
          matchResult: {
            deleteMany: async () => ({ count: 0 }),
            createMany: async () => ({ count: 2 }),
          },
        }),
    });

    const first = await getRecommendedGovJobs(1, { prisma: makePrisma(profileMissing) });
    assert.equal(first.needsEligibilityInfo, true);
    assert.ok(first.missingFields.includes('dob'));

    const second = await getRecommendedGovJobs(1, {
      prisma: makePrisma(profileComplete),
      aiService: {
        generateGovJobExplanations: async ({ govJobs: list }) => {
          const map = {};
          for (const g of list) map[g.id] = `Explanation for ${g.title}`;
          return map;
        },
      },
    });
    assert.equal(second.needsEligibilityInfo, false);
    assert.equal(second.jobs[0].id, 101);
    assert.equal(second.jobs[0].eligibilityStatus, 'ELIGIBLE');
    assert.equal(second.jobs[1].id, 102);
    assert.equal(second.jobs[1].eligibilityStatus, 'NOT_ELIGIBLE');
  });

  it('preserves effectiveWeightPercent in getLatestJdAnalysis from saved breakdown', async () => {
    const savedBreakdown = [
      { key: 'skill', label: 'Required Skills', active: true, score: 80, baseWeightPercent: 40, effectiveWeightPercent: 53.3 },
      { key: 'technology', label: 'Technologies', active: true, score: 100, baseWeightPercent: 20, effectiveWeightPercent: 26.7 },
      { key: 'experience', label: 'Experience', active: false, score: null, baseWeightPercent: 15, effectiveWeightPercent: 0 },
      { key: 'education', label: 'Education', active: false, score: null, baseWeightPercent: 10, effectiveWeightPercent: 0 },
      { key: 'semantic', label: 'Semantic Similarity', active: true, score: 60, baseWeightPercent: 15, effectiveWeightPercent: 20 },
    ];

    const mockPrisma = {
      resume: {
        findFirst: async () => ({ id: 1 }),
      },
      jdAnalysis: {
        findFirst: async () => ({
          id: 5,
          resumeId: 1,
          jobListingId: null,
          customTitle: 'Test JD',
          finalMatchPercent: 81.3,
          breakdown: savedBreakdown,
          matchingSkills: ['React'],
          missingSkills: [],
          keywordGaps: [],
          relevantExperience: [],
          relevantProjects: [],
          improvements: ['Add tests'],
          aiExplanation: 'Good fit.',
          createdAt: new Date(),
          resume: { id: 1, fileName: 'a.pdf', resumeScore: 70, scoreDetails: {} },
        }),
      },
    };

    const res = await getLatestJdAnalysis(1, { prisma: mockPrisma });
    assert.equal(res.analysis.breakdown[0].effectiveWeightPercent, 53.3);
    assert.equal(res.analysis.breakdown[2].active, false);
  });
});
