import express from 'express';
import cors from 'cors';
import authRoutes from './modules/auth/routes.js';
import resumeRoutes from './modules/resume/routes.js';
import aiRoutes from './modules/ai/routes.js';
import jobRoutes from './modules/job/routes.js';
import interviewRoutes from './modules/interview/routes.js';
import roadmapRoutes from './modules/roadmap/routes.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(cors());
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
