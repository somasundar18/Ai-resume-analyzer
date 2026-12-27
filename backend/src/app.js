import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import authRoutes from './modules/auth/routes.js';
import resumeRoutes from './modules/resume/routes.js';
import aiRoutes from './modules/ai/routes.js';
import jobRoutes from './modules/job/routes.js';
import interviewRoutes from './modules/interview/routes.js';
import roadmapRoutes from './modules/roadmap/routes.js';
import { errorHandler } from './middleware/errorHandler.js';

export function buildCorsOptions(frontendUrl = env.frontendUrl) {
  const allowedOrigins = String(frontendUrl || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return {
    origin(origin, callback) {
      // Allow non-browser requests (no Origin header) such as health checks
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      const err = new Error('Not allowed by CORS');
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
  };
}

export function createApp(options = {}) {
  const app = express();

  app.set('trust proxy', 1);
  app.use(cors(buildCorsOptions(options.frontendUrl)));
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'career-pulse-backend' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/resume', resumeRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/jobs', jobRoutes);
  app.use('/api/interview', interviewRoutes);
  app.use('/api/roadmap', roadmapRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  app.use(errorHandler);
  return app;
}
