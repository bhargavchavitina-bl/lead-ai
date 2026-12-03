import bcrypt from 'bcrypt';
import { prisma } from '../db/prisma.js';
import { SAFE_USER_SELECT } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';
import { signAuthToken } from '../utils/jwt.js';
import { buildDefaultIcpData } from './research/icpDefaults.js';

const BCRYPT_ROUNDS = 12;

export async function registerUser({ name, email, password }) {
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_ALREADY_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const user = await prisma.$transaction(
    async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: SAFE_USER_SELECT,
      });

      await tx.agentConfiguration.create({
        data: {
          userId: createdUser.id,
          agentName: 'Atlas B2B Scout v1',
          status: 'PAUSED',
          goal: 'Discover and qualify mid-market B2B prospects for AI automation',
          targetIndustry: 'FinTech & SaaS, Logistics',
          targetCountry: 'United States',
          companySize: '50-500 employees',
          targetCustomerProfile:
            'VP Finance, Controller, Director of Operations running manual workflows',
          servicesOffered: 'Custom AI workflow automation and document triage systems',
          targetLeadCount: 25,
          workingHours: { start: '08:00', end: '18:00' },
        },
      });

      await tx.icpProfile.create({
        data: buildDefaultIcpData(createdUser.id),
      });

      return createdUser;
    },
    { maxWait: 10000, timeout: 15000 }
  );

  const token = signAuthToken(user);
  return { user, token };
}

export async function loginUser({ email, password }) {
  const userRecord = await prisma.user.findUnique({
    where: { email },
  });

  if (!userRecord) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const matches = await bcrypt.compare(password, userRecord.passwordHash);
  if (!matches) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const user = {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    role: userRecord.role,
    workspaceName: userRecord.workspaceName,
    timezone: userRecord.timezone,
    dateFormat: userRecord.dateFormat,
    settingsJson: userRecord.settingsJson,
    createdAt: userRecord.createdAt,
    updatedAt: userRecord.updatedAt,
  };

  const token = signAuthToken(user);
  return { user, token };
}

export async function updateUserProfile(userId, updates) {
  return prisma.user.update({
    where: { id: userId },
    data: updates,
    select: SAFE_USER_SELECT,
  });
}
