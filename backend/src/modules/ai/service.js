import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { createHttpError } from '../../middleware/errorHandler.js';
import {
  batchJobExplanationsSchema,
  extractedJdSchema,
  extractedResumeProfileSchema,
  interviewEvaluationSchema,
  interviewQuestionSchema,
  interviewSummarySchema,
  jdImprovementSchema,
  learningRecommendationsSchema,
  roadmapSchema,
} from './validation.js';

const EXTRACTION_MODEL = 'gemini-3.5-flash-lite';
const EMBEDDING_MODEL = 'gemini-embedding-001';
const RETRY_DELAYS_MS = [2000, 4000, 8000];
const RETRYABLE_STATUS_CODES = new Set([429, 500, 503]);
const NON_RETRYABLE_STATUS_CODES = new Set([400, 401, 403, 404]);

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function getClient(overrideClient) {
  if (overrideClient) return overrideClient;
  if (!env.geminiApiKey) {
    throw createHttpError(
      502,
      'AI service is not configured. Please contact the administrator.'
    );
  }
  return new GoogleGenAI({ apiKey: env.geminiApiKey });
}

function stripJsonFences(raw) {
  return String(raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export function extractStatusCode(err) {
  const direct = Number(err?.status ?? err?.statusCode ?? err?.response?.status);
  if (Number.isInteger(direct) && direct >= 100) return direct;

  const msg = String(err?.message || '');
  if (/api_key_invalid|api key not valid|invalid api key|unauthenticated|permission_denied/i.test(msg)) {
    return 401;
  }
  if (/invalid_argument|bad request/i.test(msg)) {
    return 400;
  }
  if (/\b503\b|unavailable|high demand|overloaded/i.test(msg)) {
    return 503;
  }
  if (/\b429\b|resource_exhausted|rate limit|quota/i.test(msg)) {
    return 429;
  }
  if (/\b500\b|internal error/i.test(msg)) {
    return 500;
  }
  if (/\b400\b/.test(msg)) return 400;
  if (/\b401\b/.test(msg)) return 401;
  if (/\b403\b/.test(msg)) return 403;
  return null;
}

export function isRetryableAiError(err) {
  const status = extractStatusCode(err);
  if (status && NON_RETRYABLE_STATUS_CODES.has(status)) return false;
  if (status && RETRYABLE_STATUS_CODES.has(status)) return true;
  return false;
}

function toFriendlyAiError(err, context) {
  const status = extractStatusCode(err);
  console.error(`[AI Service Error] ${context}:`, err?.message || err);

  if (status === 401 || status === 403) {
    return createHttpError(
      502,
      'AI service authentication failed. Please check the server configuration.'
    );
  }
  if (status === 400) {
    return createHttpError(502, 'AI request could not be processed. Please try again.');
  }
  if (status && RETRYABLE_STATUS_CODES.has(status)) {
    return createHttpError(
      502,
      'AI service is temporarily busy. Please try again in a moment.'
    );
  }
  return createHttpError(502, 'AI service is currently unavailable. Please try again.');
}

/**
 * Retries transient Gemini errors (429, 500, 503) up to 3 times with 2s, 4s, 8s delays.
 * Never retries 400/401/403/invalid-key errors.
 */
export async function callGeminiWithRetry(fn, { context = 'Gemini call', sleep = defaultSleep } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const canRetry = attempt < RETRY_DELAYS_MS.length && isRetryableAiError(err);
      if (!canRetry) {
        throw toFriendlyAiError(err, context);
      }
      const delayMs = RETRY_DELAYS_MS[attempt];
      console.warn(
        `[AI Retry] ${context} failed (attempt ${attempt + 1}/${RETRY_DELAYS_MS.length + 1}), retrying in ${delayMs}ms...`
      );
      await sleep(delayMs);
    }
  }
  throw toFriendlyAiError(lastErr, context);
}

