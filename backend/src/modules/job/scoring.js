const SKILL_ALIASES = new Map([
  ['js', 'javascript'],
  ['javascript', 'javascript'],
  ['ts', 'typescript'],
  ['typescript', 'typescript'],
  ['py', 'python'],
  ['python', 'python'],
  ['node', 'node.js'],
  ['nodejs', 'node.js'],
  ['node.js', 'node.js'],
  ['react', 'react'],
  ['reactjs', 'react'],
  ['react.js', 'react'],
  ['next', 'next.js'],
  ['nextjs', 'next.js'],
  ['next.js', 'next.js'],
  ['express', 'express'],
  ['expressjs', 'express'],
  ['express.js', 'express'],
  ['postgres', 'postgresql'],
  ['postgresql', 'postgresql'],
  ['mysql', 'mysql'],
  ['mongo', 'mongodb'],
  ['mongodb', 'mongodb'],
  ['cpp', 'c++'],
  ['c++', 'c++'],
  ['csharp', 'c#'],
  ['c#', 'c#'],
  ['k8s', 'kubernetes'],
  ['kubernetes', 'kubernetes'],
  ['aws', 'aws'],
  ['amazon web services', 'aws'],
  ['gcp', 'gcp'],
  ['google cloud', 'gcp'],
  ['google cloud platform', 'gcp'],
  ['ml', 'machine learning'],
  ['machine learning', 'machine learning'],
  ['ai', 'artificial intelligence'],
  ['artificial intelligence', 'artificial intelligence'],
  ['rest', 'rest api'],
  ['rest api', 'rest api'],
  ['rest apis', 'rest api'],
  ['restful api', 'rest api'],
  ['restful apis', 'rest api'],
  ['dsa', 'data structures'],
  ['data structures', 'data structures'],
  ['data structures & algorithms', 'data structures'],
  ['data structures and algorithms', 'data structures'],
  ['html5', 'html'],
  ['html', 'html'],
  ['css3', 'css'],
  ['css', 'css'],
  ['tailwind', 'tailwind css'],
  ['tailwindcss', 'tailwind css'],
  ['tailwind css', 'tailwind css'],
  ['spring', 'spring boot'],
  ['springboot', 'spring boot'],
  ['spring boot', 'spring boot'],
  ['cicd', 'ci/cd'],
  ['ci/cd', 'ci/cd'],
]);

export function round1(val) {
  return Math.round(val * 10) / 10;
}

export function normalizeSkill(skill) {
  const cleaned = String(skill || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return SKILL_ALIASES.get(cleaned) || cleaned;
}

export function collectCandidateSkills(profile) {
  const raw = [
    ...(profile?.skills || []),
    ...(profile?.technicalSkills || []),
    ...(profile?.softSkills || []),
    ...(profile?.projects || []).flatMap((p) => p?.technologies || []),
  ];
  const map = new Map();
  for (const item of raw) {
    const norm = normalizeSkill(item);
    if (norm && !map.has(norm)) {
      map.set(norm, String(item).trim());
    }
  }
  return map;
}

export function matchSkillList(requiredList, candidateSkillMap) {
  const matched = [];
  const missing = [];
  const seen = new Set();

  for (const reqSkill of requiredList || []) {
    const norm = normalizeSkill(reqSkill);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);

    if (candidateSkillMap.has(norm)) {
      matched.push(reqSkill);
    } else {
      missing.push(reqSkill);
    }
  }

  const total = matched.length + missing.length;
  const score = total > 0 ? round1((matched.length / total) * 100) : 0;

  return { matched, missing, total, score };
}

export function parseDurationMonths(durationStr) {
  const text = String(durationStr || '').toLowerCase();
  if (!text.trim()) return 0;

  let months = 0;
  const yearMatches = text.matchAll(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/g);
  for (const m of yearMatches) {
    months += parseFloat(m[1]) * 12;
  }

  const monthMatches = text.matchAll(/(\d+(?:\.\d+)?)\s*(?:months?|mos?)/g);
  for (const m of monthMatches) {
    months += parseFloat(m[1]);
  }

  if (months > 0) return Math.round(months);

  const yearsInRange = text.match(/\b(20\d{2}|19\d{2})\b/g);
  if (yearsInRange && yearsInRange.length >= 2) {
    const start = parseInt(yearsInRange[0], 10);
    const end = parseInt(yearsInRange[1], 10);
    if (end >= start) return Math.max(1, (end - start) * 12);
  }
  if (yearsInRange && yearsInRange.length === 1 && /(present|current|ongoing)/i.test(text)) {
    const start = parseInt(yearsInRange[0], 10);
    const currentYear = new Date().getFullYear();
    if (currentYear >= start) return Math.max(1, (currentYear - start) * 12);
  }

  return 0;
}

export function estimateCandidateExperienceMonths(profile) {
  let total = 0;
  for (const exp of profile?.experience || []) {
    const parsed = parseDurationMonths(exp?.duration);
    total += parsed > 0 ? parsed : 6;
  }
  for (const intern of profile?.internships || []) {
    const parsed = parseDurationMonths(intern?.duration);
    total += parsed > 0 ? parsed : 3;
  }
  return total;
}

