import { z } from 'zod';

export const generateRoadmapSchema = z.object({
  targetRole: z.string().trim().min(2, 'Target role is required').max(120),
});
