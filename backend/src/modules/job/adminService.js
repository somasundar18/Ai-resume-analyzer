import { prisma as defaultPrisma } from '../../config/prisma.js';
import { createHttpError } from '../../middleware/errorHandler.js';

function makeSlug(prefix, title) {
  const base = `${prefix}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return `${base}-${Date.now().toString(36)}`;
}

export async function getAdminOverview(deps = {}) {
  const prisma = deps.prisma || defaultPrisma;

  const [
    candidateCount,
    resumeCount,
    activeJobCount,
    activeGovJobCount,
    completedSessions,
  ] = await Promise.all([
    prisma.user.count({ where: { role: 'candidate' } }),
    prisma.resume.count({ where: { isActive: true } }),
    prisma.jobListing.count({ where: { isActive: true, isDeleted: false } }),
    prisma.governmentJob.count({ where: { isActive: true, isDeleted: false } }),
    prisma.interviewSession.findMany({
      where: { interviewStatus: 'COMPLETED' },
      select: { readinessScore: true },
    }),
  ]);

  const completedInterviewCount = completedSessions.length;
  const avgReadinessScore =
    completedInterviewCount > 0
      ? Math.round(
          (completedSessions.reduce((sum, s) => sum + (Number(s.readinessScore) || 0), 0) /
            completedInterviewCount) *
            10
        ) / 10
      : null;

  return {
    overview: {
      candidateCount,
      resumeCount,
      activeJobCount,
      activeGovJobCount,
      completedInterviewCount,
      avgReadinessScore,
    },
  };
}

export async function listAdminJobs(deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const jobs = await prisma.jobListing.findMany({
    where: { isDeleted: false },
    orderBy: { id: 'asc' },
  });
  return { jobs };
}

export async function createAdminJob(data, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const slug = data.slug || makeSlug(data.company, data.title);
  const job = await prisma.jobListing.create({
    data: {
      slug,
      company: data.company,
      title: data.title,
      location: data.location,
      jdText: data.jdText,
      requiredSkills: data.requiredSkills,
      preferredTechnologies: data.preferredTechnologies || [],
      educationReq: data.educationReq || null,
      experienceMin: data.experienceMin ?? 0,
      experienceMax: data.experienceMax ?? null,
      closingDate: data.closingDate ? new Date(data.closingDate) : null,
      lastVerified: data.lastVerified ? new Date(data.lastVerified) : null,
      isPredefined: true,
      isActive: data.isActive ?? true,
      isAdminModified: true,
      isDeleted: false,
    },
  });
  return { job };
}

export async function updateAdminJob(id, data, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const existing = await prisma.jobListing.findUnique({ where: { id: Number(id) } });
  if (!existing || existing.isDeleted) {
    throw createHttpError(404, 'Job listing not found.');
  }

  const job = await prisma.jobListing.update({
    where: { id: existing.id },
    data: {
      company: data.company,
      title: data.title,
      location: data.location,
      jdText: data.jdText,
      requiredSkills: data.requiredSkills,
      preferredTechnologies: data.preferredTechnologies || [],
      educationReq: data.educationReq || null,
      experienceMin: data.experienceMin ?? 0,
      experienceMax: data.experienceMax ?? null,
      closingDate: data.closingDate ? new Date(data.closingDate) : null,
      lastVerified: data.lastVerified ? new Date(data.lastVerified) : null,
      isActive: data.isActive ?? existing.isActive,
      isAdminModified: true,
    },
  });
  return { job };
}

export async function deleteAdminJob(id, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const existing = await prisma.jobListing.findUnique({ where: { id: Number(id) } });
  if (!existing || existing.isDeleted) {
    throw createHttpError(404, 'Job listing not found.');
  }

  await prisma.jobListing.update({
    where: { id: existing.id },
    data: {
      isDeleted: true,
      isActive: false,
      isAdminModified: true,
    },
  });
  return { deleted: true, id: existing.id };
}

export async function listAdminGovJobs(deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const govJobs = await prisma.governmentJob.findMany({
    where: { isDeleted: false },
    include: { eligibilityRule: true },
    orderBy: { id: 'asc' },
  });
  return { govJobs };
}

export async function createAdminGovJob(data, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const slug = data.slug || makeSlug(data.organization, data.title);

  const govJob = await prisma.governmentJob.create({
    data: {
      slug,
      organization: data.organization,
      title: data.title,
      qualification: data.qualification,
      requiredSkills: data.requiredSkills,
      recruitmentProcess: data.recruitmentProcess,
      officialNotificationUrl: data.officialNotificationUrl,
      closingDate: data.closingDate ? new Date(data.closingDate) : null,
      lastVerified: data.lastVerified ? new Date(data.lastVerified) : null,
      isActive: data.isActive ?? true,
      isAdminModified: true,
      isDeleted: false,
      eligibilityRule: data.eligibilityRules
        ? {
            create: {
              minAge: data.eligibilityRules.minAge ?? null,
              maxAge: data.eligibilityRules.maxAge ?? null,
              minPercentage: data.eligibilityRules.minPercentage ?? null,
              degreeRequired: data.eligibilityRules.degreeRequired ?? true,
              allowedBranches: data.eligibilityRules.allowedBranches ?? [],
              minExperienceYears: data.eligibilityRules.minExperienceYears ?? 0,
            },
          }
        : undefined,
    },
    include: { eligibilityRule: true },
  });
  return { govJob };
}

export async function updateAdminGovJob(id, data, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const existing = await prisma.governmentJob.findUnique({ where: { id: Number(id) } });
  if (!existing || existing.isDeleted) {
    throw createHttpError(404, 'Government job not found.');
  }

  const govJob = await prisma.governmentJob.update({
    where: { id: existing.id },
    data: {
      organization: data.organization,
      title: data.title,
      qualification: data.qualification,
      requiredSkills: data.requiredSkills,
      recruitmentProcess: data.recruitmentProcess,
      officialNotificationUrl: data.officialNotificationUrl,
      closingDate: data.closingDate ? new Date(data.closingDate) : null,
      lastVerified: data.lastVerified ? new Date(data.lastVerified) : null,
      isActive: data.isActive ?? existing.isActive,
      isAdminModified: true,
      eligibilityRule: data.eligibilityRules
        ? {
            upsert: {
              update: {
                minAge: data.eligibilityRules.minAge ?? null,
                maxAge: data.eligibilityRules.maxAge ?? null,
                minPercentage: data.eligibilityRules.minPercentage ?? null,
                degreeRequired: data.eligibilityRules.degreeRequired ?? true,
                allowedBranches: data.eligibilityRules.allowedBranches ?? [],
                minExperienceYears: data.eligibilityRules.minExperienceYears ?? 0,
              },
              create: {
                minAge: data.eligibilityRules.minAge ?? null,
                maxAge: data.eligibilityRules.maxAge ?? null,
                minPercentage: data.eligibilityRules.minPercentage ?? null,
                degreeRequired: data.eligibilityRules.degreeRequired ?? true,
                allowedBranches: data.eligibilityRules.allowedBranches ?? [],
                minExperienceYears: data.eligibilityRules.minExperienceYears ?? 0,
              },
            },
          }
        : undefined,
    },
    include: { eligibilityRule: true },
  });

  return { govJob };
}

export async function deleteAdminGovJob(id, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;
  const existing = await prisma.governmentJob.findUnique({ where: { id: Number(id) } });
  if (!existing || existing.isDeleted) {
    throw createHttpError(404, 'Government job not found.');
  }

  await prisma.governmentJob.update({
    where: { id: existing.id },
    data: {
      isDeleted: true,
      isActive: false,
      isAdminModified: true,
    },
  });
  return { deleted: true, id: existing.id };
}

export async function listAdminCandidates(deps = {}) {
  const prisma = deps.prisma || defaultPrisma;

  const users = await prisma.user.findMany({
    where: { role: 'candidate' },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      resumes: {
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { id: true, fileType: true, resumeScore: true, createdAt: true },
      },
      jdAnalyses: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { id: true, customTitle: true, finalMatchPercent: true, createdAt: true },
      },
      interviewSessions: {
        where: { interviewStatus: 'COMPLETED' },
        orderBy: { completedAt: 'desc' },
        select: { id: true, targetRole: true, readinessScore: true, completedAt: true },
      },
    },
  });

  const candidates = users.map((u) => {
    const activeResume = u.resumes[0] || null;
    const latestJd = u.jdAnalyses[0] || null;
    const latestInterview = u.interviewSessions[0] || null;
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      createdAt: u.createdAt,
      hasResume: Boolean(activeResume),
      resumeScore: activeResume?.resumeScore ?? null,
      latestJdTitle: latestJd?.customTitle ?? null,
      latestJdMatchPercent: latestJd?.finalMatchPercent ?? null,
      completedInterviews: u.interviewSessions.length,
      latestReadinessScore: latestInterview?.readinessScore ?? null,
      latestInterviewRole: latestInterview?.targetRole ?? null,
    };
  });

  return { candidates };
}
