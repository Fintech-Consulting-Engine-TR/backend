import { z } from 'zod';
import { pageQuery, userId } from '../shared.js';

export const companyStatuses = ['lead', 'client', 'partner', 'paused', 'lost'];
const optionalText = max => z.string().trim().max(max).nullable().optional();

export const createCompany = z.strictObject({
  name: z.string().trim().min(1).max(255),
  industry: z.string().trim().max(255).nullable().optional(),
  website: z.url().nullable().optional(),
  status: z.enum(companyStatuses).optional(),
  legalName: optionalText(255),
  registrationCode: optionalText(20),
  size: optionalText(50),
  address: optionalText(255),
  phone: optionalText(50),
  email: z.string().trim().toLowerCase().max(254).email().nullable().optional(),
  source: optionalText(100),
  note: optionalText(5000),
  custom: z.record(z.string(), z.json()).optional(),
  responsibleUserId: userId,
});
export const updateCompany = createCompany.partial().refine(data => Object.keys(data).length > 0, 'At least one field is required');
// Accepts ?status=lead,client as well as ?status=lead&status=client.
const statusFilter = z.union([z.string(), z.array(z.string())])
  .transform(value => [value].flat().flatMap(item => item.split(',')).map(item => item.trim()).filter(Boolean))
  .pipe(z.array(z.enum(companyStatuses)));

// TODO: filtering and sorting by custom column values (see docs/custom-columns.md).
export const companyQuery = z.strictObject({
  ...pageQuery,
  search: z.string().trim().max(255).optional(),
  sort_by: z.enum(['name', 'created_at', 'responsible']).default('created_at'),
  order: z.enum(['asc', 'desc']).default('asc'),
  status: statusFilter.optional(),
  responsible_id: z.union([z.uuid(), z.literal('none')], { error: 'Expected a user id or "none"' }).optional(),
  created_from: z.iso.date().optional(),
  created_to: z.iso.date().optional(),
}).refine(query => !query.created_from || !query.created_to || query.created_from <= query.created_to,
  { path: ['created_to'], message: 'created_to must not be earlier than created_from' });
