import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';

const app = createApp();

async function start() {
  if (!env.jwtSecret) {
    console.warn('[Startup Warning] JWT_SECRET is not set in .env');
  }

  try {
    await prisma.$connect();
    console.log('[DB] Connected to MySQL via Prisma');
  } catch (err) {
    console.error('[DB] Failed to connect to MySQL:', err.message);
  }

  app.listen(env.port, () => {
    console.log(`[Server] Career Pulse API listening on http://localhost:${env.port}`);
  });
}

start();
