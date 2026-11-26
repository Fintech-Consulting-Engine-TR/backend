import { Router } from 'express';
import { validate } from '../../http/validate.js';
import { requireRole } from '../auth/middleware.js';
import { idParams } from '../shared.js';
import { createColumn, updateColumn } from './schemas.js';
import { createCustomColumnService } from './service.js';
import { createCustomColumnController } from './controller.js';

// Everyone authenticated may read the columns; only admins may change them.
export function createCustomColumnRouter(db) {
  const router = Router();
  const controller = createCustomColumnController(createCustomColumnService(db));
  const admin = requireRole('admin');
  router.get('/', controller.list);
  router.post('/', admin, validate({ body: createColumn }), controller.create);
  router.patch('/:id', admin, validate({ params: idParams, body: updateColumn }), controller.update);
  router.delete('/:id', admin, validate({ params: idParams }), controller.remove);
  return router;
}
