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
} from './validation.js';

const EXTRACTION_MODEL = 'gemini-3.5-flash-lite';
const EMBEDDING_MODEL = 'gemini-embedding-001';

function getClient(overrideClient) {
  if (overrideClient) return overrideClient;
  if (!env.geminiApiKey) {
    throw createHttpError(
      502,
      'Gemini API key is not configured. Please set GEMINI_API_KEY and retry.'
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

/**
 * Extracts structured resume profile fields from raw resume text using Gemini.
 * Never invents missing data and never returns fallback data on failure.
 */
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

  let responseText;
  try {
    const response = await client.models.generateContent({
      model: EXTRACTION_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    });
    responseText = response?.text;
  } catch (err) {
    throw createHttpError(
      502,
      `AI resume extraction failed: ${err?.message || 'Gemini service unavailable'}. Please retry.`
    );
  }

  if (!responseText) {
    throw createHttpError(502, 'AI resume extraction returned an empty response. Please retry.');
  }

  let parsedJson;
  try {
    parsedJson = JSON.parse(stripJsonFences(responseText));
  } catch {
    throw createHttpError(502, 'AI resume extraction returned invalid JSON. Please retry.');
  }

  const validated = extractedResumeProfileSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw createHttpError(
      502,
      'AI resume extraction failed schema validation. Please retry.',
      validated.error.issues
    );
  }

  return validated.data;
}

/**
 * Generates a vector embedding for text using gemini-embedding-001.
 * Throws an error on failure rather than returning fake vectors.
 */
export async function generateEmbedding(text, options = {}) {
  const client = getClient(options.client);
  const input = String(text || '').trim().slice(0, 20000);
  if (!input) {
    throw createHttpError(400, 'Cannot generate embedding for empty text.');
  }

  try {
    const response = await client.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: input,
    });

    const values = response?.embeddings?.[0]?.values || response?.embedding?.values;
    if (!Array.isArray(values) || values.length === 0) {
      throw new Error('Empty embedding vector returned');
    }
    return values;
  } catch (err) {
    throw createHttpError(
      502,
      `AI embedding generation failed: ${err?.message || 'Gemini embedding unavailable'}. Please retry.`
    );
  }
}

/**
 * Extracts structured requirements from a Job Description using Gemini.
 * Never invents requirements not stated in the JD and never returns fallback data.
 */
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

  let responseText;
  try {
    const response = await client.models.generateContent({
      model: EXTRACTION_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    });
    responseText = response?.text;
  } catch (err) {
    throw createHttpError(
      502,
      `AI JD extraction failed: ${err?.message || 'Gemini service unavailable'}. Please retry.`
    );
  }

  if (!responseText) {
    throw createHttpError(502, 'AI JD extraction returned an empty response. Please retry.');
  }

  let parsedJson;
  try {
    parsedJson = JSON.parse(stripJsonFences(responseText));
  } catch {
    throw createHttpError(502, 'AI JD extraction returned invalid JSON. Please retry.');
  }

  const validated = extractedJdSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw createHttpError(
      502,
      'AI JD extraction failed schema validation. Please retry.',
      validated.error.issues
    );
  }

  return validated.data;
}

/**
 * Generates targeted improvement suggestions and a concise match explanation.
 */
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

  let responseText;
  try {
    const response = await client.models.generateContent({
      model: EXTRACTION_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });
    responseText = response?.text;
  } catch (err) {
    throw createHttpError(
      502,
      `AI improvement generation failed: ${err?.message || 'Gemini service unavailable'}. Please retry.`
    );
  }

  if (!responseText) {
    throw createHttpError(502, 'AI improvement generation returned an empty response. Please retry.');
  }

  let parsedJson;
  try {
    parsedJson = JSON.parse(stripJsonFences(responseText));
  } catch {
    throw createHttpError(502, 'AI improvement generation returned invalid JSON. Please retry.');
  }

  const validated = jdImprovementSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw createHttpError(
      502,
      'AI improvement generation failed schema validation. Please retry.',
      validated.error.issues
    );
  }

  return validated.data;
}

/**
 * Generates short "why this job" explanations for ranked dataset jobs.
 * Throws 502 if Gemini fails; never returns made-up explanations.
 */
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

  let responseText;
  try {
    const response = await client.models.generateContent({
      model: EXTRACTION_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });
    responseText = response?.text;
  } catch (err) {
    throw createHttpError(
      502,
      `AI job explanation failed: ${err?.message || 'Gemini service unavailable'}. Please retry.`
    );
  }

  if (!responseText) {
    throw createHttpError(502, 'AI job explanation returned an empty response. Please retry.');
  }

  let parsedJson;
  try {
    parsedJson = JSON.parse(stripJsonFences(responseText));
  } catch {
    throw createHttpError(502, 'AI job explanation returned invalid JSON. Please retry.');
  }

  const validated = batchJobExplanationsSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw createHttpError(
      502,
      'AI job explanation failed schema validation. Please retry.',
      validated.error.issues
    );
  }

  const map = {};
  for (const item of validated.data.explanations) {
    map[item.id] = item.explanation;
  }
  return map;
}

