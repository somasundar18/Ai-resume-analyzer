import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from '../src/config/env.js';
import { prisma as defaultPrisma } from '../src/config/prisma.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function seedAdmin(prisma = defaultPrisma) {
  if (!env.adminEmail || !env.adminPassword) {
    console.warn('[Seed] ADMIN_EMAIL or ADMIN_PASSWORD not set in .env; skipping admin seed.');
    return;
  }

  const hashedPassword = await bcrypt.hash(env.adminPassword, 12);

  await prisma.user.upsert({
    where: { email: env.adminEmail },
    update: {
      name: env.adminName,
      password: hashedPassword,
      role: 'admin',
    },
    create: {
      name: env.adminName,
      email: env.adminEmail,
      password: hashedPassword,
      role: 'admin',
    },
  });

  console.log(`[Seed] Admin ensured: ${env.adminEmail}`);
}

export async function seedJobs(prisma = defaultPrisma, customJobs = null) {
  const jobsPath = path.resolve(__dirname, '../data/jobs.json');
  const jobs = customJobs || (fs.existsSync(jobsPath) ? JSON.parse(fs.readFileSync(jobsPath, 'utf-8')) : []);

  for (const job of jobs) {
    const existing = await prisma.jobListing.findUnique({ where: { slug: job.slug } });
    if (existing && (existing.isAdminModified || existing.isDeleted)) {
      continue;
    }

    const payload = {
      company: job.company,
      title: job.title,
      location: job.location,
      jdText: job.jdText,
      requiredSkills: job.requiredSkills,
      preferredTechnologies: job.preferredTechnologies || [],
      educationReq: job.educationReq || null,
      experienceMin: job.experienceMin ?? 0,
      experienceMax: job.experienceMax ?? null,
      closingDate: job.closingDate ? new Date(job.closingDate) : null,
      lastVerified: job.lastVerified ? new Date(job.lastVerified) : null,
      isPredefined: true,
      isActive: true,
    };

    if (existing) {
      await prisma.jobListing.update({ where: { id: existing.id }, data: payload });
    } else {
      await prisma.jobListing.create({ data: { slug: job.slug, ...payload } });
    }
  }
  console.log(`[Seed] Processed ${jobs.length} job_listings (preserving admin edits/deletes)`);
}

export async function seedGovernmentJobs(prisma = defaultPrisma, customGovJobs = null) {
  const govPath = path.resolve(__dirname, '../data/government_jobs.json');
  const govJobs =
    customGovJobs || (fs.existsSync(govPath) ? JSON.parse(fs.readFileSync(govPath, 'utf-8')) : []);

  for (const item of govJobs) {
    const existing = await prisma.governmentJob.findUnique({ where: { slug: item.slug } });
    if (existing && (existing.isAdminModified || existing.isDeleted)) {
      continue;
    }

    const govPayload = {
      organization: item.organization,
      title: item.title,
      qualification: item.qualification,
      requiredSkills: item.requiredSkills,
      recruitmentProcess: item.recruitmentProcess,
      officialNotificationUrl: item.officialNotificationUrl,
      closingDate: item.closingDate ? new Date(item.closingDate) : null,
      lastVerified: item.lastVerified ? new Date(item.lastVerified) : null,
      isActive: true,
    };

    const govJob = existing
      ? await prisma.governmentJob.update({ where: { id: existing.id }, data: govPayload })
      : await prisma.governmentJob.create({ data: { slug: item.slug, ...govPayload } });

    if (item.eligibilityRules) {
      const rulePayload = {
        minAge: item.eligibilityRules.minAge ?? null,
        maxAge: item.eligibilityRules.maxAge ?? null,
        minPercentage: item.eligibilityRules.minPercentage ?? null,
        degreeRequired: item.eligibilityRules.degreeRequired ?? true,
        allowedBranches: item.eligibilityRules.allowedBranches ?? [],
        minExperienceYears: item.eligibilityRules.minExperienceYears ?? 0,
        extraRequirements: item.eligibilityRules.extraRequirements ?? null,
      };

      await prisma.eligibilityRule.upsert({
        where: { governmentJobId: govJob.id },
        update: rulePayload,
        create: { governmentJobId: govJob.id, ...rulePayload },
      });
    }
  }
  console.log(`[Seed] Processed ${govJobs.length} government_jobs (preserving admin edits/deletes)`);
}

async function main() {
  await seedAdmin();
  await seedJobs();
  await seedGovernmentJobs();
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main()
    .catch((err) => {
      console.error('[Seed Error]', err);
      process.exit(1);
    })
    .finally(async () => {
      await defaultPrisma.$disconnect();
    });
}
