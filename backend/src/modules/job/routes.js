import { Router } from 'express';
import multer from 'multer';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { createHttpError } from '../../middleware/errorHandler.js';
import { validate } from '../../middleware/validate.js';
import { MAX_RESUME_SIZE_BYTES } from '../resume/validation.js';
import {
  analyzeJd,
  latestJd,
  listPredefinedJobs,
  recommendedGovJobs,
  recommendedJobs,
  recalculateJd,
  retrySuggestions,
  updateGovEligibility,
} from './controller.js';
import { eligibilityInfoSchema } from './validation.js';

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
router.use(authenticate, requireRole('candidate'));

router.get('/predefined', listPredefinedJobs);
router.post('/jd/analyze', handleOptionalJdUpload, analyzeJd);
router.get('/jd/latest', latestJd);
router.post('/jd/:analysisId/retry-suggestions', retrySuggestions);
router.post('/jd/:analysisId/recalculate', recalculateJd);
router.get('/recommendations/jobs', recommendedJobs);
router.get('/recommendations/gov-jobs', recommendedGovJobs);
router.post('/recommendations/gov-jobs/eligibility', validate(eligibilityInfoSchema), updateGovEligibility);

export default router;
