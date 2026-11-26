import { Router } from 'express';
import { AppError } from '../../http/errors.js';
import { validate } from '../../http/validate.js';
import { authenticate } from '../auth/middleware.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { changePassword } from './schemas.js';

export function createMeRouter({ prisma, config }) {
  const router = Router();
  router.use(authenticate({ prisma, config }));

  router.get('/', (req, res) => res.json({ data: req.user }));

  router.patch('/password', validate({ body: changePassword }), async (req, res) => {
    const { password_hash } = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!verifyPassword(req.body.currentPassword, password_hash)) {
      // 422, not 401: the session is valid, so clients must not log the user out.
      const message = 'Current password is incorrect';
      throw new AppError(422, 'WRONG_PASSWORD', message, [{ in: 'body', path: 'currentPassword', message }]);
    }
    await prisma.user.update({ where: { id: req.user.id }, data: { password_hash: hashPassword(req.body.newPassword) } });
    res.status(204).end();
  });

  return router;
}
