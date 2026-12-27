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

export const extractedJdSchema = z.object({
  requiredSkills: z.array(z.string().trim().min(1)).default([]),
  requiredTechnologies: z.array(z.string().trim().min(1)).default([]),
  requiredExperienceMonths: z
    .union([z.number().nonnegative(), z.null()])
    .optional()
    .transform((v) => (typeof v === 'number' && v > 0 ? v : null)),
  educationRequirement: z
    .object({
      required: z.boolean().default(false),
      level: z
        .union([z.string(), z.null()])
        .optional()
        .transform((v) => (v && v.trim() ? v.trim() : null)),
      fields: z.array(z.string().trim().min(1)).default([]),
    })
    .default({ required: false, level: null, fields: [] }),
  keywords: z.array(z.string().trim().min(1)).default([]),
});

export const jdImprovementSchema = z.object({
  aiExplanation: z.string().trim().min(1),
  improvements: z.array(z.string().trim().min(1)).default([]),
});

export const batchJobExplanationsSchema = z.object({
  explanations: z
    .array(
      z.object({
        id: z.coerce.number().int().positive(),
        explanation: z.string().trim().min(1),
      })
    )
    .min(1),
});

export const interviewQuestionSchema = z.object({
  questionText: z.string().trim().min(5),
  topic: z.string().trim().optional().default(''),
  inputFormat: z.string().trim().optional().default(''),
  outputFormat: z.string().trim().optional().default(''),
  constraints: z.array(z.string()).optional().default([]),
  examples: z.array(z.string()).optional().default([]),
});

export const interviewEvaluationSchema = z.object({
  score: z.coerce.number().min(0).max(100),
  feedback: z.string().trim().min(1),
  strengths: z.array(z.string()).default([]),
  improvements: z.array(z.string()).default([]),
  codingDetails: z
    .object({
      logic: z.string().optional().default(''),
      correctness: z.string().optional().default(''),
      timeComplexity: z.string().optional().default(''),
      spaceComplexity: z.string().optional().default(''),
      edgeCases: z.string().optional().default(''),
      codeQuality: z.string().optional().default(''),
    })
    .optional(),
  communicationDetails: z
    .object({
      clarity: z.string().optional().default(''),
      structure: z.string().optional().default(''),
      fluency: z.string().optional().default(''),
      relevance: z.string().optional().default(''),
    })
    .optional(),
});

export const interviewSummarySchema = z.object({
  overallFeedback: z.string().trim().min(1),
});

export const learningRecommendationsSchema = z.object({
  recommendations: z
    .array(
      z.object({
        category: z.string().trim().min(1),
        title: z.string().trim().min(1),
        description: z.string().trim().min(1),
        priority: z.enum(['high', 'medium', 'low']).default('medium'),
        skills: z.array(z.string().trim().min(1)).default([]),
        practiceTasks: z.array(z.string().trim().min(1)).default([]),
      })
    )
    .min(1),
});

export const roadmapSchema = z.object({
  summary: z.string().trim().min(1),
  phases: z
    .array(
      z.object({
        phase: z.string().trim().min(1),
        duration: z.string().trim().min(1),
        priority: z.enum(['high', 'medium', 'low']).default('high'),
        focusAreas: z.array(z.string().trim().min(1)).default([]),
        tasks: z.array(z.string().trim().min(1)).default([]),
        milestone: z.string().trim().optional().default(''),
      })
    )
    .min(1),
});
