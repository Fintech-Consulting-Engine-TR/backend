import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../http/validate.js';
import { idParams, pageQuery } from '../shared.js';
import { createCommunication, updateCommunication } from './schemas.js';
import { createCommunicationService } from './service.js';
import { createCommunicationController } from './controller.js';

// Mounted at /v1: the history lists are nested under companies and contacts.
export function createCommunicationRoutes(db) {
  const router = Router();
  const controller = createCommunicationController(createCommunicationService(db));
  const list = validate({ params: idParams, query: z.strictObject(pageQuery) });
  router.get('/companies/:id/communications', list, controller.listForCompany);
  router.get('/contacts/:id/communications', list, controller.listForContact);
  router.post('/communications', validate({ body: createCommunication }), controller.create);
  router.get('/communications/:id', validate({ params: idParams }), controller.get);
  router.patch('/communications/:id', validate({ params: idParams, body: updateCommunication }), controller.update);
  router.delete('/communications/:id', validate({ params: idParams }), controller.remove);
  return router;
}
