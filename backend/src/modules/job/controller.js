import {
  analyzeSelectedJd,
  getLatestJdAnalysis,
  getPredefinedJobs,
} from './service.js';

export async function listPredefinedJobs(_req, res, next) {
  try {
    const jobs = await getPredefinedJobs();
    res.json({ jobs });
  } catch (err) {
    next(err);
  }
}

export async function analyzeJd(req, res, next) {
  try {
    const result = await analyzeSelectedJd(req.user.id, req.body, req.file || null);
    res.status(201).json({ analysis: result });
  } catch (err) {
    next(err);
  }
}

export async function latestJd(req, res, next) {
  try {
    const result = await getLatestJdAnalysis(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
