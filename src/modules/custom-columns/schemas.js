import { z } from 'zod';

export const columnTypes = ['text', 'number', 'date', 'status'];

const name = z.string().trim().min(1).max(100);
const position = z.number().int().min(0).max(10000);
const options = z.array(z.string().trim().min(1).max(100)).min(1).max(50)
  .refine(list => new Set(list.map(item => item.toLowerCase())).size === list.length, 'Options must be unique');

export const createColumn = z.strictObject({
  name,
  type: z.enum(columnTypes),
  options: options.optional(),
  position: position.optional(),
}).superRefine((data, context) => {
  if (data.type === 'status' && !data.options) {
    context.addIssue({ code: 'custom', path: ['options'], message: 'A status column requires options' });
  }
  if (data.type !== 'status' && data.options) {
    context.addIssue({ code: 'custom', path: ['options'], message: 'Only a status column can have options' });
  }
});

// `type` is accepted only to answer with a clear 422 when someone tries to change it.
export const updateColumn = z.strictObject({
  name, type: z.enum(columnTypes), options, position,
}).partial().refine(data => Object.keys(data).length > 0, 'At least one field is required');