/**
 * Generates short explanations for ranked government jobs based on eligibility and skill match.
 * Throws 502 if Gemini fails; never returns made-up explanations.
 */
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

  let responseText;
  try {
    const response = await client.models.generateContent({
      model: EXTRACTION_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });
    responseText = response?.text;
  } catch (err) {
    throw createHttpError(
      502,
      `AI government job explanation failed: ${err?.message || 'Gemini service unavailable'}. Please retry.`
    );
  }

  if (!responseText) {
    throw createHttpError(
      502,
      'AI government job explanation returned an empty response. Please retry.'
    );
  }

  let parsedJson;
  try {
    parsedJson = JSON.parse(stripJsonFences(responseText));
  } catch {
    throw createHttpError(
      502,
      'AI government job explanation returned invalid JSON. Please retry.'
    );
  }

  const validated = batchJobExplanationsSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw createHttpError(
      502,
      'AI government job explanation failed schema validation. Please retry.',
      validated.error.issues
    );
  }

  const map = {};
  for (const item of validated.data.explanations) {
    map[item.id] = item.explanation;
  }
  return map;
}

/**
 * Generates an interview question for the given module, targetRole, difficulty, and resume.
 */
export async function generateInterviewQuestion(
  { module, targetRole, difficulty, adaptiveAction, profile, previousQuestions = [], lastQa = null },
  options = {}
) {
  const client = getClient(options.client);

  const moduleInstructions = {
    HR: 'Ask a realistic HR / motivation / career goals / workplace scenario question (not behavioral STAR-only; focus on role fit, culture, strengths, and career alignment).',
    TECHNICAL: `Ask a ${difficulty}-difficulty technical question tailored to "${targetRole}" and the candidate's technical skills.`,
    PROJECT: 'Ask a specific, probing question about one of the candidate projects or internships listed in their resume (architecture, trade-offs, challenges, or impact).',
    CODING: 'Provide one clear algorithmic or data-structure coding problem suitable for the target role, with clear problem statement, constraints, and 1-2 examples. Do NOT include the solution.',
    COMMUNICATION: 'Ask an open-ended workplace communication prompt (e.g., explaining a complex technical concept to a non-technical stakeholder, handling disagreement, or summarizing a project clearly) meant to be answered verbally.',
  };

  const adaptiveNote = lastQa
    ? `Adaptive directive: previous answer scored ${lastQa.score}/100 -> generate a "${adaptiveAction}" question (${difficulty} difficulty). Previous Q: "${lastQa.questionText}".`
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
  "constraints": ["..."],
  "examples": ["..."]
}`;

  let responseText;
  try {
    const response = await client.models.generateContent({
      model: EXTRACTION_MODEL,
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.4 },
    });
    responseText = response?.text;
  } catch (err) {
    throw createHttpError(
      502,
      `AI question generation failed: ${err?.message || 'Gemini service unavailable'}. Please retry.`
    );
  }

  if (!responseText) {
    throw createHttpError(502, 'AI question generation returned an empty response. Please retry.');
  }

  let parsed;
  try {
    parsed = JSON.parse(stripJsonFences(responseText));
  } catch {
    throw createHttpError(502, 'AI question generation returned invalid JSON. Please retry.');
  }

  const validated = interviewQuestionSchema.safeParse(parsed);
  if (!validated.success) {
    throw createHttpError(
      502,
      'AI question generation failed schema validation. Please retry.',
      validated.error.issues
    );
  }

  return validated.data;
}

/**
 * Evaluates a candidate's answer for HR, TECHNICAL, PROJECT, CODING, or COMMUNICATION.
 * Never returns a fake score on failure.
 */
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

  let responseText;
  try {
    const response = await client.models.generateContent({
      model: EXTRACTION_MODEL,
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.2 },
    });
    responseText = response?.text;
  } catch (err) {
    throw createHttpError(
      502,
      `AI answer evaluation failed: ${err?.message || 'Gemini service unavailable'}. Your answer was kept—please retry.`
    );
  }

  if (!responseText) {
    throw createHttpError(
      502,
      'AI answer evaluation returned an empty response. Your answer was kept—please retry.'
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(stripJsonFences(responseText));
  } catch {
    throw createHttpError(
      502,
      'AI answer evaluation returned invalid JSON. Your answer was kept—please retry.'
    );
  }

  const validated = interviewEvaluationSchema.safeParse(parsed);
  if (!validated.success) {
    throw createHttpError(
      502,
      'AI answer evaluation failed schema validation. Your answer was kept—please retry.',
      validated.error.issues
    );
  }

  return {
    ...validated.data,
    score: Math.round(validated.data.score * 10) / 10,
  };
}

/**
 * Generates an overall interview summary from the 5 module scores and readiness score.
 */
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

  let responseText;
  try {
    const response = await client.models.generateContent({
      model: EXTRACTION_MODEL,
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.3 },
    });
    responseText = response?.text;
  } catch (err) {
    throw createHttpError(
      502,
      `AI interview summary failed: ${err?.message || 'Gemini service unavailable'}. Please retry.`
    );
  }

  if (!responseText) {
    throw createHttpError(502, 'AI interview summary returned an empty response. Please retry.');
  }

  let parsed;
  try {
    parsed = JSON.parse(stripJsonFences(responseText));
  } catch {
    throw createHttpError(502, 'AI interview summary returned invalid JSON. Please retry.');
  }

  const validated = interviewSummarySchema.safeParse(parsed);
  if (!validated.success) {
    throw createHttpError(
      502,
      'AI interview summary failed schema validation. Please retry.',
      validated.error.issues
    );
  }

  return validated.data;
}
