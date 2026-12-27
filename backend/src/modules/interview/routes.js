import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import {
  active,
  exitInterview,
  expireModule,
  feedback,
  history,
  nextModule,
  start,
  submitAnswer,
} from './controller.js';
import { startInterviewSchema, submitAnswerSchema } from './validation.js';

const router = Router();
router.use(authenticate, requireRole('candidate'));

router.post('/start', validate(startInterviewSchema), start);
router.get('/active', active);
router.get('/history', history);
router.get('/feedback', feedback);
router.post('/:sessionId/answer', validate(submitAnswerSchema), submitAnswer);
router.post('/:sessionId/next-module', nextModule);
router.post('/:sessionId/expire-module', expireModule);
router.post('/:sessionId/exit', exitInterview);

export default router;
