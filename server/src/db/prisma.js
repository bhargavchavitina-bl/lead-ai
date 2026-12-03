import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const globalForPrisma = globalThis;

const READ_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);

function createPrismaClient() {
  const base = new PrismaClient({
    log: env.isDevelopment ? ['warn', 'error'] : ['error'],
  });

  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, args, query }) {
          const isRead = READ_OPERATIONS.has(operation);
          const maxAttempts = isRead ? 3 : 2;
          let lastErr;

          for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
              return await query(args);
            } catch (err) {
              lastErr = err;
              const msg = String(err?.message || '');
              const retryable =
                err?.code === 'P1001' ||
                (isRead &&
                  (err?.code === 'P1017' ||
                    err?.code === 'P2024' ||
                    msg.includes('Socket timeout') ||
                    msg.includes('Server has closed the connection') ||
                    msg.includes('ConnectionReset') ||
                    msg.includes("Can't reach database server")));
              if (!retryable || attempt === maxAttempts) throw err;
              await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
            }
          }
          throw lastErr;
        },
      },
    },
  });
}

export const prisma = globalForPrisma.__leadZapPrisma || createPrismaClient();

if (!env.isProduction) {
  globalForPrisma.__leadZapPrisma = prisma;
}

export async function verifyDatabaseConnection() {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      logger.info('Database connection verified (Supabase PostgreSQL via Prisma)');
      return;
    } catch (err) {
      lastError = err;
      if (attempt < 3) {
        logger.warn(`Database connection attempt ${attempt} failed; retrying...`);
        await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
      }
    }
  }
  throw lastError;
}
