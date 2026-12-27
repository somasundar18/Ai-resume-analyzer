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
import {
  createAdminGovJob,
  createAdminJob,
  deleteAdminGovJob,
  deleteAdminJob,
  getAdminOverview,
  listAdminCandidates,
  listAdminGovJobs,
  listAdminJobs,
  updateAdminGovJob,
  updateAdminJob,
} from './adminService.js';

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

export async function adminOverview(_req, res, next) {
  try {
    res.json(await getAdminOverview());
  } catch (err) {
    next(err);
  }
}

export async function adminGetJobs(_req, res, next) {
  try {
    res.json(await listAdminJobs());
  } catch (err) {
    next(err);
  }
}

export async function adminCreateJob(req, res, next) {
  try {
    res.status(201).json(await createAdminJob(req.body));
  } catch (err) {
    next(err);
  }
}

export async function adminUpdateJob(req, res, next) {
  try {
    res.json(await updateAdminJob(req.params.id, req.body));
  } catch (err) {
    next(err);
  }
}

export async function adminDeleteJob(req, res, next) {
  try {
    res.json(await deleteAdminJob(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function adminGetGovJobs(_req, res, next) {
  try {
    res.json(await listAdminGovJobs());
  } catch (err) {
    next(err);
  }
}

export async function adminCreateGovJob(req, res, next) {
  try {
    res.status(201).json(await createAdminGovJob(req.body));
  } catch (err) {
    next(err);
  }
}

export async function adminUpdateGovJob(req, res, next) {
  try {
    res.json(await updateAdminGovJob(req.params.id, req.body));
  } catch (err) {
    next(err);
  }
}

export async function adminDeleteGovJob(req, res, next) {
  try {
    res.json(await deleteAdminGovJob(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function adminGetCandidates(_req, res, next) {
  try {
    res.json(await listAdminCandidates());
  } catch (err) {
    next(err);
  }
}
