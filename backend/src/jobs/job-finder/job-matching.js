export const MINIMUM_MATCH_SCORE = 5;

function normalizeText(value) {
  return value
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .toLowerCase();
}

export function scoreJobMatch(job, preferences) {
  const roles = preferences.preferredJobRoles || [];
  const skills = preferences.keySkills || [];
  const locations = preferences.preferredLocations || [];
  const normalizedTitle = normalizeText(job.title || "");
  const titleTokens = new Set(normalizedTitle.split(" "));
  const roleMatch = roles.some((role) => {
    const normalizedRole = normalizeText(role);
    if (normalizedRole && normalizedTitle.includes(normalizedRole)) return true;
    const roleTokens = [...new Set(normalizedRole.split(" ").filter(Boolean))];
    if (!roleTokens.length) return false;
    const overlap = roleTokens.filter((token) => titleTokens.has(token)).length;
    return overlap / roleTokens.length >= 0.6;
  });
  const searchableText = normalizeText(
    `${job.title || ""} ${job.description || ""}`
  );
  const matchedSkills = skills.filter((skill) =>
    searchableText.includes(normalizeText(skill))
  );
  const missingSkills = skills.filter(
    (skill) => !matchedSkills.includes(skill)
  );
  const locationText = normalizeText(job.location || "");
  const locationMatch =
    locations.length === 0 ||
    job.isRemote === true ||
    locations.some((location) =>
      locationText.includes(normalizeText(location))
    );
  const skillScore =
    skills.length === 0 ? 0 : (matchedSkills.length / skills.length) * 30;

  return {
    score: Math.round(
      (roleMatch ? 50 : 0) + skillScore + (locationMatch ? 20 : 0)
    ),
    matchedSkills,
    missingSkills,
    locationMatch,
    roleMatch,
  };
}

export function isJobMatch(match) {
  return match.score >= MINIMUM_MATCH_SCORE;
}