function detectDegreeLevel(text) {
  const t = String(text || '').toLowerCase();
  if (/(ph\.?d|doctorate)/.test(t)) return 4;
  if (/(m\.?tech|m\.?e\b|m\.?sc|mca\b|mba\b|master)/.test(t)) return 3;
  if (/(b\.?tech|b\.?e\b|b\.?sc|bca\b|b\.?a\b|b\.?com|bachelor)/.test(t)) return 2;
  if (/(diploma|associate)/.test(t)) return 1;
  return 0;
}

function detectRequiredLevel(levelStr) {
  const t = String(levelStr || '').toLowerCase();
  if (!t) return 2;
  if (/phd|doctor/.test(t)) return 4;
  if (/master|pg|post/.test(t)) return 3;
  if (/bachelor|ug|undergrad|degree/.test(t)) return 2;
  if (/diploma/.test(t)) return 1;
  return 2;
}

export function computeEducationScore(educationList, educationReq) {
  if (!educationReq?.required) return null;
  if (!Array.isArray(educationList) || educationList.length === 0) return 0;

  const reqLevel = detectRequiredLevel(educationReq.level);
  const reqFields = (educationReq.fields || []).map((f) => f.toLowerCase());
  const currentYear = new Date().getFullYear();

  let bestScore = 0;

  for (const edu of educationList) {
    const degreeText = `${edu?.degree || ''} ${edu?.institution || ''}`.toLowerCase();
    const candLevel = detectDegreeLevel(degreeText);
    const yearNum = parseInt(String(edu?.year || '').match(/\d{4}/)?.[0] || '0', 10);
    const isPursuing =
      /(pursuing|ongoing|expected|present|current)/i.test(`${edu?.degree || ''} ${edu?.year || ''}`) ||
      yearNum > currentYear;

    const fieldMatches =
      reqFields.length === 0 ||
      reqFields.some((f) => degreeText.includes(f)) ||
      (reqFields.some((f) => /(cs|computer|it|software|tech)/.test(f)) &&
        /(computer|cs|it|information technology|software|ece|electronics)/.test(degreeText));

    const isRelatedStem =
      /(computer|cs|it|information technology|software|ece|eee|electronics|engineering|data science|math|statistics|bca|mca|b\.?tech|b\.?e\b|m\.?tech)/.test(
        degreeText
      );

    if (candLevel >= reqLevel && fieldMatches && !isPursuing) {
      bestScore = Math.max(bestScore, 100);
    } else if (
      (candLevel >= reqLevel && isPursuing && (fieldMatches || isRelatedStem)) ||
      (candLevel >= reqLevel && !fieldMatches && isRelatedStem) ||
      (candLevel > 0 && fieldMatches)
    ) {
      bestScore = Math.max(bestScore, 50);
    }
  }

  return bestScore;
}

export function computeCosineSimilarityScore(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return null;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    const a = Number(vecA[i]) || 0;
    const b = Number(vecB[i]) || 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }

  if (normA === 0 || normB === 0) return 0;
  const cosine = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  const clamped = Math.max(0, Math.min(1, cosine));
  return round1(clamped * 100);
}

/**
 * Computes weighted JD match % (0-100) with automatic weight redistribution
 * when the JD states no requirement for a component.
 */
export function computeWeightedJdScore({
  profile,
  resumeEmbedding,
  jdExtracted,
  jdEmbedding,
}) {
  const candidateSkills = collectCandidateSkills(profile);

  const skillMatch = matchSkillList(jdExtracted.requiredSkills, candidateSkills);
  const techMatch = matchSkillList(jdExtracted.requiredTechnologies, candidateSkills);

  const reqMonths = jdExtracted.requiredExperienceMonths;
  const candMonths = estimateCandidateExperienceMonths(profile);
  const expActive = typeof reqMonths === 'number' && reqMonths > 0;
  const expScore = expActive ? Math.min(100, round1((candMonths / reqMonths) * 100)) : null;

  const eduActive = Boolean(jdExtracted.educationRequirement?.required);
  const eduScore = eduActive
    ? computeEducationScore(profile?.education || [], jdExtracted.educationRequirement)
    : null;

  const semanticScore = computeCosineSimilarityScore(resumeEmbedding, jdEmbedding);
  const semanticActive = semanticScore !== null;

  const components = [
    { key: 'skill', label: 'Required Skills', baseWeight: 0.4, active: skillMatch.total > 0, score: skillMatch.score },
    { key: 'technology', label: 'Technologies', baseWeight: 0.2, active: techMatch.total > 0, score: techMatch.score },
    { key: 'experience', label: 'Experience', baseWeight: 0.15, active: expActive, score: expScore ?? 0 },
    { key: 'education', label: 'Education', baseWeight: 0.1, active: eduActive, score: eduScore ?? 0 },
    { key: 'semantic', label: 'Semantic Similarity', baseWeight: 0.15, active: semanticActive, score: semanticScore ?? 0 },
  ];

  const activeWeightSum = components
    .filter((c) => c.active)
    .reduce((sum, c) => sum + c.baseWeight, 0);

  let finalMatchPercent = 0;
  const breakdown = components.map((c) => {
    const effectiveWeight = c.active && activeWeightSum > 0 ? c.baseWeight / activeWeightSum : 0;
    if (c.active) {
      finalMatchPercent += c.score * effectiveWeight;
    }
    return {
      key: c.key,
      label: c.label,
      active: c.active,
      score: c.active ? c.score : null,
      baseWeightPercent: Math.round(c.baseWeight * 100),
      effectiveWeightPercent: round1(effectiveWeight * 100),
    };
  });

  finalMatchPercent = round1(finalMatchPercent);

  const matchingSkills = Array.from(new Set([...skillMatch.matched, ...techMatch.matched]));
  const missingSkills = Array.from(new Set([...skillMatch.missing, ...techMatch.missing]));

  return {
    finalMatchPercent,
    breakdown,
    skillScore: skillMatch.score,
    technologyScore: techMatch.score,
    experienceScore: expScore ?? 0,
    educationScore: eduScore ?? 0,
    semanticSimilarity: semanticScore ?? 0,
    matchingSkills,
    missingSkills,
    candidateExperienceMonths: candMonths,
  };
}

