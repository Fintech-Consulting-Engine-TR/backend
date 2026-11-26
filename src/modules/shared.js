import { z } from 'zod';
import { AppError } from '../http/errors.js';

export const idParams = z.strictObject({ id: z.uuid() });
export const userId = z.uuid().nullable().optional();
export const pagination = {
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).max(2147483647).default(0),
};
export const listQuery = z.strictObject(pagination);
export const pageQuery = {
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

// One page plus the total number of matching rows, read from the same snapshot.
export async function findPage(db, model, { where, orderBy, include, page, limit }) {
  const [items, total] = await db.$transaction([
    db[model].findMany({ where, orderBy, include, take: limit, skip: (page - 1) * limit }),
    db[model].count({ where }),
  ], { isolationLevel: 'RepeatableRead' });
  return { items, total };
}
export const ownership = {
  createdBy: { select: { id: true, name: true, email: true } },
  responsibleUser: { select: { id: true, name: true, email: true } },
};

// Shared by records now; future comments/tasks can reuse this policy.
// createdById is never accepted from request bodies. Auth must supply it later.
export async function requireResponsibleUser(db, id) {
  if (id && !await db.user.findUnique({ where: { id }, select: { id: true } })) {
    throw new AppError(422, 'INVALID_RESPONSIBLE_USER', 'Responsible user does not exist');
  }
}

export async function requireCompany(db, id) {
  const company = await db.company.findUnique({ where: { id }, select: { id: true } });
  if (!company) throw new AppError(404, 'COMPANY_NOT_FOUND', 'Company not found');
}
