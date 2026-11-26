import { z } from 'zod';
import { AppError } from '../../http/errors.js';

// One rule per column type. See docs/custom-columns.md before adding a type.
export function valueSchema({ type, options }) {
  switch (type) {
    case 'text':
      return z.string({ error: 'expected a string' }).max(2000, 'expected at most 2000 characters');
    case 'number':
      return z.number({ error: 'expected a number' });
    case 'date':
      return z.iso.date({ error: 'expected an existing date in YYYY-MM-DD format' });
    case 'status':
      return z.enum(options, { error: `expected one of: ${options.join(', ')}` });
    default:
      throw new TypeError(`Unsupported column type: ${type}`);
  }
}

// `null` always means "clear the value". Returns one issue per invalid key.
export function checkCustomValues(definitions, values) {
  const byId = new Map(definitions.map(definition => [definition.id, definition]));
  const issues = [];
  for (const [key, value] of Object.entries(values)) {
    const definition = byId.get(key);
    if (!definition) {
      issues.push({ in: 'body', path: `custom.${key}`, message: `Unknown custom column "${key}"` });
      continue;
    }
    if (value === null) continue;
    const result = valueSchema(definition).safeParse(value);
    if (!result.success) {
      issues.push({ in: 'body', path: `custom.${key}`, message: `Custom column "${definition.name}": ${result.error.issues[0].message}` });
    }
  }
  return issues;
}

export function mergeCustomValues(current, changes) {
  return Object.fromEntries(Object.entries({ ...current, ...changes }).filter(([, value]) => value !== null));
}

const isUuid = value => z.uuid().safeParse(value).success;

// Must run inside the transaction that writes the company: the shared lock stops a column
// from being deleted or changed between validation and the write.
export async function assertCustomValues(tx, values) {
  const ids = Object.keys(values).filter(isUuid);
  let definitions = [];
  if (ids.length) {
    await tx.$queryRaw`SELECT "id" FROM "custom_column_definitions" WHERE "id" = ANY(${ids}::uuid[]) FOR SHARE`;
    definitions = await tx.customColumnDefinition.findMany({ where: { id: { in: ids }, entity: 'company' } });
  }
  const issues = checkCustomValues(definitions, values);
  if (issues.length) {
    throw new AppError(422, 'VALIDATION_ERROR', issues.map(issue => issue.message).join('; '), issues);
  }
}
