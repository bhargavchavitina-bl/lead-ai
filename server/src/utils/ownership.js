import { AppError } from './AppError.js';

/**
 * Fetch a record scoped to the authenticated user or fail with 404.
 */
export async function assertOwnedRecord(modelDelegate, id, userId, label = 'Record') {
  const record = await modelDelegate.findFirst({
    where: { id, userId },
  });

  if (!record) {
    throw new AppError(`${label} not found.`, 404, 'NOT_FOUND');
  }

  return record;
}
