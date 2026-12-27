import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { authLoginLimiter, authRegisterLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { login, me, register } from './controller.js';
import { loginSchema, registerSchema } from './validation.js';

const router = Router();

router.post('/register', authRegisterLimiter, validate(registerSchema), register);
router.post('/login', authLoginLimiter, validate(loginSchema), login);
router.get('/me', authenticate, me);

export default router;
