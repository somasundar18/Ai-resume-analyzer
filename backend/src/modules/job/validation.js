import { z } from 'zod';

export const analyzeJdSchema = z
  .object({
    jobListingId: z.coerce.number().int().positive().optional(),
    customTitle: z.string().trim().max(150).optional(),
    jdText: z.string().trim().optional(),
  })
  .refine(
    (data) => Boolean(data.jobListingId) || Boolean(data.jdText && data.jdText.length >= 20),
    {
      message: 'Select a predefined job or provide a JD with at least 20 characters.',
    }
  );

export const eligibilityInfoSchema = z
  .object({
    dob: z.string().trim().optional(),
    age: z.coerce.number().int().min(15).max(80).optional(),
    degreeCompleted: z.enum(['completed', 'pursuing', 'not_completed']),
    percentage: z.coerce.number().min(0).max(100).optional(),
    cgpa: z.coerce.number().min(0).max(10).optional(),
    branch: z.string().trim().min(1, 'Branch is required').max(100),
    graduationYear: z.coerce.number().int().min(1980).max(2035),
    experienceYears: z.coerce.number().min(0).max(50),
  })
  .passthrough()
  .refine((d) => Boolean(d.dob) || d.age !== undefined, {
    message: 'Date of birth or age is required.',
  })
  .refine((d) => d.percentage !== undefined || d.cgpa !== undefined, {
    message: 'Percentage or CGPA is required.',
  });

const nullableDate = z.union([z.string().trim(), z.null()]).optional().transform((v) => (v ? v : null));

export const adminJobSchema = z.object({
  company: z.string().trim().min(1, 'Company is required').max(120),
  title: z.string().trim().min(1, 'Title is required').max(150),
  location: z.string().trim().min(1, 'Location is required').max(120),
  jdText: z.string().trim().min(10, 'JD text must be at least 10 characters'),
  requiredSkills: z.array(z.string().trim().min(1)).default([]),
  preferredTechnologies: z.array(z.string().trim().min(1)).default([]),
  educationReq: z.string().trim().nullable().optional(),
  experienceMin: z.coerce.number().int().min(0).max(30).default(0),
  experienceMax: z.coerce.number().int().min(0).max(40).nullable().optional(),
  closingDate: nullableDate,
  lastVerified: nullableDate,
  isActive: z.boolean().optional(),
});

export const adminGovJobSchema = z.object({
  organization: z.string().trim().min(1, 'Organization is required').max(150),
  title: z.string().trim().min(1, 'Title is required').max(150),
  qualification: z.string().trim().min(1, 'Qualification is required'),
  requiredSkills: z.array(z.string().trim().min(1)).default([]),
  recruitmentProcess: z.string().trim().min(1, 'Recruitment process is required'),
  officialNotificationUrl: z.string().trim().url('Valid official notification URL is required'),
  closingDate: nullableDate,
  lastVerified: nullableDate,
  isActive: z.boolean().optional(),
  eligibilityRules: z
    .object({
      minAge: z.coerce.number().int().min(14).max(70).nullable().optional(),
      maxAge: z.coerce.number().int().min(14).max(80).nullable().optional(),
      minPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
      degreeRequired: z.boolean().default(true),
      allowedBranches: z.array(z.string().trim().min(1)).default([]),
      minExperienceYears: z.coerce.number().min(0).max(30).nullable().optional(),
    })
    .optional(),
});
