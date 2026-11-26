import { authenticate } from './modules/auth/middleware.js';
import { createCompanyRouter } from './modules/companies/routes.js';
import { createCustomColumnRouter } from './modules/custom-columns/routes.js';
import { createCommunicationRoutes } from './modules/communications/routes.js';
import { createTaskRoutes } from './modules/tasks/routes.js';
import { createImportRouter } from './modules/import/routes.js';
import { createContactRouter } from './modules/contacts/routes.js';
import { createContactController } from './modules/contacts/controller.js';
import { createContactService } from './modules/contacts/service.js';
import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openapi, healthPaths } from './openapi/document.js';
import { createHealthRouter } from './modules/health/routes.js';

export function createApiRouter(modules = [], db, config) {
  const router = Router();
  for (const path of healthPaths) router.use(path.slice('/api'.length), createHealthRouter());
  router.get('/openapi.json', (req, res) => res.json(openapi));
  router.use('/docs', swaggerUi.serve, swaggerUi.setup(null, { swaggerOptions: { url: '/api/openapi.json' } }));
  const contacts = createContactController(createContactService(db));
  // HTTP-only mode preserves health/docs but cannot serve persisted resources.
  const protectedPaths = ['/v1/companies', '/v1/contacts', '/v1/custom-columns', '/v1/communications', '/v1/tasks'];
  router.use(protectedPaths, (req, res, next) => {
    if (!db) return next(new Error('Database is not configured'));
    next();
  });
  router.use(protectedPaths, authenticate({ prisma: db, config }));
  router.use('/v1', createCommunicationRoutes(db));
  router.use('/v1', createTaskRoutes(db));
  router.use('/v1/companies/import', createImportRouter(db));
  router.use('/v1/companies', createCompanyRouter(db, contacts));
  router.use('/v1/contacts', createContactRouter(contacts));
  router.use('/v1/custom-columns', createCustomColumnRouter(db));
  for (const { path, router: moduleRouter } of modules) {
    if (typeof path !== 'string' || !path.startsWith('/') || typeof moduleRouter !== 'function') {
      throw new TypeError('A module requires an absolute path and an Express router');
    }
    router.use(path, moduleRouter);
  }
  return router;
}