async function callGeminiJson({
  client,
  prompt,
  schema,
  temperature = 0.2,
  context,
  sleep,
}) {
  const response = await callGeminiWithRetry(
    () =>
      client.models.generateContent({
        model: EXTRACTION_MODEL,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature,
        },
      }),
    { context, sleep }
  );

  const responseText = response?.text;
  if (!responseText) {
    console.error(`[AI Service Error] ${context}: empty response`);
    throw createHttpError(502, 'AI service returned an empty response. Please try again.');
  }

  let parsed;
  try {
    parsed = JSON.parse(stripJsonFences(responseText));
  } catch {
    console.error(`[AI Service Error] ${context}: invalid JSON`, responseText.slice(0, 300));
    throw createHttpError(502, 'AI service returned an unexpected format. Please try again.');
  }

  const validated = schema.safeParse(parsed);
  if (!validated.success) {
    console.error(`[AI Service Error] ${context}: schema mismatch`, validated.error.issues);
    throw createHttpError(502, 'AI service returned incomplete data. Please try again.');
  }

  return validated.data;
}

export async function extractResumeProfile(rawText, options = {}) {
  const client = getClient(options.client);

  const prompt = `You are a strict resume parser. Extract ONLY information explicitly stated in the resume text below.
Do NOT invent, guess, or extrapolate any skills, dates, companies, degrees, or achievements that are not present in the text.
If a section is absent, return an empty array [].

Return valid JSON matching this exact structure:
{
  "education": [{ "degree": "", "institution": "", "year": "", "score": "" }],
  "skills": ["all skills mentioned"],
  "technicalSkills": ["programming languages, frameworks, databases, tools"],
  "softSkills": ["communication, leadership, teamwork, etc."],
  "projects": [{ "title": "", "description": "", "technologies": [] }],
  "internships": [{ "role": "", "company": "", "duration": "", "description": "" }],
  "certifications": [{ "name": "", "issuer": "", "year": "" }],
  "experience": [{ "role": "", "company": "", "duration": "", "description": "" }],
  "achievements": ["awards, honors, hackathons, publications, etc."]
}

Resume text:
"""
${rawText.slice(0, 30000)}
"""`;

  return callGeminiJson({
    client,
    prompt,
    schema: extractedResumeProfileSchema,
    temperature: 0.1,
    context: 'extractResumeProfile',
    sleep: options.sleep,
  });
}

export async function generateEmbedding(text, options = {}) {
  const client = getClient(options.client);
  const input = String(text || '').trim().slice(0, 20000);
  if (!input) {
    throw createHttpError(400, 'Cannot generate embedding for empty text.');
  }

  const response = await callGeminiWithRetry(
    () =>
      client.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: input,
      }),
    { context: 'generateEmbedding', sleep: options.sleep }
  );

  const values = response?.embeddings?.[0]?.values || response?.embedding?.values;
  if (!Array.isArray(values) || values.length === 0) {
    console.error('[AI Service Error] generateEmbedding: empty embedding vector');
    throw createHttpError(502, 'AI embedding generation failed. Please try again.');
  }
  return values;
}

export async function extractJdRequirements(jdText, options = {}) {
  const client = getClient(options.client);

  const prompt = `You are a strict job description parser. Extract ONLY requirements explicitly stated in the job description below.
Do NOT invent requirements that are not mentioned.
- requiredSkills: core functional/technical competencies or skills required (e.g., "Data Structures", "REST API", "Problem Solving", "JavaScript").
- requiredTechnologies: specific tools, frameworks, databases, cloud platforms, or languages (e.g., "React", "Node.js", "MySQL", "Docker").
- requiredExperienceMonths: total minimum experience required in months as a number (e.g., 2 years = 24), or null if no experience is required or mentioned.
- educationRequirement: { "required": true/false, "level": "bachelor"|"master"|"diploma"|null, "fields": ["Computer Science", ...] }. Set required=false if education is not mentioned.
- keywords: up to 12 important domain/role keywords from the JD.

Return valid JSON only.

Job Description:
"""
${String(jdText || '').slice(0, 20000)}
"""`;

  return callGeminiJson({
    client,
    prompt,
    schema: extractedJdSchema,
    temperature: 0.1,
    context: 'extractJdRequirements',
    sleep: options.sleep,
  });
}

