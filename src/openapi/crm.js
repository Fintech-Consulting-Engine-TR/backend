import { changePassword } from '../modules/me/schemas.js';
import { createColumn, updateColumn, columnTypes } from '../modules/custom-columns/schemas.js';
import { idParameter, many, one, operation, toSchema, uuid } from './helpers.js';

export const crmSchemas = {
  ChangePassword: toSchema(changePassword),
  ResetPassword: { type: 'object', required: ['password'], properties: { password: { type: 'string', minLength: 8, maxLength: 128 } } },
  CurrentUser: {
    type: 'object', required: ['id', 'name', 'email', 'role'],
    properties: { id: uuid, name: { type: 'string', nullable: true }, email: { type: 'string' }, role: { type: 'string', enum: ['admin', 'user'] } },
  },
  CreateCustomColumn: toSchema(createColumn),
  UpdateCustomColumn: { ...toSchema(updateColumn), minProperties: 1 },
  CustomColumn: {
    type: 'object', required: ['id', 'entity', 'name', 'type', 'position'],
    properties: {
      id: uuid, entity: { type: 'string', enum: ['company'] }, name: { type: 'string' },
      type: { type: 'string', enum: columnTypes },
      options: { type: 'array', nullable: true, items: { type: 'string' } },
      position: { type: 'integer' }, createdById: { ...uuid, nullable: true },
      createdAt: { type: 'string', format: 'date-time' },
    },
  },
};

export const crmPaths = {
  '/api/v1/me': { get: operation('Current user', { result: one('CurrentUser'), errorCodes: [401, 500] }) },
  '/api/v1/me/password': {
    patch: operation('Change your own password; a wrong current password gives 422', {
      status: 204, body: 'ChangePassword', errorCodes: [401, 422, 500],
    }),
  },
  '/api/v1/users/{id}/password': {
    put: operation("Reset another user's password (admin only)", {
      status: 204, body: 'ResetPassword', parameters: [idParameter], errorCodes: [401, 403, 404, 409, 422, 500],
    }),
  },
  '/api/v1/custom-columns': {
    get: operation('List company custom columns', { result: many('CustomColumn'), errorCodes: [401, 500] }),
    post: operation('Create a custom column (admin only)', {
      status: 201, result: one('CustomColumn'), body: 'CreateCustomColumn', errorCodes: [401, 403, 409, 422, 500],
    }),
  },
  '/api/v1/custom-columns/{id}': {
    patch: operation('Update a custom column (admin only); the type cannot change', {
      result: one('CustomColumn'), body: 'UpdateCustomColumn', parameters: [idParameter], errorCodes: [401, 403, 404, 409, 422, 500],
    }),
    delete: operation('Delete a custom column and its values in all companies (admin only)', {
      status: 204, parameters: [idParameter], errorCodes: [401, 403, 404, 422, 500],
    }),
  },
};
