import { Router } from 'express';
import { validate } from '../../http/validate.js';
import { idParams } from '../shared.js';
import { changeStatus, createTask, taskQuery, updateTask } from './schemas.js';
import { createTaskService } from './service.js';
import { createTaskController } from './controller.js';

// Mounted at /v1: company tasks are nested under companies.
export function createTaskRoutes(db) {
  const router = Router();
  const controller = createTaskController(createTaskService(db));
  router.get('/tasks/my', validate({ query: taskQuery }), controller.listMine);
  router.get('/companies/:id/tasks', validate({ params: idParams, query: taskQuery }), controller.listForCompany);
  router.post('/tasks', validate({ body: createTask }), controller.create);
  router.get('/tasks/:id', validate({ params: idParams }), controller.get);
  router.patch('/tasks/:id/status', validate({ params: idParams, body: changeStatus }), controller.setStatus);
  router.patch('/tasks/:id', validate({ params: idParams, body: updateTask }), controller.update);
  router.delete('/tasks/:id', validate({ params: idParams }), controller.remove);
  return router;
}