export async function generateJdImprovements(
  { jdText, profile, missingSkills, keywordGaps, finalMatchPercent },
  options = {}
) {
  const client = getClient(options.client);

  const prompt = `You are a technical career coach. Based on the candidate's resume profile, the job description, and the computed gaps, provide:
1. "aiExplanation": 2-3 sentences summarizing why the candidate scored ${finalMatchPercent}% and their strongest/weakest areas.
2. "improvements": 3-5 concrete, actionable bullet strings telling the candidate how to close the missing skills and keyword gaps.

Do NOT invent credentials the candidate does not have. Return valid JSON matching:
{ "aiExplanation": "...", "improvements": ["...", "..."] }

Missing skills: ${JSON.stringify(missingSkills)}
Keyword gaps: ${JSON.stringify(keywordGaps)}
Candidate skills: ${JSON.stringify(profile?.skills || [])}
Candidate technicalSkills: ${JSON.stringify(profile?.technicalSkills || [])}
JD excerpt:
"""
${String(jdText || '').slice(0, 6000)}
"""`;

  return callGeminiJson({
    client,
    prompt,
    schema: jdImprovementSchema,
    temperature: 0.2,
    context: 'generateJdImprovements',
    sleep: options.sleep,
  });
}

export async function generateJobMatchExplanations({ profile, jobs }, options = {}) {
  if (!Array.isArray(jobs) || jobs.length === 0) return {};
  const client = getClient(options.client);

  const jobSummaries = jobs.map((j) => ({
    id: j.id,
    title: j.title,
    company: j.company,
    matchPercent: j.matchPercent,
    matchingSkills: j.matchingSkills,
    missingSkills: j.missingSkills,
  }));

  const prompt = `You are a technical career advisor. For each job below, write a concise 1-2 sentence "why this job" explanation grounded ONLY in the candidate's matched skills, missing skills, and match percentage.
Return valid JSON matching:
{ "explanations": [{ "id": 1, "explanation": "..." }] }

Candidate skills: ${JSON.stringify(profile?.skills || [])}
Candidate technicalSkills: ${JSON.stringify(profile?.technicalSkills || [])}
Jobs: ${JSON.stringify(jobSummaries)}`;

  const data = await callGeminiJson({
    client,
    prompt,
    schema: batchJobExplanationsSchema,
    temperature: 0.2,
    context: 'generateJobMatchExplanations',
    sleep: options.sleep,
  });

  const map = {};
  for (const item of data.explanations) {
    map[item.id] = item.explanation;
  }
  return map;
}

export async function generateGovJobExplanations(
  { profile, eligibilityInfo, govJobs },
  options = {}
) {
  if (!Array.isArray(govJobs) || govJobs.length === 0) return {};
  const client = getClient(options.client);

  const summaries = govJobs.map((g) => ({
    id: g.id,
    organization: g.organization,
    title: g.title,
    eligibilityStatus: g.eligibilityStatus,
    eligibilityReasons: g.eligibilityReasons,
    matchPercent: g.matchPercent,
    matchingSkills: g.matchingSkills,
    missingSkills: g.missingSkills,
  }));

  const prompt = `You are a government career advisor. For each government job below, write a concise 1-2 sentence explanation summarizing the candidate's eligibility status and skill fit. Do NOT invent vacancies, dates, or links.
Return valid JSON matching:
{ "explanations": [{ "id": 1, "explanation": "..." }] }

Candidate eligibility info: ${JSON.stringify(eligibilityInfo || {})}
Candidate skills: ${JSON.stringify(profile?.skills || [])}
Government jobs: ${JSON.stringify(summaries)}`;

  const data = await callGeminiJson({
    client,
    prompt,
    schema: batchJobExplanationsSchema,
    temperature: 0.2,
    context: 'generateGovJobExplanations',
    sleep: options.sleep,
  });

  const map = {};
  for (const item of data.explanations) {
    map[item.id] = item.explanation;
  }
  return map;
}

