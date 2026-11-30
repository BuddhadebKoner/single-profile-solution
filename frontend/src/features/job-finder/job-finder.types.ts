export type SearchSessionStatus =
  | "QUEUED"
  | "RUNNING"
  | "RETRYING"
  | "PROCESSING"
  | "COMPLETED"
  | "PARTIAL"
  | "FAILED"
  | "CANCELLED";

export interface JobMatch {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  locationMatch: boolean;
  roleMatch: boolean;
}

export interface JobResult {
  _id: string;
  externalId: string;
  company: string;
  title: string;
  description: string | null;
  location: string;
  isRemote: boolean;
  applyUrl: string;
  employmentType: string | null;
  postedAt: string | null;
  match: JobMatch;
  status: "ACTIVE" | "SAVED" | "DISMISSED" | "EXPIRED";
}

export interface SearchSession {
  _id: string;
  status: SearchSessionStatus;
  companiesSelected: string[];
  actorRuns: ActorRun[];
  warnings: string[];
  lastError: string | null;
  retryCount: number;
  totals: {
    companiesSelected: number;
    actorsStarted: number;
    jobsCollected: number;
    jobsProcessed: number;
    jobsMatched: number;
    jobsRejected: number;
    duplicateJobsRemoved: number;
  };
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface ActorRun {
  attempt: number;
  actorKey: string;
  actorId: string;
  runId: string | null;
  datasetId: string | null;
  status: string;
  companiesInput: string[];
  startedAt: string | null;
  completedAt: string | null;
  error: string | null;
}

export interface ActorExecution {
  _id: string;
  actorKey: string;
  actorName: string;
  actorId: string;
  runId: string | null;
  datasetId: string | null;
  status: string;
  companiesInput: string[];
  attempts: Array<{
    attempt: number;
    runId: string | null;
    datasetId: string | null;
    status: string;
    startedAt: string | null;
    completedAt: string | null;
    error: string | null;
  }>;
  collectedRecords: number;
  processedRecords: number;
  duplicateJobsRemoved: number;
  jobsMatched: number;
  jobsRejected: number;
  errorDetails: string[];
  usage: Record<string, number | null> | null;
}

export interface SearchProgress {
  session: SearchSession;
  actorExecutions: ActorExecution[];
}

export interface SearchResultsResponse {
  session: SearchSession;
  jobs: JobResult[];
}
