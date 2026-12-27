const BRANCH_ALIASES = new Map([
  ['cse', ['cse', 'cs', 'computer science', 'computer science and engineering']],
  ['cs', ['cs', 'cse', 'computer science']],
  ['it', ['it', 'information technology']],
  ['ece', ['ece', 'electronics', 'electronics and communication']],
  ['eee', ['eee', 'electrical', 'electrical and electronics']],
  ['bca', ['bca', 'computer applications']],
  ['mca', ['mca', 'master of computer applications']],
]);

export function isJobClosed(closingDate, now = new Date()) {
  if (!closingDate) return false;
  const parsed = new Date(closingDate);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() < now.getTime();
}

export function calculateAgeFromDob(dobStr, now = new Date()) {
  if (!dobStr) return null;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return null;
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age;
}

export function getMissingEligibilityFields(eligibilityInfo, govJobs = []) {
  const info = eligibilityInfo || {};
  const missing = [];

  if (!info.dob && (info.age === undefined || info.age === null || info.age === '')) {
    missing.push('dob');
  }
  if (!info.degreeCompleted) {
    missing.push('degreeCompleted');
  }
  if (
    (info.percentage === undefined || info.percentage === null || info.percentage === '') &&
    (info.cgpa === undefined || info.cgpa === null || info.cgpa === '')
  ) {
    missing.push('percentage');
  }
  if (!info.branch || !String(info.branch).trim()) {
    missing.push('branch');
  }
  if (
    info.graduationYear === undefined ||
    info.graduationYear === null ||
    info.graduationYear === ''
  ) {
    missing.push('graduationYear');
  }
  if (
    info.experienceYears === undefined ||
    info.experienceYears === null ||
    info.experienceYears === ''
  ) {
    missing.push('experienceYears');
  }

  for (const job of govJobs) {
    const extras = job?.eligibilityRule?.extraRequirements;
    if (extras && typeof extras === 'object' && !Array.isArray(extras)) {
      for (const key of Object.keys(extras)) {
        if (info[key] === undefined || info[key] === null || info[key] === '') {
          if (!missing.includes(key)) missing.push(key);
        }
      }
    }
  }

  return missing;
}

function branchMatches(candidateBranch, allowedBranches) {
  if (!Array.isArray(allowedBranches) || allowedBranches.length === 0) return true;
  const candLower = String(candidateBranch || '').trim().toLowerCase();
  if (!candLower) return false;

  const candTokens = new Set([candLower]);
  for (const [key, aliases] of BRANCH_ALIASES.entries()) {
    if (candLower === key || aliases.some((a) => candLower.includes(a))) {
      candTokens.add(key);
      aliases.forEach((a) => candTokens.add(a));
    }
  }

  return allowedBranches.some((allowed) => {
    const allowLower = String(allowed || '').trim().toLowerCase();
    for (const token of candTokens) {
      if (allowLower === token || allowLower.includes(token) || token.includes(allowLower)) {
        return true;
      }
    }
    return false;
  });
}

/**
 * Deterministic Government Job Eligibility Engine.
 * Evaluates candidate eligibilityInfo against a job's EligibilityRule.
 */
export function evaluateGovernmentEligibility(eligibilityInfo, rule, now = new Date()) {
  if (!rule) {
    return {
      status: 'CANNOT_DETERMINE',
      reasons: ['Eligibility rules are not configured for this position.'],
    };
  }

  const info = eligibilityInfo || {};
  const failed = [];
  const unknown = [];

  // 1. Age check
  const age =
    info.age !== undefined && info.age !== null && info.age !== ''
      ? Number(info.age)
      : calculateAgeFromDob(info.dob, now);

  if (rule.minAge != null || rule.maxAge != null) {
    if (age === null || Number.isNaN(age)) {
      unknown.push('Date of birth / age is required to verify age limits.');
    } else {
      if (rule.minAge != null && age < rule.minAge) {
        failed.push(`Age ${age} is below minimum age ${rule.minAge}.`);
      }
      if (rule.maxAge != null && age > rule.maxAge) {
        failed.push(`Age ${age} exceeds maximum age ${rule.maxAge}.`);
      }
    }
  }

  // 2. Degree completion check
  if (rule.degreeRequired) {
    if (!info.degreeCompleted) {
      unknown.push('Degree completion status is required.');
    } else if (info.degreeCompleted !== 'completed') {
      failed.push('A completed qualifying degree is required.');
    }
  }

  // 3. Percentage / CGPA check
  if (rule.minPercentage != null) {
    const rawPct =
      info.percentage !== undefined && info.percentage !== null && info.percentage !== ''
        ? Number(info.percentage)
        : info.cgpa !== undefined && info.cgpa !== null && info.cgpa !== ''
        ? Number(info.cgpa) * 9.5
        : null;

    if (rawPct === null || Number.isNaN(rawPct)) {
      unknown.push('Percentage or CGPA is required to verify minimum marks.');
    } else if (rawPct < rule.minPercentage) {
      failed.push(
        `Score (${rawPct.toFixed(1)}%) is below minimum required ${rule.minPercentage}%.`
      );
    }
  }

  // 4. Branch check
  if (Array.isArray(rule.allowedBranches) && rule.allowedBranches.length > 0) {
    if (!info.branch || !String(info.branch).trim()) {
      unknown.push('Academic branch/stream is required.');
    } else if (!branchMatches(info.branch, rule.allowedBranches)) {
      failed.push(
        `Branch "${info.branch}" is not in allowed branches (${rule.allowedBranches.join(', ')}).`
      );
    }
  }

  // 5. Experience check
  if (rule.minExperienceYears != null && rule.minExperienceYears > 0) {
    if (
      info.experienceYears === undefined ||
      info.experienceYears === null ||
      info.experienceYears === ''
    ) {
      unknown.push('Years of experience is required.');
    } else if (Number(info.experienceYears) < rule.minExperienceYears) {
      failed.push(
        `Experience (${info.experienceYears} yrs) is below required ${rule.minExperienceYears} yrs.`
      );
    }
  }

  if (failed.length > 0) {
    return { status: 'NOT_ELIGIBLE', reasons: failed };
  }
  if (unknown.length > 0) {
    return { status: 'CANNOT_DETERMINE', reasons: unknown };
  }
  return {
    status: 'ELIGIBLE',
    reasons: ['Meets all age, degree, percentage, branch, and experience criteria.'],
  };
}
