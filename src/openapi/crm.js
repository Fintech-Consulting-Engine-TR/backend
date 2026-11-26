import { changePassword } from '../modules/me/schemas.js';
import { createCommunication, updateCommunication, communicationTypes } from '../modules/communications/schemas.js';
import { createTask, updateTask, taskStatuses } from '../modules/tasks/schemas.js';
import { createColumn, updateColumn, columnTypes } from '../modules/custom-columns/schemas.js';
import { idParameter, many, one, operation, pageParameters, paged, query, toSchema, uuid } from './helpers.js';

const dateTime = { type: 'string', format: 'date-time' };
const person = { type: 'object', properties: { id: uuid, name: { type: 'string', nullable: true }, email: { type: 'string' } } };
const eventTime = {
  anyOf: [{ type: 'string', format: 'date-time' }, { type: 'string', format: 'date' }],
  description: 'ISO 8601 date or date-time with offset; defaults to now on create',
};
const withEventTime = schema => ({ ...schema, properties: { ...schema.properties, occurredAt: eventTime } });
const history = summary => ({
  get: operation(summary, {
    result: paged('Communication'), parameters: [idParameter, ...pageParameters], errorCodes: [401, 404, 422, 500],
  }),
});

const taskList = (summary, parameters, errorCodes) => operation(summary, {
  result: paged('Task'), errorCodes,
  parameters: [...parameters, ...pageParameters, query('status', { type: 'string', enum: taskStatuses })],
});

export const crmSchemas = {
  ImportReport: {
    type: 'object', required: ['added', 'skipped', 'ignoredColumns', 'skippedRows'],
    properties: {
      added: { type: 'integer' }, skipped: { type: 'integer' }, ignoredColumns: { type: 'array', items: { type: 'string' } },
      skippedRows: { type: 'array', items: { type: 'object', properties: {
        row: { type: 'integer', description: 'Spreadsheet row number; the header is row 1' },
        name: { type: 'string', nullable: true }, reason: { type: 'string' },
      } } },
    },
  },
  CreateTask: toSchema(createTask),
  UpdateTask: { ...toSchema(updateTask), minProperties: 1 },
  TaskStatusChange: { type: 'object', required: ['status'], properties: { status: { type: 'string', enum: taskStatuses } } },
  Task: {
    type: 'object', required: ['id', 'title', 'status', 'companyId', 'responsibleUserId', 'createdById'],
    properties: {
      id: uuid, title: { type: 'string' }, description: { type: 'string', nullable: true },
      status: { type: 'string', enum: taskStatuses }, dueDate: { type: 'string', format: 'date', nullable: true },
      companyId: uuid, company: { type: 'object', properties: { id: uuid, name: { type: 'string' } } },
      responsibleUserId: uuid, responsibleUser: person, createdById: uuid, createdBy: person,
      createdAt: dateTime, updatedAt: dateTime,
    },
  },
  CreateCommunication: withEventTime(toSchema(createCommunication)),
  UpdateCommunication: { ...withEventTime(toSchema(updateCommunication)), minProperties: 1 },
  Communication: {
    type: 'object', required: ['id', 'type', 'text', 'occurredAt', 'companyId', 'authorId'],
    properties: {
      id: uuid, type: { type: 'string', enum: communicationTypes }, text: { type: 'string' }, occurredAt: dateTime,
      companyId: uuid, contactId: { ...uuid, nullable: true }, authorId: uuid, author: person,
      contact: { type: 'object', nullable: true, properties: { id: uuid, full_name: { type: 'string' } } },
      createdAt: dateTime, updatedAt: dateTime,
    },
  },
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
  '/api/v1/companies/import': {
    post: operation('Import companies from CSV (admin only); duplicates by name are skipped', {
      result: one('ImportReport'), errorCodes: [401, 403, 413, 422, 500],
      content: { 'multipart/form-data': { schema: {
        type: 'object', required: ['file'], properties: {
          file: { type: 'string', format: 'binary', description: 'UTF-8 CSV up to 2 MB and 5000 rows; ",", ";" or tab' },
          mapping: { type: 'string', description: 'Optional JSON: {"file column": "base field, column id or column name" | null}' },
        },
      } } },
    }),
  },
  '/api/v1/tasks/my': { get: taskList('Tasks where the current user is responsible, by due date', [], [401, 422, 500]) },
  '/api/v1/companies/{id}/tasks': { get: taskList('Tasks of a company, by due date', [idParameter], [401, 404, 422, 500]) },
  '/api/v1/tasks': {
    post: operation('Create a task; the creator is responsible unless another user is given', {
      status: 201, result: one('Task'), body: 'CreateTask', errorCodes: [401, 404, 422, 500],
    }),
  },
  '/api/v1/tasks/{id}': {
    get: operation('Get a task', { result: one('Task'), parameters: [idParameter], errorCodes: [401, 404, 422, 500] }),
    patch: operation('Update a task (the status has its own request)', {
      result: one('Task'), body: 'UpdateTask', parameters: [idParameter], errorCodes: [401, 404, 422, 500],
    }),
    delete: operation('Delete a task', { status: 204, parameters: [idParameter], errorCodes: [401, 404, 422, 500] }),
  },
  '/api/v1/tasks/{id}/status': {
    patch: operation('Change the status of a task', {
      result: one('Task'), body: 'TaskStatusChange', parameters: [idParameter], errorCodes: [401, 404, 422, 500],
    }),
  },
  '/api/v1/companies/{id}/communications': history('Communication history of a company, newest first'),
  '/api/v1/contacts/{id}/communications': history('Communication history with a contact, newest first'),
  '/api/v1/communications': {
    post: operation('Add a communication; the contact, if given, must belong to the company', {
      status: 201, result: one('Communication'), body: 'CreateCommunication', errorCodes: [401, 404, 422, 500],
    }),
  },
  '/api/v1/communications/{id}': {
    get: operation('Get a communication', { result: one('Communication'), parameters: [idParameter], errorCodes: [401, 404, 422, 500] }),
    patch: operation('Update a communication (author or admin)', {
      result: one('Communication'), body: 'UpdateCommunication', parameters: [idParameter], errorCodes: [401, 403, 404, 422, 500],
    }),
    delete: operation('Delete a communication (author or admin)', {
      status: 204, parameters: [idParameter], errorCodes: [401, 403, 404, 422, 500],
    }),
  },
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
