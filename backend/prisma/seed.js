import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function seedAdmin() {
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

async function seedJobs() {
  const jobsPath = path.resolve(__dirname, '../data/jobs.json');
  if (!fs.existsSync(jobsPath)) return;

  const jobs = JSON.parse(fs.readFileSync(jobsPath, 'utf-8'));
  for (const job of jobs) {
    await prisma.jobListing.upsert({
      where: { slug: job.slug },
      update: {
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
      },
      create: {
        slug: job.slug,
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
      },
    });
  }
  console.log(`[Seed] Seeded ${jobs.length} job_listings`);
}

async function seedGovernmentJobs() {
  const govPath = path.resolve(__dirname, '../data/government_jobs.json');
  if (!fs.existsSync(govPath)) return;

  const govJobs = JSON.parse(fs.readFileSync(govPath, 'utf-8'));
  for (const item of govJobs) {
    const govJob = await prisma.governmentJob.upsert({
      where: { slug: item.slug },
      update: {
        organization: item.organization,
        title: item.title,
        qualification: item.qualification,
        requiredSkills: item.requiredSkills,
        recruitmentProcess: item.recruitmentProcess,
        officialNotificationUrl: item.officialNotificationUrl,
        closingDate: item.closingDate ? new Date(item.closingDate) : null,
        lastVerified: item.lastVerified ? new Date(item.lastVerified) : null,
        isActive: true,
      },
      create: {
        slug: item.slug,
        organization: item.organization,
        title: item.title,
        qualification: item.qualification,
        requiredSkills: item.requiredSkills,
        recruitmentProcess: item.recruitmentProcess,
        officialNotificationUrl: item.officialNotificationUrl,
        closingDate: item.closingDate ? new Date(item.closingDate) : null,
        lastVerified: item.lastVerified ? new Date(item.lastVerified) : null,
        isActive: true,
      },
    });

    if (item.eligibilityRules) {
      await prisma.eligibilityRule.upsert({
        where: { governmentJobId: govJob.id },
        update: {
          minAge: item.eligibilityRules.minAge ?? null,
          maxAge: item.eligibilityRules.maxAge ?? null,
          minPercentage: item.eligibilityRules.minPercentage ?? null,
          degreeRequired: item.eligibilityRules.degreeRequired ?? true,
          allowedBranches: item.eligibilityRules.allowedBranches ?? [],
          minExperienceYears: item.eligibilityRules.minExperienceYears ?? 0,
          extraRequirements: item.eligibilityRules.extraRequirements ?? null,
        },
        create: {
          governmentJobId: govJob.id,
          minAge: item.eligibilityRules.minAge ?? null,
          maxAge: item.eligibilityRules.maxAge ?? null,
          minPercentage: item.eligibilityRules.minPercentage ?? null,
          degreeRequired: item.eligibilityRules.degreeRequired ?? true,
          allowedBranches: item.eligibilityRules.allowedBranches ?? [],
          minExperienceYears: item.eligibilityRules.minExperienceYears ?? 0,
          extraRequirements: item.eligibilityRules.extraRequirements ?? null,
        },
      });
    }
  }
  console.log(`[Seed] Seeded ${govJobs.length} government_jobs + eligibility_rules`);
}

async function main() {
  await seedAdmin();
  await seedJobs();
  await seedGovernmentJobs();
}

main()
  .catch((err) => {
    console.error('[Seed Error]', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
