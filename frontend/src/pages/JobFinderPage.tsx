import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormError } from "@/components/FormError";
import { FormSuccess } from "@/components/FormSuccess";
import { useAuth } from "@/context/use-auth";
import { useUpdateProfileMutation } from "@/features/users/api/user.mutations";
import { useUser } from "@/features/users/hooks/use-user";
import { getApiErrorMessage } from "@/lib/api-error";
import { queryKeys } from "@/lib/query-keys";
import { companyService } from "@/services/company.service";
import { jobFinderService } from "@/services/job-finder.service";
import type {
  JobResult,
  SearchProgress,
  SearchSessionStatus,
} from "@/features/job-finder/job-finder.types";

const activeStatuses: SearchSessionStatus[] = [
  "QUEUED",
  "RUNNING",
  "RETRYING",
  "PROCESSING",
];

const statusLabels: Record<SearchSessionStatus, string> = {
  QUEUED: "Queued",
  RUNNING: "Searching company job boards",
  RETRYING: "Retrying search",
  PROCESSING: "Matching and saving jobs",
  COMPLETED: "Search complete",
  PARTIAL: "Search complete with some skipped sources",
  FAILED: "Search failed",
  CANCELLED: "Search cancelled",
};

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString();
}

export function JobFinderPage() {
  const queryClient = useQueryClient();
  const auth = useAuth();
  const {
    user,
    isLoading: isProfileLoading,
    isError: isProfileError,
  } = useUser();
  const updateProfile = useUpdateProfileMutation();
  const [sessionId, setSessionId] = useState("");
  const [liveProgress, setLiveProgress] = useState<SearchProgress | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<JobResult | null>(null);
  const [selectedCompanyDomains, setSelectedCompanyDomains] = useState<
    string[]
  >([]);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);

  const companySources = useQuery({
    queryKey: queryKeys.companies.available(),
    queryFn: companyService.listAvailable,
  });

  const currentSession = useQuery({
    queryKey: queryKeys.jobFinder.current(),
    queryFn: jobFinderService.getCurrentSession,
  });

  const history = useQuery({
    queryKey: queryKeys.jobFinder.history(),
    queryFn: jobFinderService.getHistory,
  });

  const progress = useQuery({
    queryKey: queryKeys.jobFinder.progress(sessionId),
    queryFn: () => jobFinderService.getProgress(sessionId),
    enabled: Boolean(sessionId),
  });

  useEffect(() => {
    if (!sessionId && currentSession.data?._id) {
      setSessionId(currentSession.data._id);
    }
  }, [currentSession.data, sessionId]);

  useEffect(() => {
    setSelectedCompanyDomains(
      user?.careerProfile?.preferredCompanyDomains || [],
    );
  }, [user]);

  useEffect(() => {
    if (!sessionId) return;
    const controller = new AbortController();
    jobFinderService
      .streamProgress(sessionId, controller.signal, (nextProgress) => {
        setLiveProgress(nextProgress);
        queryClient.setQueryData(
          queryKeys.jobFinder.progress(sessionId),
          nextProgress,
        );
        void queryClient.invalidateQueries({
          queryKey: queryKeys.jobFinder.session(sessionId),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.jobFinder.current(),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.jobFinder.history(),
        });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setStreamError(
            error instanceof Error
              ? error.message
              : "Live progress connection failed.",
          );
        }
      });
    return () => controller.abort();
  }, [queryClient, sessionId]);

  const searchResults = useQuery({
    queryKey: queryKeys.jobFinder.session(sessionId),
    queryFn: () => jobFinderService.getResults(sessionId),
    enabled: Boolean(sessionId),
  });

  const startSearch = useMutation({
    mutationFn: jobFinderService.startSearch,
    onSuccess: async (result) => {
      setSessionId(result.sessionId);
      setLiveProgress(null);
      setStreamError(null);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.jobFinder.current(),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.jobFinder.history(),
        }),
      ]);
    },
  });

  const cancelSearch = useMutation({
    mutationFn: () => jobFinderService.cancelSearch(sessionId),
    onSuccess: async (updatedSession) => {
      setLiveProgress((current) =>
        current ? { ...current, session: updatedSession } : current,
      );
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.jobFinder.progress(sessionId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.jobFinder.current(),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.jobFinder.history(),
        }),
      ]);
    },
  });

  const session =
    liveProgress?.session ??
    progress.data?.session ??
    searchResults.data?.session ??
    currentSession.data ??
    null;
  const isActive = session ? activeStatuses.includes(session.status) : false;
  const roleCount =
    user?.careerProfile?.preferredJobRoles?.filter(Boolean).length ?? 0;
  const hasJobRole = Boolean(
    roleCount ||
    user?.careerProfile?.jobRole?.trim() ||
    user?.currentDesignation?.trim(),
  );
  const categories = user?.careerProfile?.preferredCompanyCategories ?? [];
  const preferredCompanyDomains =
    user?.careerProfile?.preferredCompanyDomains ?? [];
  const enabledCompanies = companySources.data ?? [];
  const availableCompanies = enabledCompanies.filter(
    (company) =>
      !selectedCompanyDomains.some(
        (domain) => domain.toLowerCase() === company.domain.toLowerCase(),
      ),
  );
  const domainsNeedSync =
    JSON.stringify(selectedCompanyDomains) !==
    JSON.stringify(preferredCompanyDomains);

  function syncCompanyDomains() {
    if (!user) return;
    setSyncSuccess(null);
    updateProfile.mutate(
      {
        careerProfile: {
          ...user.careerProfile,
          preferredCompanyDomains: selectedCompanyDomains,
        },
      },
      {
        onSuccess: async (result) => {
          auth.setUser(result.user);
          setSelectedCompanyDomains(
            result.user.careerProfile?.preferredCompanyDomains || [],
          );
          await queryClient.invalidateQueries({
            queryKey: queryKeys.users.me(),
          });
          setSyncSuccess("Company domains synced with your profile.");
        },
      },
    );
  }

  function changeCompanyDomainSelection(domains: string[]) {
    setSelectedCompanyDomains(domains);
    setSyncSuccess(null);
    updateProfile.reset();
  }

  function triggerSearch() {
    if (
      !window.confirm(
        "Start a live job search using your saved profile? This runs the configured Apify scraper and may incur usage charges.",
      )
    ) {
      return;
    }
    setSyncSuccess(null);
    startSearch.mutate();
  }

  return (
    <div className="job-finder-page">
      <section className="profile-card">
        <div className="profile-card-header">
          <div>
            <h1>Job Finder</h1>
            <p className="empty-text">
              Search configured company career boards using your saved roles,
              skills, locations, and company preferences.
            </p>
          </div>
        </div>
        <FormError
          message={
            isProfileError
              ? "Could not load your profile."
              : currentSession.error
                ? getApiErrorMessage(
                    currentSession.error,
                    "Could not load your latest search.",
                  )
                : startSearch.error
                  ? getApiErrorMessage(
                      startSearch.error,
                      "Could not start the job search.",
                    )
                  : searchResults.error
                    ? getApiErrorMessage(
                        searchResults.error,
                        "Could not load search results.",
                      )
                    : cancelSearch.error
                      ? getApiErrorMessage(
                          cancelSearch.error,
                          "Could not cancel the search.",
                        )
                      : updateProfile.error
                        ? getApiErrorMessage(
                            updateProfile.error,
                            "Could not sync company domains with your profile.",
                          )
                      : null
          }
        />
        {companySources.isError ? (
          <FormError
            message={getApiErrorMessage(
              companySources.error,
              "Could not load available companies.",
            )}
          />
        ) : null}
        <FormError message={streamError} />
        <FormSuccess
          message={
            syncSuccess ||
            (startSearch.data?.reused
              ? "An active search already exists. Showing its progress."
              : null)
          }
        />

        {isProfileLoading ? <p>Loading your profile...</p> : null}
        {!isProfileLoading && user ? (
          <div className="job-finder-profile-summary">
            <p>
              <strong>Roles:</strong>{" "}
              {user.careerProfile?.preferredJobRoles?.join(", ") ||
                user.careerProfile?.jobRole ||
                user.currentDesignation ||
                "Not set"}
            </p>
            <p>
              <strong>Locations:</strong>{" "}
              {user.careerProfile?.preferredLocations?.join(", ") ||
                user.currentCity ||
                "Any"}
            </p>
            <p>
              <strong>Company categories:</strong>{" "}
              {categories.length ? categories.join(", ") : "Not set"}
            </p>
            <p>
              <strong>Company domains:</strong>{" "}
              {preferredCompanyDomains.length
                ? preferredCompanyDomains.join(", ")
                : "Use all enabled sources in selected categories"}
            </p>
            <Link to="/profile#career">
              Update roles, locations, and categories on your profile
            </Link>
          </div>
        ) : null}

        <section className="job-finder-company-picker">
          <div>
            <h2>Company domains</h2>
            <p className="empty-text">
              Choose enabled companies from the company registry, then sync
              your selection with your profile before searching.
            </p>
          </div>
          <label>
            Add a company
            <select
              aria-label="Add a company domain"
              value=""
              disabled={
                companySources.isLoading ||
                companySources.isError ||
                availableCompanies.length === 0 ||
                selectedCompanyDomains.length >= 20
              }
              onChange={(event) => {
                const domain = event.currentTarget.value;
                if (domain) {
                  changeCompanyDomainSelection([
                    ...selectedCompanyDomains,
                    domain,
                  ]);
                }
              }}
            >
              <option value="">
                {companySources.isLoading
                  ? "Loading companies..."
                  : availableCompanies.length
                    ? "Select a company"
                    : selectedCompanyDomains.length >= 20
                      ? "Maximum of 20 companies selected"
                      : "No more enabled companies"}
              </option>
              {availableCompanies.map((company) => (
                <option key={company._id} value={company.domain}>
                  {company.companyName} ({company.domain})
                </option>
              ))}
            </select>
          </label>
          {selectedCompanyDomains.length ? (
            <div className="job-finder-selected-domains">
              {selectedCompanyDomains.map((domain) => (
                <span className="tag-chip" key={domain}>
                  {domain}
                  <button
                    type="button"
                    aria-label={`Remove ${domain}`}
                    onClick={() =>
                      changeCompanyDomainSelection(
                        selectedCompanyDomains.filter(
                          (selected) => selected !== domain,
                        ),
                      )
                    }
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="empty-text">
              No specific domains selected; searches use your company
              categories.
            </p>
          )}
          <div className="job-finder-domain-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={syncCompanyDomains}
              disabled={!domainsNeedSync || updateProfile.isPending || !user}
            >
              {updateProfile.isPending
                ? "Syncing..."
                : "Sync with profile"}
            </button>
            {companySources.isError ? (
              <button
                type="button"
                className="secondary-button"
                onClick={() => void companySources.refetch()}
                disabled={companySources.isFetching}
              >
                {companySources.isFetching ? "Retrying..." : "Retry company list"}
              </button>
            ) : null}
          </div>
          {domainsNeedSync ? (
            <p className="empty-text">
              Save this selection to your profile before starting a search.
            </p>
          ) : null}
        </section>

        <section className="profile-card">
          <div className="profile-card-header">
            <h2>Search history</h2>
            <button
              className="secondary-button"
              type="button"
              onClick={() => void history.refetch()}
              disabled={history.isFetching}
            >
              {history.isFetching ? "Refreshing..." : "Refresh"}
            </button>
          </div>
          {history.isError ? (
            <FormError
              message={getApiErrorMessage(
                history.error,
                "Could not load search history.",
              )}
            />
          ) : null}
          {!history.data?.length ? (
            <p className="empty-text">
              Your previous searches will appear here.
            </p>
          ) : (
            <div className="job-finder-history">
              {history.data.map((item) => (
                <button
                  className="secondary-button"
                  type="button"
                  key={item._id}
                  onClick={() => {
                    setSessionId(item._id);
                    setLiveProgress(null);
                    setStreamError(null);
                  }}
                >
                  {formatDate(item.createdAt) || "Search"} ·{" "}
                  {statusLabels[item.status]} · {item.totals.jobsMatched} jobs
                </button>
              ))}
            </div>
          )}
        </section>

        {!hasJobRole ||
        (categories.length === 0 && preferredCompanyDomains.length === 0) ? (
          <div className="alert alert-error" role="status">
            Add at least one job role and a company category or company domain
            in your career profile before searching.{" "}
            <Link to="/profile#career">Update career profile</Link>
          </div>
        ) : null}

        <div className="admin-form-actions">
          <button
            className="primary-button"
            type="button"
            onClick={triggerSearch}
            disabled={
              !hasJobRole ||
              (categories.length === 0 && preferredCompanyDomains.length === 0) ||
              domainsNeedSync ||
              isActive ||
              startSearch.isPending
            }
          >
            {startSearch.isPending
              ? "Queueing search..."
              : isActive
                ? "Search in progress..."
                : "Start fresh session"}
          </button>
          <span className="empty-text">
            {session && !isActive
              ? "A new search creates a fresh session using your saved profile. Previous sessions remain in history."
              : "Search runs in the background. Apify usage charges may apply."}
          </span>
        </div>
      </section>

      {session ? (
        <section className="profile-card">
          <div className="profile-card-header">
            <div>
              <h2>{statusLabels[session.status]}</h2>
              <p className="empty-text">
                {session.totals.companiesSelected} companies selected ·{" "}
                {session.totals.actorsStarted} actor runs ·{" "}
                {session.totals.jobsMatched} matching jobs
              </p>
              <p className="empty-text">
                Search preferences are frozen for this session. Start a new
                search to use updated profile preferences.
              </p>
            </div>
            {session.completedAt ? (
              <span>Completed {formatDate(session.completedAt)}</span>
            ) : null}
          </div>
          {session.warnings.map((warning) => (
            <p className="alert alert-error" role="status" key={warning}>
              {warning}
            </p>
          ))}
          {isActive ? (
            <div className="job-finder-live-progress" aria-live="polite">
              <p>
                Search session <code>{session._id}</code>
              </p>
              <p>
                Started {formatDate(session.startedAt) || "Waiting for worker"}{" "}
                · {session.totals.jobsProcessed} processed ·{" "}
                {session.totals.duplicateJobsRemoved} duplicates removed ·{" "}
                {session.totals.jobsRejected} not matched
              </p>
              <button
                className="secondary-button"
                type="button"
                onClick={() => cancelSearch.mutate()}
                disabled={cancelSearch.isPending}
              >
                {cancelSearch.isPending ? "Cancelling..." : "Cancel search"}
              </button>
            </div>
          ) : null}
          {session.lastError ? (
            <p className="alert alert-error" role="status">
              {session.lastError}
            </p>
          ) : null}
          {session.actorRuns.length ? (
            <div className="job-finder-actor-runs">
              <h3>Actor and company progress</h3>
              {session.actorRuns.map((run, index) => (
                <article
                  className="job-result-card"
                  key={`${run.actorKey}-${run.attempt}-${index}`}
                >
                  <strong>
                    {run.actorKey} · attempt {run.attempt} · {run.status}
                  </strong>
                  <p>
                    Companies: {run.companiesInput.join(", ") || "Not recorded"}
                  </p>
                  {run.runId ? <p>Apify run: {run.runId}</p> : null}
                  {run.datasetId ? <p>Dataset: {run.datasetId}</p> : null}
                  {run.error ? (
                    <p className="alert alert-error">{run.error}</p>
                  ) : null}
                </article>
              ))}
            </div>
          ) : null}
          {session.status === "FAILED" ? (
            <p className="empty-text">
              Check your profile preferences and company registry, then try
              again.
            </p>
          ) : null}
        </section>
      ) : null}

      {searchResults.data ? (
        <section className="profile-card">
          <div className="profile-card-header">
            <h2>Matching jobs ({searchResults.data.jobs.length})</h2>
            <button
              className="secondary-button"
              type="button"
              onClick={() => void searchResults.refetch()}
              disabled={searchResults.isFetching}
            >
              {searchResults.isFetching ? "Refreshing..." : "Refresh"}
            </button>
          </div>
          {!searchResults.data.jobs.length ? (
            <p className="empty-text">
              {isActive
                ? "Jobs will appear here as the search completes."
                : "No matching jobs were found in this search."}
            </p>
          ) : (
            <div className="job-result-list">
              {searchResults.data.jobs.map((job) => (
                <button
                  className="job-result-card job-result-trigger"
                  key={job._id}
                  type="button"
                  onClick={() => setSelectedJob(job)}
                  aria-label={`View ${job.title} at ${job.company}`}
                >
                  <span className="job-result-heading">
                    <span>
                      <strong className="job-result-title">{job.title}</strong>
                      <span>
                        {job.company} · {job.location || "Location not listed"}
                        {job.isRemote ? " · Remote" : ""}
                      </span>
                    </span>
                    <strong>{job.match.score}% match</strong>
                  </span>
                  {job.employmentType ? (
                    <span>{job.employmentType}</span>
                  ) : null}
                  {job.postedAt ? (
                    <span className="empty-text">
                      Posted {formatDate(job.postedAt)}
                    </span>
                  ) : null}
                  <span className="job-result-hint">
                    Select to view job details
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : null}
      <Dialog
        open={selectedJob !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedJob(null);
        }}
      >
        <DialogContent
          className="job-detail-dialog"
          aria-describedby={undefined}
        >
          {selectedJob ? (
            <>
              <DialogHeader className="job-detail-header">
                <div className="job-detail-title-group">
                  <DialogTitle>{selectedJob.title}</DialogTitle>
                  <p>
                    {selectedJob.company} ·{" "}
                    {selectedJob.location || "Location not listed"}
                    {selectedJob.isRemote ? " · Remote" : ""}
                  </p>
                </div>
                <div className="job-detail-header-actions">
                  <strong>{selectedJob.match.score}% match</strong>
                  <DialogClose asChild>
                    <button
                      type="button"
                      className="dialog-close"
                      aria-label="Close job details"
                    >
                      ×
                    </button>
                  </DialogClose>
                </div>
              </DialogHeader>
              <div className="job-detail-body">
                <div className="job-detail-facts">
                  <div>
                    <span>Employment type</span>
                    <strong>
                      {selectedJob.employmentType || "Not listed"}
                    </strong>
                  </div>
                  <div>
                    <span>Posted</span>
                    <strong>
                      {formatDate(selectedJob.postedAt) || "Date not listed"}
                    </strong>
                  </div>
                  <div>
                    <span>Work arrangement</span>
                    <strong>
                      {selectedJob.isRemote ? "Remote" : "Not listed"}
                    </strong>
                  </div>
                </div>
                <section className="job-detail-match">
                  <h3>Profile match</h3>
                  <p>
                    {selectedJob.match.roleMatch
                      ? "Role preferences matched"
                      : "Role preferences did not match"}
                    {" · "}
                    {selectedJob.match.locationMatch
                      ? "Location matched"
                      : "Location did not match"}
                  </p>
                  {selectedJob.match.matchedSkills.length ? (
                    <div>
                      <strong>Matched skills</strong>
                      <p>{selectedJob.match.matchedSkills.join(", ")}</p>
                    </div>
                  ) : null}
                  {selectedJob.match.missingSkills.length ? (
                    <div>
                      <strong>Other profile skills</strong>
                      <p>{selectedJob.match.missingSkills.join(", ")}</p>
                    </div>
                  ) : null}
                </section>
                <section className="job-detail-description">
                  <h3>Job description</h3>
                  <div>
                    {selectedJob.description || "No description was provided."}
                  </div>
                </section>
                <div className="job-detail-actions">
                  <a
                    className="primary-button"
                    href={selectedJob.applyUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View and apply
                  </a>
                  <DialogClose asChild>
                    <button type="button" className="secondary-button">
                      Close
                    </button>
                  </DialogClose>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
