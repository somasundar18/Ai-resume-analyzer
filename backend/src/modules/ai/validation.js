import { z } from 'zod';

const nullableString = z.union([z.string(), z.null()]).optional().transform((v) => v ?? '');

const educationItemSchema = z.object({
  degree: nullableString,
  institution: nullableString,
  year: nullableString,
  score: nullableString,
});

const projectItemSchema = z.object({
  title: z.string().trim().min(1),
  description: nullableString,
  technologies: z.array(z.string()).default([]),
});

const workItemSchema = z.object({
  role: nullableString,
  company: nullableString,
  duration: nullableString,
  description: nullableString,
});

const certificationItemSchema = z.union([
  z.string().trim().min(1).transform((name) => ({ name, issuer: '', year: '' })),
  z.object({
    name: z.string().trim().min(1),
    issuer: nullableString,
    year: nullableString,
  }),
]);

export const extractedResumeProfileSchema = z.object({
  education: z.array(educationItemSchema).default([]),
  skills: z.array(z.string().trim().min(1)).default([]),
  technicalSkills: z.array(z.string().trim().min(1)).default([]),
  softSkills: z.array(z.string().trim().min(1)).default([]),
  projects: z.array(projectItemSchema).default([]),
  internships: z.array(workItemSchema).default([]),
  certifications: z.array(certificationItemSchema).default([]),
  experience: z.array(workItemSchema).default([]),
  achievements: z.array(z.string().trim().min(1)).default([]),
});
