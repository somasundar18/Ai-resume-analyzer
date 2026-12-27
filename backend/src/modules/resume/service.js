import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { env } from '../../config/env.js';
import { prisma as defaultPrisma } from '../../config/prisma.js';
import { createHttpError } from '../../middleware/errorHandler.js';
import * as defaultAiService from '../ai/service.js';
import { MAX_RESUME_SIZE_BYTES } from './validation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_UPLOADS_DIR = path.resolve(__dirname, '../../../uploads/resumes');

export function resolveUploadsDir(overrideDir) {
  if (overrideDir) return path.resolve(overrideDir);
  if (env.uploadsDir) return path.resolve(env.uploadsDir);
  return DEFAULT_UPLOADS_DIR;
}

/**
 * Inspects file magic bytes and internal structure to determine the real file type.
 * Never trusts file extension or client MIME type alone.
 */
export function detectRealFileType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) {
    return null;
  }

  // PDF starts with "%PDF-"
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'pdf';
  }

  // DOCX is a ZIP archive (PK\x03\x04) containing OOXML markers
  const isZip =
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04;

  if (isZip && (buffer.includes('word/') || buffer.includes('[Content_Types].xml'))) {
    return 'docx';
  }

  return null;
}

/**
 * Extracts plain text from a validated PDF or DOCX buffer.
 */
export async function extractResumeText(buffer, fileType, deps = {}) {
  const parsePdf = deps.parsePdf || pdfParse;
  const parseDocx = deps.parseDocx || ((buf) => mammoth.extractRawText({ buffer: buf }));

  let rawText = '';
  try {
    if (fileType === 'pdf') {
      const parsed = await parsePdf(buffer);
      rawText = parsed?.text || '';
    } else if (fileType === 'docx') {
      const parsed = await parseDocx(buffer);
      rawText = parsed?.value || '';
    }
  } catch {
    throw createHttpError(
      400,
      'Unable to read the uploaded file. Please ensure it is a valid, unencrypted PDF or DOCX.'
    );
  }

  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (!normalized || normalized.length < 20) {
    throw createHttpError(
      400,
      'The uploaded resume appears empty or unreadable (e.g. scanned image). Please upload a text-based PDF or DOCX.'
    );
  }

  return rawText.trim();
}

/**
 * Processes a candidate resume upload:
 * 1. Validates size and real file type
 * 2. Extracts text with pdf-parse / mammoth
 * 3. Calls AI module for profile extraction + embedding (no fallback on failure)
 * 4. Saves file with generated UUID name and persists Resume + ResumeProfile in MySQL
 */
export async function processResumeUpload(userId, file, deps = {}) {
  if (!file || !file.buffer) {
    throw createHttpError(400, 'Please attach a PDF or DOCX resume file.');
  }

  if (file.size > MAX_RESUME_SIZE_BYTES || file.buffer.length > MAX_RESUME_SIZE_BYTES) {
    throw createHttpError(400, 'File size exceeds the 5 MB limit.');
  }

  const fileType = detectRealFileType(file.buffer);
  if (!fileType) {
    throw createHttpError(
      400,
      'Invalid file content. Only genuine PDF and DOCX files are accepted.'
    );
  }

  const rawText = await extractResumeText(file.buffer, fileType, deps);

  const aiService = deps.aiService || defaultAiService;
  const extractedProfile = await aiService.extractResumeProfile(rawText);
  const embedding = await aiService.generateEmbedding(rawText);

  const uploadsDir = resolveUploadsDir(deps.uploadsDir);
  await fs.mkdir(uploadsDir, { recursive: true });
  const generatedName = `${crypto.randomUUID()}.${fileType}`;
  const savedPath = path.join(uploadsDir, generatedName);
  await fs.writeFile(savedPath, file.buffer);

  const prisma = deps.prisma || defaultPrisma;

  try {
    const resume = await prisma.$transaction(async (tx) => {
      const previousActive = await tx.resume.findFirst({
        where: { userId, isActive: true },
        orderBy: { createdAt: 'desc' },
        include: { profile: { select: { eligibilityInfo: true } } },
      });

      await tx.resume.updateMany({
        where: { userId, isActive: true },
        data: { isActive: false },
      });

      return tx.resume.create({
        data: {
          userId,
          fileName: generatedName,
          fileType,
          filePath: path.relative(path.resolve(__dirname, '../../..'), savedPath).replace(/\\/g, '/'),
          rawText,
          isActive: true,
          profile: {
            create: {
              education: extractedProfile.education,
              skills: extractedProfile.skills,
              technicalSkills: extractedProfile.technicalSkills,
              softSkills: extractedProfile.softSkills,
              projects: extractedProfile.projects,
              internships: extractedProfile.internships,
              certifications: extractedProfile.certifications,
              experience: extractedProfile.experience,
              achievements: extractedProfile.achievements,
              eligibilityInfo: previousActive?.profile?.eligibilityInfo ?? undefined,
              embedding,
            },
          },
        },
        include: {
          profile: true,
        },
      });
    });

    return sanitizeResumeResponse(resume);
  } catch (err) {
    await fs.unlink(savedPath).catch(() => {});
    throw err;
  }
}

/**
 * Fetches the candidate's latest active resume and profile.
 */
export async function getLatestResumeProfile(userId, deps = {}) {
  const prisma = deps.prisma || defaultPrisma;

  const resume = await prisma.resume.findFirst({
    where: { userId, isActive: true },
    orderBy: { createdAt: 'desc' },
    include: { profile: true },
  });

  if (!resume) {
    return { resume: null, profile: null };
  }

  return sanitizeResumeResponse(resume);
}

function sanitizeResumeResponse(resume) {
  const profile = resume.profile
    ? {
        id: resume.profile.id,
        education: resume.profile.education || [],
        skills: resume.profile.skills || [],
        technicalSkills: resume.profile.technicalSkills || [],
        softSkills: resume.profile.softSkills || [],
        projects: resume.profile.projects || [],
        internships: resume.profile.internships || [],
        certifications: resume.profile.certifications || [],
        experience: resume.profile.experience || [],
        achievements: resume.profile.achievements || [],
        hasEmbedding: Array.isArray(resume.profile.embedding) && resume.profile.embedding.length > 0,
        updatedAt: resume.profile.updatedAt,
      }
    : null;

  return {
    resume: {
      id: resume.id,
      fileName: resume.fileName,
      fileType: resume.fileType,
      createdAt: resume.createdAt,
    },
    profile,
  };
}
