import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/AppError.js';
import { extractNormalizedDomain } from '../utils/domain.js';
import { assertOwnedRecord } from '../utils/ownership.js';
import { recordActivity } from './activity.service.js';

export async function listCompanies(userId, query = {}) {
  const { search = '', industry = 'all', researchStatus = 'all', page = 1, limit = 50 } = query;
  const take = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const currentPage = Math.max(Number(page) || 1, 1);

  const where = {
    userId,
    ...(industry !== 'all' ? { industry } : {}),
    ...(researchStatus !== 'all' ? { researchStatus } : {}),
    ...(search.trim()
      ? {
          OR: [
            { name: { contains: search.trim(), mode: 'insensitive' } },
            { industry: { contains: search.trim(), mode: 'insensitive' } },
            { website: { contains: search.trim(), mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.company.findMany({
      where,
      include: { _count: { select: { leads: true } } },
      orderBy: { updatedAt: 'desc' },
      skip: (currentPage - 1) * take,
      take,
    }),
    prisma.company.count({ where }),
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

export async function getCompanyById(userId, id) {
  const company = await prisma.company.findFirst({
    where: { id, userId },
    include: {
      leads: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          jobTitle: true,
          leadScore: true,
          leadStatus: true,
        },
      },
    },
  });
  if (!company) {
    await assertOwnedRecord(prisma.company, id, userId, 'Company');
  }
  return company;
}

export async function createCompany(userId, data) {
  const normalizedDomain = extractNormalizedDomain(data.website);

  const duplicate = await prisma.company.findFirst({
    where: {
      userId,
      OR: [
        { name: { equals: data.name.trim(), mode: 'insensitive' } },
        ...(normalizedDomain ? [{ normalizedDomain }] : []),
      ],
    },
    select: { id: true, name: true },
  });

  if (duplicate) {
    throw new AppError(
      `Company "${duplicate.name}" already exists in your workspace.`,
      409,
      'DUPLICATE_COMPANY'
    );
  }

  const company = await prisma.company.create({
    data: {
      ...data,
      userId,
      normalizedDomain,
      technologies: data.technologies ?? [],
      painPoints: data.painPoints ?? [],
    },
  });

  await recordActivity({
    userId,
    action: 'Company created',
    description: `Saved company profile for ${company.name}.`,
    entityType: 'Company',
    entityId: company.id,
    status: 'SUCCESS',
  });

  return company;
}

export async function updateCompany(userId, id, data) {
  await assertOwnedRecord(prisma.company, id, userId, 'Company');
  const nextDomain =
    data.website !== undefined ? extractNormalizedDomain(data.website) : undefined;
  return prisma.company.update({
    where: { id },
    data: {
      ...data,
      ...(nextDomain !== undefined ? { normalizedDomain: nextDomain } : {}),
    },
  });
}

export async function deleteCompany(userId, id) {
  const existing = await assertOwnedRecord(prisma.company, id, userId, 'Company');
  await prisma.company.delete({ where: { id } });

  await recordActivity({
    userId,
    action: 'Company deleted',
    description: `Deleted company ${existing.name}.`,
    entityType: 'Company',
    entityId: id,
    status: 'WARNING',
  });
}
