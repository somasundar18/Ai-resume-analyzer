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
