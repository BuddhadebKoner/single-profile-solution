function strings(value) {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .filter((item) => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    ),
  ];
}

export function profileFilters(profileSnapshot = {}) {
  const careerProfile = profileSnapshot.careerProfile ?? profileSnapshot;
  const titleKeywords = strings(
    careerProfile.preferredJobRoles ?? careerProfile.preferredRoles
  );
  const locationKeywords = strings(
    careerProfile.preferredLocations ?? profileSnapshot.preferredLocations
  );
  return {
    ...(titleKeywords.length ? { titleKeywords } : {}),
    ...(locationKeywords.length ? { locationKeywords } : {}),
    ...(typeof profileSnapshot.remoteOnly === "boolean"
      ? { remoteOnly: profileSnapshot.remoteOnly }
      : {}),
  };
}
