export type CompanyCategory =
  | "software"
  | "fintech"
  | "ecommerce"
  | "ai-ml"
  | "semiconductor"
  | "saas"
  | "startup"
  | "enterprise"
  | "product"
  | "consulting";

export type AtsPlatform =
  | "workday"
  | "greenhouse"
  | "lever"
  | "ashby"
  | "icims"
  | "adp"
  | "rippling"
  | "oracle"
  | "workable"
  | "teamtailor";

export interface CompanySource {
  _id: string;
  companyName: string;
  domain: string;
  atsPlatform: AtsPlatform;
  boardUrl: string;
  categories: CompanyCategory[];
  enabled: boolean;
  lastTestedAt: string | null;
  lastSuccessfulRunAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyInput {
  companyName: string;
  domain: string;
  atsPlatform: AtsPlatform;
  boardUrl: string;
  categories: CompanyCategory[];
  enabled: boolean;
}

export interface DetectAtsInput {
  domain: string;
  companyName?: string;
  categories?: CompanyCategory[];
}

export interface ActorRun {
  _id: string;
  actorKey: "ats";
  actorId: string;
  companyNames: string[];
  input: Record<string, unknown>;
  itemCount: number;
  rawItems: Record<string, unknown>[];
  createdAt: string;
}

export interface ActorRunExecutionResult {
  run: ActorRun;
  sessionId: string;
  matchedCount: number;
  rejectedCount: number;
  minimumMatchScore: number;
}

export interface RunAtsActorInput {
  companyId: string;
  profileSnapshot: {
    preferredRoles: string[];
    preferredLocations: string[];
    remoteOnly?: boolean;
  };
}
