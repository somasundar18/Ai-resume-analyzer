import {
  analyzeSelectedJd,
  getLatestJdAnalysis,
  getPredefinedJobs,
  getRecommendedGovJobs,
  getRecommendedJobs,
  recalculateJdAnalysis,
  retryJdSuggestions,
  saveCandidateEligibility,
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

export async function retrySuggestions(req, res, next) {
  try {
    const analysis = await retryJdSuggestions(req.user.id, req.params.analysisId);
    res.json({ analysis });
  } catch (err) {
    next(err);
  }
}

export async function recalculateJd(req, res, next) {
  try {
    const analysis = await recalculateJdAnalysis(req.user.id, req.params.analysisId);
    res.status(201).json({ analysis });
  } catch (err) {
    next(err);
  }
}

export async function recommendedJobs(req, res, next) {
  try {
    const result = await getRecommendedJobs(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function recommendedGovJobs(req, res, next) {
  try {
    const result = await getRecommendedGovJobs(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function updateGovEligibility(req, res, next) {
  try {
    const result = await saveCandidateEligibility(req.user.id, req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