export async function generateInterviewQuestion(
  { module, targetRole, difficulty, adaptiveAction, profile, previousQuestions = [], lastQa = null },
  options = {}
) {
  const client = getClient(options.client);

  const moduleInstructions = {
    HR: 'Ask a realistic HR / motivation / career goals / workplace scenario question (not behavioral STAR-only; focus on role fit, culture, strengths, and career alignment).',
    TECHNICAL: `Ask a ${difficulty}-difficulty technical question tailored to "${targetRole}" and the candidate's technical skills.`,
    PROJECT: 'Ask a specific, probing question about one of the candidate projects or internships listed in their resume (architecture, trade-offs, challenges, or impact).',
    CODING:
      'Ask ONE pure Data Structures & Algorithms (DSA) coding problem (NOT a product, API, SQL, or application-building task). Choose from: arrays, strings, hashing, linked lists, stacks and queues, searching and sorting, recursion, trees, graphs, or basic dynamic programming. Start at easy-to-medium difficulty, solvable within 20 minutes. Include clear problem statement, inputFormat, outputFormat, constraints, and exactly 2 examples (with Input and Output). Do NOT include the solution.',
    COMMUNICATION: 'Ask an open-ended workplace communication prompt (e.g., explaining a complex technical concept to a non-technical stakeholder, handling disagreement, or summarizing a project clearly) meant to be answered verbally.',
  };

  const adaptiveNote = lastQa
    ? `Adaptive directive: previous answer scored ${lastQa.score}/100 -> generate a "${adaptiveAction}" question (${difficulty} difficulty). Previous Q: "${lastQa.questionText}".`
    : module === 'CODING'
    ? 'Difficulty: easy-to-medium.'
    : `Difficulty: ${difficulty}.`;

  const prompt = `You are an expert interviewer for the target role "${targetRole}".
Module: ${module}. ${moduleInstructions[module] || ''}
${adaptiveNote}
Avoid repeating previous questions: ${JSON.stringify(previousQuestions)}.
Candidate resume context:
- Skills: ${JSON.stringify(profile?.technicalSkills || profile?.skills || [])}
- Projects: ${JSON.stringify((profile?.projects || []).slice(0, 3))}
- Experience/Internships: ${JSON.stringify([...(profile?.experience || []), ...(profile?.internships || [])].slice(0, 3))}

Return valid JSON matching:
{
  "questionText": "...",
  "topic": "...",
  "inputFormat": "...",
  "outputFormat": "...",
  "constraints": ["..."],
  "examples": ["Input: ... Output: ...", "Input: ... Output: ..."]
}`;

  return callGeminiJson({
    client,
    prompt,
    schema: interviewQuestionSchema,
    temperature: 0.4,
    context: 'generateInterviewQuestion',
    sleep: options.sleep,
  });
}

export async function evaluateInterviewAnswer(
  { module, targetRole, questionText, answerText, language = null },
  options = {}
) {
  const client = getClient(options.client);

  let extraSchemaHint = '';
  let extraCriteria = '';
  if (module === 'CODING') {
    extraCriteria = `Evaluate the ${language || 'code'} submission on: logic, correctness, timeComplexity, spaceComplexity, edgeCases, and codeQuality. Do NOT execute code.`;
    extraSchemaHint = `,
  "codingDetails": {
    "logic": "...",
    "correctness": "...",
    "timeComplexity": "...",
    "spaceComplexity": "...",
    "edgeCases": "...",
    "codeQuality": "..."
  }`;
  } else if (module === 'COMMUNICATION') {
    extraCriteria = 'Evaluate the spoken/written transcript on clarity, structure, fluency, and relevance.';
    extraSchemaHint = `,
  "communicationDetails": {
    "clarity": "...",
    "structure": "...",
    "fluency": "...",
    "relevance": "..."
  }`;
  }

  const prompt = `You are a strict interviewer evaluating a candidate for "${targetRole}" in the ${module} module.
${extraCriteria}
Score strictly from 0 to 100 (integer or 1 decimal). Empty, off-topic, or non-answers must score below 20.

Question:
"""
${questionText}
"""

Candidate Answer${language ? ` (${language})` : ''}:
"""
${String(answerText || '').slice(0, 15000)}
"""

Return valid JSON matching:
{
  "score": 0,
  "feedback": "...",
  "strengths": ["..."],
  "improvements": ["..."]${extraSchemaHint}
}`;

  const validated = await callGeminiJson({
    client,
    prompt,
    schema: interviewEvaluationSchema,
    temperature: 0.2,
    context: 'evaluateInterviewAnswer',
    sleep: options.sleep,
  });

  return {
    ...validated,
    score: Math.round(validated.score * 10) / 10,
  };
}

