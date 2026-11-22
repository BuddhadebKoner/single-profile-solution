export const queryKeys = {
  auth: {
    all: ["auth"] as const,
  },
  users: {
    all: ["users"] as const,
    me: () => ["users", "me"] as const,
  },
};