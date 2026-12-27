import { getLatestResumeProfile, processResumeUpload } from './service.js';

export async function uploadResume(req, res, next) {
  try {
    const result = await processResumeUpload(req.user.id, req.file);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getMyProfile(req, res, next) {
  try {
    const result = await getLatestResumeProfile(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