export async function generateInterviewSummary(
  { targetRole, moduleScores, readinessScore },
  options = {}
) {
  const client = getClient(options.client);

  const prompt = `Summarize this candidate's 5-module interview performance for "${targetRole}".
Overall Readiness Score (computed by backend): ${readinessScore}/100.
Module Scores: ${JSON.stringify(moduleScores)}.
Write 3-4 concise, constructive sentences highlighting strongest modules, weakest areas, and next preparation steps.
Return valid JSON: { "overallFeedback": "..." }`;

  return callGeminiJson({
    client,
    prompt,
    schema: interviewSummarySchema,
    temperature: 0.3,
    context: 'generateInterviewSummary',
    sleep: options.sleep,
  });
}

export async function generateLearningRecommendations(
  { profile, jdGaps = [], jobGaps = [], interviewWeaknesses = [] },
  options = {}
) {
  const client = getClient(options.client);

  const prompt = `You are a technical career mentor. Generate 4-6 personalized learning recommendations based ONLY on the candidate's active resume, JD/job skill gaps, and interview weaknesses below.
IMPORTANT: Do NOT include or invent any URLs, website links, or external course links. Recommend concrete topics, concepts, and hands-on practice tasks only.

Candidate skills: ${JSON.stringify(profile?.skills || [])}
Technical skills: ${JSON.stringify(profile?.technicalSkills || [])}
JD skill & keyword gaps: ${JSON.stringify(jdGaps)}
Dataset job skill gaps: ${JSON.stringify(jobGaps)}
Interview weaknesses & low-scoring areas: ${JSON.stringify(interviewWeaknesses)}

Return valid JSON matching:
{
  "recommendations": [
    {
      "category": "Technical Skill | DSA & Coding | Communication | Project Depth",
      "title": "...",
      "description": "...",
      "priority": "high" | "medium" | "low",
      "skills": ["..."],
      "practiceTasks": ["...", "..."]
    }
  ]
}`;

  return callGeminiJson({
    client,
    prompt,
    schema: learningRecommendationsSchema,
    temperature: 0.3,
    context: 'generateLearningRecommendations',
    sleep: options.sleep,
  });
}

export async function generateRoadmap(
  { targetRole, profile, jdGaps = [], jobGaps = [], interviewWeaknesses = [] },
  options = {}
) {
  const client = getClient(options.client);

  const prompt = `You are a technical career mentor. Create a prioritized, phased preparation roadmap for the target role "${targetRole}" based on the candidate's active resume, JD/job skill gaps, and interview weaknesses.
IMPORTANT: Do NOT include or invent any URLs, website links, or external course links.

Candidate skills: ${JSON.stringify(profile?.skills || [])}
JD skill & keyword gaps: ${JSON.stringify(jdGaps)}
Dataset job skill gaps: ${JSON.stringify(jobGaps)}
Interview weaknesses: ${JSON.stringify(interviewWeaknesses)}

Return valid JSON matching:
{
  "summary": "2-3 sentence overview of the roadmap strategy",
  "phases": [
    {
      "phase": "Phase 1: ...",
      "duration": "Week 1-2",
      "priority": "high" | "medium" | "low",
      "focusAreas": ["..."],
      "tasks": ["...", "..."],
      "milestone": "..."
    }
  ]
}`;

  return callGeminiJson({
    client,
    prompt,
    schema: roadmapSchema,
    temperature: 0.3,
    context: 'generateRoadmap',
    sleep: options.sleep,
  });
}
