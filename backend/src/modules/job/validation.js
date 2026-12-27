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
