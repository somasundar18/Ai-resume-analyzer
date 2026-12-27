import { z } from 'zod';

export const startInterviewSchema = z.object({
  targetRole: z.string().trim().min(2, 'Target role is required').max(120),
});

export const submitAnswerSchema = z.object({
  answerText: z.string().trim().min(1, 'Answer cannot be empty').max(20000),
  language: z.string().trim().max(40).optional(),
});
