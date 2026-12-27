import { z } from 'zod';

export const ALLOWED_RESUME_TYPES = ['pdf', 'docx'];
export const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024;

export const uploadMetaSchema = z.object({
  originalname: z.string().min(1),
  size: z.number().int().positive().max(MAX_RESUME_SIZE_BYTES, 'File size must not exceed 5 MB'),
});
