import { Router } from 'express';
import multer from 'multer';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { createHttpError } from '../../middleware/errorHandler.js';
import { aiEndpointLimiter } from '../../middleware/rateLimit.js';
import { getMyProfile, uploadResume } from './controller.js';
import { MAX_RESUME_SIZE_BYTES } from './validation.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_SIZE_BYTES },
});

function handleUploadMiddleware(req, res, next) {
  upload.single('resume')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(createHttpError(400, 'File size exceeds the 5 MB limit.'));
      }
      return next(createHttpError(400, err.message));
    }
    if (err) {
      return next(err);
    }
    return next();
  });
}

const router = Router();

router.use(authenticate, requireRole('candidate'));

router.post('/upload', aiEndpointLimiter, handleUploadMiddleware, uploadResume);
router.get('/profile', getMyProfile);

export default router;
