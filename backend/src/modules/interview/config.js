export const INTERVIEW_MODULES = [
  'HR',
  'TECHNICAL',
  'PROJECT',
  'CODING',
  'COMMUNICATION',
];

export const MODULE_CONFIG = {
  HR: { label: 'HR Round', questionCount: 3, durationSeconds: 10 * 60 },
  TECHNICAL: { label: 'Technical Round', questionCount: 4, durationSeconds: 10 * 60 },
  PROJECT: { label: 'Project Round', questionCount: 3, durationSeconds: 10 * 60 },
  CODING: { label: 'Coding Round', questionCount: 1, durationSeconds: 20 * 60 },
  COMMUNICATION: { label: 'Communication Round', questionCount: 2, durationSeconds: 10 * 60 },
};

export function computeAdaptiveStep(score) {
  if (score >= 75) {
    return { adaptiveAction: 'harder', nextDifficulty: 'hard' };
  }
  if (score >= 40) {
    return { adaptiveAction: 'follow-up', nextDifficulty: 'medium' };
  }
  return { adaptiveAction: 'easier', nextDifficulty: 'easy' };
}

export function computeReadinessScore(moduleScores) {
  const values = INTERVIEW_MODULES.map((mod) => {
    const found = (moduleScores || []).find((s) => s.module === mod);
    return found ? Number(found.score) || 0 : 0;
  });
  const avg = values.reduce((sum, v) => sum + v, 0) / INTERVIEW_MODULES.length;
  return Math.round(avg * 10) / 10;
}

export function getRemainingSeconds(moduleStartedAt, durationSeconds, now = new Date()) {
  const elapsed = Math.floor((now.getTime() - new Date(moduleStartedAt).getTime()) / 1000);
  return Math.max(0, durationSeconds - Math.max(0, elapsed));
}

export function getCodingLanguagesForProfile(profile) {
  const allDefaults = ['JavaScript', 'Python', 'Java', 'C++', 'SQL'];
  const skillText = [
    ...(profile?.technicalSkills || []),
    ...(profile?.skills || []),
  ]
    .join(' ')
    .toLowerCase();

  const preferred = allDefaults.filter((lang) => {
    if (lang === 'C++') return skillText.includes('c++') || skillText.includes('cpp');
    return skillText.includes(lang.toLowerCase());
  });

  const rest = allDefaults.filter((lang) => !preferred.includes(lang));
  return [...preferred, ...rest];
}
