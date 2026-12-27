import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { aiEndpointLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import {
  generateLearning,
  generateUserRoadmap,
  latestRoadmap,
  listLearning,
} from './controller.js';
import { generateRoadmapSchema } from './validation.js';

const router = Router();
router.use(authenticate, requireRole('candidate'));

router.get('/learning', listLearning);
router.post('/learning/generate', aiEndpointLimiter, generateLearning);
router.get('/', latestRoadmap);
router.post('/generate', aiEndpointLimiter, validate(generateRoadmapSchema), generateUserRoadmap);

export default router;