/**
 * Deterministic Resume Score (0-100):
 * - Skills: 30 (3 pts per unique normalized skill, max 30)
 * - Projects: 25 (6 pts per project + 2 for description + 2 for technologies, max 25)
 * - Experience / Internships: 20 (10 pts per job + 8 pts per internship, max 20)
 * - Education: 15 (10 base + 3 for degree & institution + 2 for year or score, max 15)
 * - Certifications / Achievements: 10 (4 pts per certification + 3 pts per achievement, max 10)
 */
export function computeResumeScore(profile) {
  const uniqueSkills = collectCandidateSkills(profile);
  const skillsScore = Math.min(30, uniqueSkills.size * 3);

  const projects = profile?.projects || [];
  const projectsRaw = projects.reduce((sum, p) => {
    if (!p?.title) return sum;
    return sum + 6 + (p.description ? 2 : 0) + (p.technologies?.length ? 2 : 0);
  }, 0);
  const projectsScore = Math.min(25, projectsRaw);

  const expCount = (profile?.experience || []).length;
  const internCount = (profile?.internships || []).length;
  const experienceScore = Math.min(20, expCount * 10 + internCount * 8);

  const eduList = profile?.education || [];
  let educationScore = 0;
  if (eduList.length > 0) {
    const hasDegreeAndInst = eduList.some((e) => e?.degree && e?.institution);
    const hasYearOrScore = eduList.some((e) => e?.year || e?.score);
    educationScore = Math.min(15, 10 + (hasDegreeAndInst ? 3 : 0) + (hasYearOrScore ? 2 : 0));
  }

  const certCount = (profile?.certifications || []).length;
  const achCount = (profile?.achievements || []).length;
  const certAchScore = Math.min(10, certCount * 4 + achCount * 3);

  const total = skillsScore + projectsScore + experienceScore + educationScore + certAchScore;

  return {
    total,
    breakdown: {
      skills: { score: skillsScore, max: 30 },
      projects: { score: projectsScore, max: 25 },
      experience: { score: experienceScore, max: 20 },
      education: { score: educationScore, max: 15 },
      certificationsAndAchievements: { score: certAchScore, max: 10 },
    },
  };
}

export function extractRelevantItems(profile, rawText, jdExtracted) {
  const terms = new Set(
    [
      ...(jdExtracted.requiredSkills || []),
      ...(jdExtracted.requiredTechnologies || []),
      ...(jdExtracted.keywords || []),
    ]
      .map(normalizeSkill)
      .filter(Boolean)
  );

  const matchesTerms = (text) => {
    const lower = String(text || '').toLowerCase();
    for (const term of terms) {
      if (lower.includes(term)) return true;
    }
    return false;
  };

  const relevantProjects = (profile?.projects || []).filter(
    (p) =>
      matchesTerms(p?.title) ||
      matchesTerms(p?.description) ||
      (p?.technologies || []).some((t) => terms.has(normalizeSkill(t)))
  );

  const allWork = [
    ...(profile?.experience || []).map((e) => ({ ...e, type: 'experience' })),
    ...(profile?.internships || []).map((i) => ({ ...i, type: 'internship' })),
  ];
  const relevantExperience = allWork.filter(
    (w) => matchesTerms(w?.role) || matchesTerms(w?.description)
  );

  const candidateSkills = collectCandidateSkills(profile);
  const lowerRaw = String(rawText || '').toLowerCase();
  const keywordGaps = (jdExtracted.keywords || []).filter((kw) => {
    const norm = normalizeSkill(kw);
    return !candidateSkills.has(norm) && !lowerRaw.includes(String(kw).toLowerCase());
  });

  return {
    relevantProjects,
    relevantExperience,
    keywordGaps,
  };
}
