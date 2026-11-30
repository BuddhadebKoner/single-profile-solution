import { api } from "@/lib/axios";

export interface AdminJobFinderOverview {
  redis: { connected: boolean };
  queue: {
    available: boolean;
    counts?: Record<string, number>;
  };
  workers: Array<{
    workerId: string;
    hostname: string;
    pid: number;
    concurrency: number;
    activeJobs: number | null;
    lastSeenAt: string;
  }>;
  executions: Array<{
    _id: string;
    searchSessionId: string;
    actorKey: string;
    actorName: string;
    actorId: string;
    runId: string | null;
    datasetId: string | null;
    status: string;
    collectedRecords: number;
    processedRecords: number;
    jobsMatched: number;
    retryCount: number;
    usage: Record<string, number | null> | null;
  }>;
  workerLookupAvailable: boolean;
  mongoConnected: boolean;
  actors: Array<{
    actorKey: string;
    actorId: string;
    category: string;
    workerSupported: boolean;
    enabled: boolean;
  }>;
  refreshIntervalMs: number;
}

export interface AdminSearchSession {
  _id: string;
  profileId: string;
  status: string;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  queueJobId: string | null;
  retryCount: number;
  lastError: string | null;
  totals: {
    companiesSelected: number;
    actorsStarted: number;
    jobsCollected: number;
    jobsProcessed: number;
    jobsMatched: number;
    jobsRejected: number;
    duplicateJobsRemoved: number;
  };
}

export const jobFinderAdminService = {
  getOverview() {
    return api
      .get<AdminJobFinderOverview>("/api/admin/job-finder/overview")
      .then((response) => response.data);
  },
  getSessions() {
    return api
      .get<{ sessions: AdminSearchSession[] }>("/api/admin/job-finder/sessions")
      .then((response) => response.data.sessions);
  },
  getErrors() {
    return api
      .get("/api/admin/job-finder/errors")
      .then((response) => response.data);
  },
  getUsage() {
    return api
      .get("/api/admin/job-finder/usage")
      .then((response) => response.data);
  },
  getAuditLogs() {
    return api
      .get<{ logs: Array<Record<string, unknown>> }>(
        "/api/admin/job-finder/audit-logs",
      )
      .then((response) => response.data.logs);
  },
  pauseQueue() {
    return api.post("/api/admin/job-finder/queue/pause");
  },
  resumeQueue() {
    return api.post("/api/admin/job-finder/queue/resume");
  },
  retrySession(sessionId: string) {
    return api.post(
      `/api/admin/job-finder/sessions/${encodeURIComponent(sessionId)}/retry`,
    );
  },
  cancelSession(sessionId: string) {
    return api.post(
      `/api/admin/job-finder/sessions/${encodeURIComponent(sessionId)}/cancel`,
    );
  },
  setActorEnabled(actorKey: string, enabled: boolean) {
    return api.patch(
      `/api/admin/job-finder/actors/${encodeURIComponent(actorKey)}`,
      { enabled },
    );
  },
};
