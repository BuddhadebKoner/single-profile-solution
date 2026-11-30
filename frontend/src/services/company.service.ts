import { api } from "@/lib/axios";
import type {
  CompanyInput,
  CompanySource,
  ActorRun,
  ActorRunExecutionResult,
  DetectAtsInput,
  RunAtsActorInput,
} from "@/features/companies/types/company.types";

interface CompanyListResponse {
  companies: CompanySource[];
}

interface AvailableCompany {
  _id: string;
  companyName: string;
  domain: string;
}

interface AvailableCompanyListResponse {
  companies: AvailableCompany[];
}

interface CompanyResponse {
  company: CompanySource;
}

export const companyService = {
  getAdminAccess() {
    return api
      .get<{ isAdmin: boolean }>("/companies/access")
      .then((response) => response.data);
  },
  list() {
    return api
      .get<CompanyListResponse>("/companies")
      .then((response) => response.data.companies);
  },
  listAvailable() {
    return api
      .get<AvailableCompanyListResponse>("/companies/available")
      .then((response) => response.data.companies);
  },
  create(input: CompanyInput) {
    return api
      .post<CompanyResponse>("/companies", input)
      .then((response) => response.data.company);
  },
  update(id: string, input: Partial<CompanyInput>) {
    return api
      .patch<CompanyResponse>(`/companies/${encodeURIComponent(id)}`, input)
      .then((response) => response.data.company);
  },
  remove(id: string) {
    return api.delete(`/companies/${encodeURIComponent(id)}`);
  },
  detectAts(input: DetectAtsInput) {
    return api
      .post<CompanyResponse>("/companies/detect-ats", input, {
        timeout: 130_000,
      })
      .then((response) => response.data.company);
  },
  runAtsActor(input: RunAtsActorInput) {
    return api
      .post<ActorRunExecutionResult>("/companies/actor-inputs/run", input, {
        timeout: 150_000,
      })
      .then((response) => response.data);
  },
  getActorRuns() {
    return api
      .get<{ runs: ActorRun[] }>("/companies/actor-inputs")
      .then((response) => response.data.runs);
  },
};
