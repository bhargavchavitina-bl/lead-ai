import { prisma } from '../db/prisma.js';

export async function recordActivity({
  userId,
  action,
  description,
  entityType = null,
  entityId = null,
  status = 'INFO',
  agentName = 'API Operator',
  metadata = undefined,
}) {
  return prisma.activityLog.create({
    data: {
      userId,
      action,
      description,
      entityType,
      entityId,
      status,
      agentName,
      metadata,
    },
  });
}

export async function listActivityLogs(userId, query = {}) {
  const { search = '', action = 'all', status = 'all', page = 1, limit = 50 } = query;
  const take = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const currentPage = Math.max(Number(page) || 1, 1);

  const where = {
    userId,
    ...(action !== 'all' ? { action } : {}),
    ...(status !== 'all' ? { status } : {}),
    ...(search.trim()
      ? {
          OR: [
            { action: { contains: search.trim(), mode: 'insensitive' } },
            { description: { contains: search.trim(), mode: 'insensitive' } },
            { agentName: { contains: search.trim(), mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (currentPage - 1) * take,
      take,
    }),
    prisma.activityLog.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: currentPage,
      limit: take,
      total,
      totalPages: Math.max(1, Math.ceil(total / take)),
    },
  };
}
