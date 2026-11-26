import { z } from 'zod';

export const ref = name => ({ $ref: `#/components/schemas/${name}` });
export const uuid = { type: 'string', format: 'uuid' };
export const toSchema = schema => z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input' });
export const idParameter = { name: 'id', in: 'path', required: true, schema: uuid };
export const query = (name, schema, description) => ({ name, in: 'query', schema, ...(description && { description }) });
export const pageParameters = [
  query('page', { type: 'integer', minimum: 1, default: 1 }),
  query('limit', { type: 'integer', minimum: 1, maximum: 100, default: 20 }),
];

const errorDescriptions = {
  401: 'Missing, invalid or expired token',
  403: 'Not enough permissions',
  404: 'Record not found',
  409: 'Conflict with existing data',
  413: 'Payload too large',
  422: 'Validation failed',
  500: 'Internal server error',
};
const errors = codes => Object.fromEntries(codes.map(code => [code, {
  description: errorDescriptions[code], content: { 'application/json': { schema: ref('Error') } },
}]));

const json = schema => ({ 'application/json': { schema } });
const envelope = data => ({ type: 'object', required: ['data'], properties: { data } });
export const one = name => envelope(ref(name));
export const many = name => envelope({ type: 'array', items: ref(name) });
export const paged = name => envelope({
  type: 'object', required: ['items', 'total'],
  properties: { items: { type: 'array', items: ref(name) }, total: { type: 'integer', minimum: 0 } },
});

export function operation(summary, { status = 200, result, parameters = [], body, content, errorCodes = [401, 422, 500] } = {}) {
  return {
    summary, parameters, security: [{ bearerAuth: [] }],
    ...(body && { requestBody: { required: true, content: json(ref(body)) } }),
    ...(content && { requestBody: { required: true, content } }),
    responses: {
      ...errors(errorCodes),
      [status]: status === 204 ? { description: 'Done; no response body' } : { description: 'Success', content: json(result) },
    },
  };
}
