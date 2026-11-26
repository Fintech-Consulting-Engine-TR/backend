import { z } from 'zod';

export const communicationTypes = ['call', 'email', 'meeting', 'note'];

// A plain date or a date-time with an offset.
const occurredAt = z.union([z.iso.datetime({ offset: true }), z.iso.date()], { error: 'Expected an ISO 8601 date or date-time' })
  .transform(value => new Date(value));

const fields = {
  type: z.enum(communicationTypes),
  text: z.string().trim().min(1).max(10000),
  occurredAt: occurredAt.optional(),
  contactId: z.uuid().nullable().optional(),
};

export const createCommunication = z.strictObject({ ...fields, companyId: z.uuid() });
// The company of an entry never changes.
export const updateCommunication = z.strictObject(fields).partial()
  .refine(data => Object.keys(data).length > 0, 'At least one field is required');
