import { Router } from 'express';
import multer from 'multer';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { createHttpError } from '../../middleware/errorHandler.js';
import { aiEndpointLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import { MAX_RESUME_SIZE_BYTES } from '../resume/validation.js';
import {
  adminCreateGovJob,
  adminCreateJob,
  adminDeleteGovJob,
  adminDeleteJob,
  adminGetCandidates,
  adminGetGovJobs,
  adminGetJobs,
  adminOverview,
  adminUpdateGovJob,
  adminUpdateJob,
  analyzeJd,
  latestJd,
  listPredefinedJobs,
  recalculateJd,
  recommendedGovJobs,
  recommendedJobs,
  retrySuggestions,
  updateGovEligibility,
} from './controller.js';
import { adminGovJobSchema, adminJobSchema, eligibilityInfoSchema } from './validation.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_SIZE_BYTES },
});

function handleOptionalJdUpload(req, res, next) {
  upload.single('jdFile')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(createHttpError(400, 'JD file size exceeds the 5 MB limit.'));
      }
      return next(createHttpError(400, err.message));
    }
    if (err) return next(err);
    return next();
  });
}

const router = Router();
router.use(authenticate);

// Candidate endpoints
router.get('/predefined', requireRole('candidate'), listPredefinedJobs);
router.post('/jd/analyze', aiEndpointLimiter, requireRole('candidate'), handleOptionalJdUpload, analyzeJd);
router.get('/jd/latest', requireRole('candidate'), latestJd);
router.post('/jd/:analysisId/retry-suggestions', aiEndpointLimiter, requireRole('candidate'), retrySuggestions);
router.post('/jd/:analysisId/recalculate', aiEndpointLimiter, requireRole('candidate'), recalculateJd);
router.get('/recommendations/jobs', aiEndpointLimiter, requireRole('candidate'), recommendedJobs);
router.get('/recommendations/gov-jobs', aiEndpointLimiter, requireRole('candidate'), recommendedGovJobs);
router.post(
  '/recommendations/gov-jobs/eligibility',
  requireRole('candidate'),
  validate(eligibilityInfoSchema),
  updateGovEligibility
);

// Admin endpoints
router.get('/admin/overview', requireRole('admin'), adminOverview);
router.get('/admin/jobs', requireRole('admin'), adminGetJobs);
router.post('/admin/jobs', requireRole('admin'), validate(adminJobSchema), adminCreateJob);
router.put('/admin/jobs/:id', requireRole('admin'), validate(adminJobSchema), adminUpdateJob);
router.delete('/admin/jobs/:id', requireRole('admin'), adminDeleteJob);

router.get('/admin/government-jobs', requireRole('admin'), adminGetGovJobs);
router.post(
  '/admin/government-jobs',
  requireRole('admin'),
  validate(adminGovJobSchema),
  adminCreateGovJob
);
router.put(
  '/admin/government-jobs/:id',
  requireRole('admin'),
  validate(adminGovJobSchema),
  adminUpdateGovJob
);
router.delete('/admin/government-jobs/:id', requireRole('admin'), adminDeleteGovJob);

router.get('/admin/candidates', requireRole('admin'), adminGetCandidates);

export default router;
