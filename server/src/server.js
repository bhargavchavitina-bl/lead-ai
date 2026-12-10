import { env } from './config/env.js';
import app from './app.js';
import { prisma, verifyDatabaseConnection } from './db/prisma.js';
import { startPhase7Scheduler, stopPhase7Scheduler } from './jobs/phase7Scheduler.js';
import { logger } from './utils/logger.js';

let server;

async function start() {
  try {
    await verifyDatabaseConnection();
    server = app.listen(env.port, () => {
      logger.info('Backend server started', {
        url: `http://localhost:${env.port}`,
        healthCheck: `http://localhost:${env.port}/api/health`,
        environment: env.nodeEnv,
        serverless: env.isVercel,
      });
      if (!env.isVercel) {
        startPhase7Scheduler();
      }
    });
  } catch (err) {
    logger.error('Failed to start backend server', { message: err.message });
    await prisma.$disconnect();
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info(`Received ${signal}. Closing HTTP server and Prisma client.`);
  stopPhase7Scheduler();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();

export default app;
