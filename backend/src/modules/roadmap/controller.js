import {
  createLearningRecommendations,
  createRoadmap,
  getLearningRecommendations,
  getRoadmap,
} from './service.js';

export async function listLearning(req, res, next) {
  try {
    const result = await getLearningRecommendations(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function generateLearning(req, res, next) {
  try {
    const result = await createLearningRecommendations(req.user.id);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function latestRoadmap(req, res, next) {
  try {
    const result = await getRoadmap(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function generateUserRoadmap(req, res, next) {
  try {
    const result = await createRoadmap(req.user.id, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}
