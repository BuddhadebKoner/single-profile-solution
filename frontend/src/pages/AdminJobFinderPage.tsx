import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { FormError } from "@/components/FormError";
import { companyService } from "@/services/company.service";
import { getApiErrorMessage } from "@/lib/api-error";
import {
  jobFinderAdminService,
  type AdminSearchSession,
} from "@/services/job-finder-admin.service";
import { queryKeys } from "@/lib/query-keys";

const monitorKeys = {
  overview: ["admin-job-finder", "overview"] as const,
  sessions: ["admin-job-finder", "sessions"] as const,
  errors: ["admin-job-finder", "errors"] as const,
  usage: ["admin-job-finder", "usage"] as const,
  audit: ["admin-job-finder", "audit"] as const,
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString();
}

export function AdminJobFinderPage() {
  const queryClient = useQueryClient();
  const access = useQuery({
    queryKey: queryKeys.companies.adminAccess(),
    queryFn: companyService.getAdminAccess,
  });
  const overview = useQuery({
    queryKey: monitorKeys.overview,
    queryFn: jobFinderAdminService.getOverview,
    enabled: access.data?.isAdmin === true,
    refetchInterval: (query) => query.state.data?.refreshIntervalMs ?? 5000,
  });
  const sessions = useQuery({
    queryKey: monitorKeys.sessions,
    queryFn: jobFinderAdminService.getSessions,
    enabled: access.data?.isAdmin === true,
    refetchInterval: 5000,
  });
  const errors = useQuery({
    queryKey: monitorKeys.errors,
    queryFn: jobFinderAdminService.getErrors,
    enabled: access.data?.isAdmin === true,
    refetchInterval: 10_000,
  });
  const usage = useQuery({
    queryKey: monitorKeys.usage,
    queryFn: jobFinderAdminService.getUsage,
    enabled: access.data?.isAdmin === true,
    refetchInterval: 30_000,
  });
  const audit = useQuery({
    queryKey: monitorKeys.audit,
    queryFn: jobFinderAdminService.getAuditLogs,
    enabled: access.data?.isAdmin === true,
    refetchInterval: 15_000,
  });

  async function refreshMonitoring() {
    await Promise.all(
      Object.values(monitorKeys).map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
  }

  const queueAction = useMutation({
    mutationFn: (action: "pause" | "resume") =>
      action === "pause"
        ? jobFinderAdminService.pauseQueue()
        : jobFinderAdminService.resumeQueue(),
    onSuccess: refreshMonitoring,
  });
  const sessionAction = useMutation({
    mutationFn: ({
      session,
      action,
    }: {
      session: AdminSearchSession;
      action: "retry" | "cancel";
    }) =>
      action === "retry"
        ? jobFinderAdminService.retrySession(session._id)
        : jobFinderAdminService.cancelSession(session._id),
    onSuccess: refreshMonitoring,
  });
  const actorAction = useMutation({
    mutationFn: ({
      actorKey,
      enabled,
    }: {
      actorKey: string;
      enabled: boolean;
    }) => jobFinderAdminService.setActorEnabled(actorKey, enabled),
    onSuccess: refreshMonitoring,
  });

  if (access.isPending) return <p>Checking admin access...</p>;
  if (access.isError) {
    return (
      <FormError
        message={getApiErrorMessage(
          access.error,
          "Admin access could not be checked.",
        )}
      />
    );
  }
  if (!access.data?.isAdmin) {
    return (
      <section className="profile-card">
        <h1>Admin access required</h1>
        <Link to="/profile">Return to profile</Link>
      </section>
    );
  }

  const counts = overview.data?.queue.counts;
  const overviewError =
    overview.error ?? sessions.error ?? errors.error ?? usage.error;

  return (
    <div className="admin-page">
      <section className="profile-card">
        <div className="profile-card-header">
          <div>
            <h1>Job Finder monitoring</h1>
            <p className="empty-text">
              Queue, worker, Apify execution, usage, and retry status.
            </p>
          </div>
          <button
            className="secondary-button"
            type="button"
            onClick={() => void refreshMonitoring()}
          >
            Refresh
          </button>
        </div>
        <FormError
          message={
            overviewError
              ? getApiErrorMessage(
                  overviewError,
                  "Could not load Job Finder monitoring data.",
                )
              : queueAction.error
                ? getApiErrorMessage(queueAction.error, "Queue action failed.")
                : sessionAction.error
                  ? getApiErrorMessage(
                      sessionAction.error,
                      "Session action failed.",
                    )
                  : actorAction.error
                    ? getApiErrorMessage(
                        actorAction.error,
                        "Actor setting failed.",
                      )
                    : null
          }
        />
        <div className="job-finder-monitor-grid">
          <p>
            Redis:{" "}
            <strong>
              {overview.data?.redis.connected ? "Connected" : "Unavailable"}
            </strong>
          </p>
          <p>
            MongoDB:{" "}
            <strong>
              {overview.data?.mongoConnected ? "Connected" : "Unavailable"}
            </strong>
          </p>
          <p>
            Workers: <strong>{overview.data?.workers.length ?? "—"}</strong>
          </p>
          <p>
            Waiting: <strong>{counts?.waiting ?? "—"}</strong>
          </p>
          <p>
            Active: <strong>{counts?.active ?? "—"}</strong>
          </p>
          <p>
            Delayed: <strong>{counts?.delayed ?? "—"}</strong>
          </p>
          <p>
            Completed: <strong>{counts?.completed ?? "—"}</strong>
          </p>
          <p>
            Failed: <strong>{counts?.failed ?? "—"}</strong>
          </p>
        </div>
        <div className="admin-form-actions">
          <button
            className="secondary-button"
            type="button"
            onClick={() =>
              queueAction.mutate(counts?.paused ? "resume" : "pause")
            }
            disabled={!overview.data?.queue.available || queueAction.isPending}
          >
            {counts?.paused ? "Resume queue" : "Pause queue"}
          </button>
        </div>
      </section>

      <section className="profile-card">
        <h2>Workers</h2>
        {!overview.data?.workers.length ? (
          <p className="empty-text">
            No worker heartbeat is currently visible.
          </p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-company-table">
              <thead>
                <tr>
                  <th>Worker</th>
                  <th>Host / PID</th>
                  <th>Concurrency</th>
                  <th>Active</th>
                  <th>Last seen</th>
                </tr>
              </thead>
              <tbody>
                {overview.data.workers.map((worker) => (
                  <tr key={worker.workerId}>
                    <td>{worker.workerId}</td>
                    <td>
                      {worker.hostname} / {worker.pid}
                    </td>
                    <td>{worker.concurrency}</td>
                    <td>{worker.activeJobs ?? "—"}</td>
                    <td>{formatDate(worker.lastSeenAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="profile-card">
        <h2>Recent Actor executions</h2>
        {!overview.data?.executions.length ? (
          <p className="empty-text">No Actor executions recorded.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-company-table">
              <thead>
                <tr>
                  <th>Actor / session</th>
                  <th>Status</th>
                  <th>Run / dataset</th>
                  <th>Records</th>
                  <th>Matched</th>
                  <th>Retries / usage</th>
                </tr>
              </thead>
              <tbody>
                {overview.data.executions.map((execution) => (
                  <tr key={execution._id}>
                    <td>
                      <strong>{execution.actorName}</strong>
                      <span>{execution.searchSessionId}</span>
                    </td>
                    <td>{execution.status}</td>
                    <td>
                      {execution.runId || "Run not started"}
                      <span>{execution.datasetId || "No dataset"}</span>
                    </td>
                    <td>
                      {execution.processedRecords} processed /{" "}
                      {execution.collectedRecords} collected
                    </td>
                    <td>{execution.jobsMatched}</td>
                    <td>
                      {execution.retryCount} / $
                      {execution.usage?.usageTotalUsd ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="profile-card">
        <h2>Approved actors</h2>
        <div className="job-finder-actor-runs">
          {overview.data?.actors.map((actor) => (
            <div className="job-finder-monitor-row" key={actor.actorKey}>
              <div>
                <strong>{actor.actorKey}</strong>
                <p className="empty-text">
                  {actor.actorId} · {actor.category}
                  {actor.workerSupported ? "" : " · Not wired into worker"}
                </p>
              </div>
              <button
                className="secondary-button"
                type="button"
                onClick={() =>
                  actorAction.mutate({
                    actorKey: actor.actorKey,
                    enabled: !actor.enabled,
                  })
                }
                disabled={actorAction.isPending || !actor.workerSupported}
              >
                {actor.enabled ? "Disable" : "Enable"}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="profile-card">
        <h2>Search sessions</h2>
        {sessions.data?.length ? (
          <div className="admin-table-wrap">
            <table className="admin-company-table">
              <thead>
                <tr>
                  <th>Session / user</th>
                  <th>Status</th>
                  <th>Jobs</th>
                  <th>Retries</th>
                  <th>Started / completed</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sessions.data.map((session) => (
                  <tr key={session._id}>
                    <td>
                      <strong>{session._id}</strong>
                      <span>{session.profileId}</span>
                    </td>
                    <td>{session.status}</td>
                    <td>
                      {session.totals.jobsMatched} matched /{" "}
                      {session.totals.jobsCollected} collected
                    </td>
                    <td>{session.retryCount}</td>
                    <td>
                      {formatDate(session.startedAt)}
                      <span>{formatDate(session.completedAt)}</span>
                    </td>
                    <td>
                      {["FAILED", "PARTIAL"].includes(session.status) ? (
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() =>
                            sessionAction.mutate({ session, action: "retry" })
                          }
                          disabled={sessionAction.isPending}
                        >
                          Retry
                        </button>
                      ) : null}
                      {["QUEUED", "RUNNING", "RETRYING", "PROCESSING"].includes(
                        session.status,
                      ) ? (
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() =>
                            sessionAction.mutate({ session, action: "cancel" })
                          }
                          disabled={sessionAction.isPending}
                        >
                          Cancel
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty-text">No search sessions found.</p>
        )}
      </section>

      <section className="profile-card">
        <h2>Usage summary</h2>
        {usage.data?.byActor?.length ? (
          <div className="admin-table-wrap">
            <table className="admin-company-table">
              <thead>
                <tr>
                  <th>Actor</th>
                  <th>Executions</th>
                  <th>Collected</th>
                  <th>Matched</th>
                  <th>Compute units</th>
                  <th>Usage USD</th>
                </tr>
              </thead>
              <tbody>
                {usage.data.byActor.map(
                  (item: Record<string, number | string>) => (
                    <tr key={String(item._id)}>
                      <td>{item._id}</td>
                      <td>{item.executions}</td>
                      <td>{item.collectedRecords}</td>
                      <td>{item.jobsMatched}</td>
                      <td>{item.computeUnits}</td>
                      <td>{Number(item.usageUsd).toFixed(4)}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty-text">Usage statistics are not available yet.</p>
        )}
      </section>

      <section className="profile-card">
        <h2>Recent errors</h2>
        {!errors.data?.executions?.length && !errors.data?.sessions?.length ? (
          <p className="empty-text">No recent execution errors.</p>
        ) : (
          <ul className="job-finder-error-list">
            {errors.data?.executions?.map((item: Record<string, unknown>) => (
              <li key={String(item._id)}>
                <strong>
                  {String(item.actorName)} · {String(item.status)}
                </strong>
                <p>{(item.errorDetails as string[]).slice(-1)[0]}</p>
              </li>
            ))}
            {errors.data?.sessions?.map((item: Record<string, unknown>) => (
              <li key={String(item._id)}>
                <strong>Session {String(item._id)}</strong>
                <p>{String(item.lastError)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="profile-card">
        <h2>Admin audit log</h2>
        {!audit.data?.length ? (
          <p className="empty-text">No admin actions recorded.</p>
        ) : (
          <ul className="job-finder-error-list">
            {audit.data.map((entry) => (
              <li key={String(entry._id)}>
                <strong>
                  {String(entry.action)} · {String(entry.entityType)}
                </strong>
                <p>
                  {formatDate(String(entry.createdAt))} ·{" "}
                  {String(entry.entityId)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
