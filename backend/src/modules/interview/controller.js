import {
  abandonInterviewSession,
  expireInterviewModule,
  getActiveInterview,
  getCompletedInterviewFeedback,
  getInterviewHistory,
  nextInterviewModule,
  startInterviewSession,
  submitInterviewAnswer,
} from './service.js';

export async function start(req, res, next) {
  try {
    const result = await startInterviewSession(req.user.id, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function active(req, res, next) {
  try {
    const result = await getActiveInterview(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function history(req, res, next) {
  try {
    const result = await getInterviewHistory(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function submitAnswer(req, res, next) {
  try {
    const result = await submitInterviewAnswer(req.user.id, req.params.sessionId, req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function nextModule(req, res, next) {
  try {
    const result = await nextInterviewModule(req.user.id, req.params.sessionId);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function expireModule(req, res, next) {
  try {
    const result = await expireInterviewModule(req.user.id, req.params.sessionId);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function exitInterview(req, res, next) {
  try {
    const result = await abandonInterviewSession(req.user.id, req.params.sessionId);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function feedback(req, res, next) {
  try {
    const result = await getCompletedInterviewFeedback(req.user.id, req.query.sessionId || null);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
