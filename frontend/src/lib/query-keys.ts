export const queryKeys = {
  auth: {
    all: ["auth"] as const,
  },
  users: {
    all: ["users"] as const,
    me: () => ["users", "me"] as const,
  },
  companies: {
    all: ["companies"] as const,
    available: () => ["companies", "available"] as const,
    adminAccess: () => ["companies", "admin-access"] as const,
    actorRuns: () => ["companies", "actor-runs"] as const,
  },
  jobFinder: {
    current: () => ["job-finder", "current"] as const,
    history: () => ["job-finder", "history"] as const,
    progress: (sessionId: string) =>
      ["job-finder", "progress", sessionId] as const,
    session: (sessionId: string) =>
      ["job-finder", "session", sessionId] as const,
  },
};
