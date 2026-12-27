import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const PLACEHOLDER_SECRETS = new Set([
  'replace-with-a-strong-random-secret',
  'your-jwt-secret',
  'secret',
  'changeme',
]);

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: (process.env.NODE_ENV || 'development') === 'production',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  uploadsDir: process.env.UPLOADS_DIR || '',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminName: process.env.ADMIN_NAME || 'Career Pulse Admin',
};

export function validateSecurityConfig(config = env) {
  const secret = String(config.jwtSecret || '').trim();
  const isWeak =
    !secret || secret.length < 32 || PLACEHOLDER_SECRETS.has(secret.toLowerCase());

  if (isWeak) {
    const message =
      'JWT_SECRET must be at least 32 characters long and not a placeholder value.';
    if (config.isProduction) {
      throw new Error(`[Security Error] ${message}`);
    }
    console.warn(`[Security Warning] ${message}`);
  }
}
