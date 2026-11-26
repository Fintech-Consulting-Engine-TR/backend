import { z } from 'zod';
import { pageQuery } from '../shared.js';

export const taskStatuses = ['todo', 'in_progress', 'done'];
const status = z.enum(taskStatuses);

const fields = {
  title: z.string().trim().min(1).max(255),
  description: z.string().trim().max(10000).nullable().optional(),
  // A deadline is a calendar day.
  dueDate: z.iso.date().transform(value => new Date(value)).nullable().optional(),
  responsibleUserId: z.uuid().optional(),
};

export const createTask = z.strictObject({ ...fields, companyId: z.uuid() });
// No status here: it changes only through PATCH /tasks/:id/status. The company never changes.
export const updateTask = z.strictObject(fields).partial()
  .refine(data => Object.keys(data).length > 0, 'At least one field is required');
export const changeStatus = z.strictObject({ status });
export const taskQuery = z.strictObject({ ...pageQuery, status: status.optional() });
