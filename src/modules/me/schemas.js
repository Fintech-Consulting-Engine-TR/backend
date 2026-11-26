import { z } from 'zod';
import { passwordSchema } from '../auth/routes.js';

export const changePassword = z.strictObject({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema });
