import { type FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { queryKeys } from "@/lib/query-keys";
import { companyService } from "@/services/company.service";
import { getApiErrorMessage } from "@/lib/api-error";
import { FormError } from "@/components/FormError";
import { FormSuccess } from "@/components/FormSuccess";
import { useUser } from "@/features/users/hooks/use-user";
import type {
  AtsPlatform,
  CompanyCategory,
  CompanyInput,
  CompanySource,
} from "@/features/companies/types/company.types";

const categories: CompanyCategory[] = [
  "software",
  "fintech",
  "ecommerce",
  "ai-ml",
  "semiconductor",
  "saas",
  "startup",
  "enterprise",
  "product",
  "consulting",
];

const atsPlatforms: AtsPlatform[] = [
  "workday",
  "greenhouse",
  "lever",
  "ashby",
  "icims",
  "adp",
  "rippling",
  "oracle",
  "workable",
  "teamtailor",
];

const atsScraperPlatforms: AtsPlatform[] = [
  "greenhouse",
  "lever",
  "workday",
  "icims",
  "adp",
  "workable",
  "ashby",
];

const emptyForm: CompanyInput = {
  companyName: "",
  domain: "",
  atsPlatform: "greenhouse",
  boardUrl: "",
  categories: [],
  enabled: true,
};

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString() : "Never";
}

function parseKeywords(value: string) {
  return [
    ...new Set(
      value
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

function uniqueProfileTerms(values: Array<string | undefined>) {
  return [
    ...new Set(
      values
        .filter((value): value is string => Boolean(value?.trim()))
        .map((value) => value.trim()),
    ),
  ];
}

export function AdminPage() {
  const queryClient = useQueryClient();
  const { user: profile, isLoading: isProfileLoading } = useUser();
  const [form, setForm] = useState<CompanyInput>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [preferredRoles, setPreferredRoles] = useState("");
  const [preferredLocations, setPreferredLocations] = useState("");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const access = useQuery({
    queryKey: queryKeys.companies.adminAccess(),
    queryFn: companyService.getAdminAccess,
  });
  const companies = useQuery({
    queryKey: queryKeys.companies.all,
    queryFn: companyService.list,
    enabled: access.data?.isAdmin === true,
  });
  const actorRuns = useQuery({
    queryKey: queryKeys.companies.actorRuns(),
    queryFn: companyService.getActorRuns,
    enabled: access.data?.isAdmin === true,
  });

  const refreshCompanies = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.companies.all });
  };

  const saveCompany = useMutation({
    mutationFn: () =>
      editingId
        ? companyService.update(editingId, form)
        : companyService.create(form),
    onSuccess: async () => {
      await refreshCompanies();
      setForm(emptyForm);
      setEditingId(null);
      setNotice(editingId ? "Company updated." : "Company added.");
    },
  });

  const detectAts = useMutation({
    mutationFn: () =>
      companyService.detectAts({
        domain: form.domain,
        ...(form.companyName.trim()
          ? { companyName: form.companyName.trim() }
          : {}),
        categories: form.categories,
      }),
    onSuccess: async (company) => {
      await refreshCompanies();
      setNotice(`Detected ${company.atsPlatform} for ${company.companyName}.`);
      setForm(emptyForm);
      setEditingId(null);
    },
  });

  const toggleCompany = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      companyService.update(id, { enabled }),
    onSuccess: refreshCompanies,
  });

  const deleteCompany = useMutation({
    mutationFn: companyService.remove,
    onSuccess: async () => {
      await refreshCompanies();
      setNotice("Company deleted.");
    },
  });

  const runAtsActor = useMutation({
    mutationFn: companyService.runAtsActor,
    onSuccess: async (result) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.companies.actorRuns(),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.jobFinder.current(),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.jobFinder.history(),
        }),
      ]);
      setNotice(
        `ATS actor run returned ${result.run.itemCount} records; ${result.matchedCount} matching jobs (score ${result.minimumMatchScore}+) were saved to Job Finder.`,
      );
    },
  });

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    saveCompany.reset();
    detectAts.reset();
  }

  function editCompany(company: CompanySource) {
    setNotice(null);
    setEditingId(company._id);
    setForm({
      companyName: company.companyName,
      domain: company.domain,
      atsPlatform: company.atsPlatform,
      boardUrl: company.boardUrl,
      categories: [...company.categories],
      enabled: company.enabled,
    });
  }

  function syncActorTestFromProfile() {
    if (!profile) return;
    const careerProfile = profile.careerProfile;
    setPreferredRoles(
      uniqueProfileTerms([
        ...(careerProfile?.preferredJobRoles || []),
        careerProfile?.jobRole,
        profile.currentDesignation,
      ]).join(", "),
    );
    setPreferredLocations(
      uniqueProfileTerms([
        ...(careerProfile?.preferredLocations || []),
        profile.currentCity,
      ]).join(", "),
    );
    setRemoteOnly(false);
    setNotice("Copied role and location preferences from your profile.");
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    saveCompany.mutate();
  }

  if (access.isPending) {
    return (
      <section className="profile-card">
        <p>Checking admin access...</p>
      </section>
    );
  }
  if (access.isError) {
    return (
      <section className="profile-card">
        <h1>Admin access unavailable</h1>
        <FormError
          message={getApiErrorMessage(
            access.error,
            "Could not verify admin access.",
          )}
        />
      </section>
    );
  }
  if (!access.data.isAdmin) {
    return (
      <section className="profile-card">
        <h1>Admin access required</h1>
        <p className="empty-text">
          This signed-in account is not listed in the backend ADMIN_EMAILS
          allowlist.
        </p>
        <Link to="/profile">Return to profile</Link>
      </section>
    );
  }

  return (
    <div className="admin-page">
      <section className="profile-card">
        <div className="profile-card-header">
          <div>
            <h1>Company registry</h1>
            <p className="empty-text">
              Manage job sources and inspect their ATS, categories, and test
              history.
            </p>
          </div>
          <strong>{companies.data?.length ?? 0} companies</strong>
        </div>

        <FormSuccess message={notice} />
        <FormError
          message={
            companies.error
              ? getApiErrorMessage(
                  companies.error,
                  "Could not load company sources.",
                )
              : saveCompany.error
                ? getApiErrorMessage(
                    saveCompany.error,
                    "Could not save company.",
                  )
                : detectAts.error
                  ? getApiErrorMessage(detectAts.error, "ATS detection failed.")
                  : toggleCompany.error
                    ? getApiErrorMessage(
                        toggleCompany.error,
                        "Could not update company.",
                      )
                    : deleteCompany.error
                      ? getApiErrorMessage(
                          deleteCompany.error,
                          "Could not delete company.",
                        )
                      : runAtsActor.error
                        ? getApiErrorMessage(
                            runAtsActor.error,
                            "ATS actor run failed.",
                          )
                        : actorRuns.error
                          ? getApiErrorMessage(
                              actorRuns.error,
                              "Could not load actor run history.",
                            )
                          : null
          }
        />
      </section>

      <section className="profile-card">
        <div className="profile-card-header">
          <h2>{editingId ? "Edit company" : "Add a company"}</h2>
          {editingId ? (
            <button
              className="secondary-button"
              type="button"
              onClick={resetForm}
            >
              Cancel edit
            </button>
          ) : null}
        </div>
        <form className="admin-company-form" onSubmit={submitForm}>
          <label>
            Company name
            <input
              value={form.companyName}
              onChange={(event) =>
                setForm({ ...form, companyName: event.target.value })
              }
              placeholder="Company name"
              required={!editingId}
            />
          </label>
          <label>
            Domain
            <input
              value={form.domain}
              onChange={(event) =>
                setForm({ ...form, domain: event.target.value })
              }
              placeholder="example.com"
              required
            />
          </label>
          <label>
            ATS platform
            <select
              value={form.atsPlatform}
              onChange={(event) =>
                setForm({
                  ...form,
                  atsPlatform: event.target.value as AtsPlatform,
                })
              }
            >
              {atsPlatforms.map((platform) => (
                <option key={platform} value={platform}>
                  {platform}
                </option>
              ))}
            </select>
          </label>
          <label>
            Careers board URL
            <input
              type="url"
              value={form.boardUrl}
              onChange={(event) =>
                setForm({ ...form, boardUrl: event.target.value })
              }
              placeholder="https://jobs.example.com"
              required
            />
          </label>
          <fieldset className="admin-category-fieldset">
            <legend>Company categories</legend>
            <div className="admin-category-list">
              {categories.map((category) => (
                <label key={category}>
                  <input
                    type="checkbox"
                    checked={form.categories.includes(category)}
                    onChange={(event) => {
                      const selected = event.target.checked
                        ? [...form.categories, category]
                        : form.categories.filter((item) => item !== category);
                      setForm({ ...form, categories: selected });
                    }}
                  />
                  {category}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="admin-enabled-field">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(event) =>
                setForm({ ...form, enabled: event.target.checked })
              }
            />
            Enabled for job searches
          </label>
          <div className="admin-form-actions">
            <button
              className="primary-button"
              type="submit"
              disabled={saveCompany.isPending}
            >
              {saveCompany.isPending
                ? "Saving..."
                : editingId
                  ? "Save changes"
                  : "Add company"}
            </button>
            {!editingId ? (
              <button
                className="secondary-button"
                type="button"
                disabled={!form.domain.trim() || detectAts.isPending}
                onClick={() => {
                  setNotice(null);
                  detectAts.mutate();
                }}
              >
                {detectAts.isPending
                  ? "Detecting ATS..."
                  : "Detect ATS and add"}
              </button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="profile-card">
        <div className="profile-card-header">
          <h2>All company sources</h2>
          <button
            className="secondary-button"
            type="button"
            onClick={() => void companies.refetch()}
            disabled={companies.isFetching}
          >
            {companies.isFetching ? "Refreshing..." : "Refresh"}
          </button>
        </div>
        {companies.isPending ? <p>Loading company sources...</p> : null}
        {!companies.isPending && !companies.data?.length ? (
          <p className="empty-text">
            No company sources yet. Add one manually or detect its ATS.
          </p>
        ) : null}
        {companies.data?.length ? (
          <div className="admin-table-wrap">
            <table className="admin-company-table">
              <thead>
                <tr>
                  <th>Company / domain</th>
                  <th>ATS</th>
                  <th>Categories</th>
                  <th>Status</th>
                  <th>Last tested</th>
                  <th>Last successful run</th>
                  <th>Record details</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {companies.data.map((company) => (
                  <tr key={company._id}>
                    <td>
                      <strong>{company.companyName}</strong>
                      <span>{company.domain}</span>
                      <a
                        href={company.boardUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Careers board
                      </a>
                    </td>
                    <td>{company.atsPlatform}</td>
                    <td>
                      {company.categories.length
                        ? company.categories.join(", ")
                        : "None"}
                    </td>
                    <td>{company.enabled ? "Enabled" : "Disabled"}</td>
                    <td>{formatDate(company.lastTestedAt)}</td>
                    <td>{formatDate(company.lastSuccessfulRunAt)}</td>
                    <td>
                      <details>
                        <summary>View record</summary>
                        <code>{company._id}</code>
                        <span>Created: {formatDate(company.createdAt)}</span>
                        <span>Updated: {formatDate(company.updatedAt)}</span>
                      </details>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          className="edit-button"
                          type="button"
                          onClick={() => editCompany(company)}
                        >
                          Edit
                        </button>
                        <button
                          className="edit-button"
                          type="button"
                          disabled={toggleCompany.isPending}
                          onClick={() =>
                            toggleCompany.mutate({
                              id: company._id,
                              enabled: !company.enabled,
                            })
                          }
                        >
                          {company.enabled ? "Disable" : "Enable"}
                        </button>
                        <button
                          className="admin-delete-button"
                          type="button"
                          disabled={deleteCompany.isPending}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete ${company.companyName} from the company registry?`,
                              )
                            ) {
                              deleteCompany.mutate(company._id);
                            }
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section className="profile-card">
        <div className="profile-card-header">
          <div>
            <h2>Run ATS scraper test</h2>
            <p className="empty-text">
              Runs the ATS actor on one enabled company, capped at five dataset
              records. Matching jobs with a score of at least five are saved
              to the signed-in profile's Job Finder results. Apify usage
              charges may apply. This run uses the role and location fields
              below, not an earlier search session.
            </p>
          </div>
        </div>
        <form
          className="admin-company-form"
          onSubmit={(event) => {
            event.preventDefault();
            const company = companies.data?.find(
              (item) => item._id === selectedCompanyId,
            );
            if (
              !company ||
              !window.confirm(
                `Run ${company.companyName} through the ATS scraper? This starts a live Apify run and may incur usage charges. Up to five records will be evaluated, and matches scoring at least five will be saved to your Job Finder results.`,
              )
            ) {
              return;
            }
            setNotice(null);
            runAtsActor.mutate({
              companyId: selectedCompanyId,
              profileSnapshot: {
                preferredRoles: parseKeywords(preferredRoles),
                preferredLocations: parseKeywords(preferredLocations),
                remoteOnly,
              },
            });
          }}
        >
          <label>
            Company (one per test run)
            <select
              value={selectedCompanyId}
              onChange={(event) => setSelectedCompanyId(event.target.value)}
              required
            >
              <option value="">Select a supported company</option>
              {companies.data
                ?.filter(
                  (company) =>
                    company.enabled &&
                    atsScraperPlatforms.includes(company.atsPlatform),
                )
                .map((company) => (
                  <option key={company._id} value={company._id}>
                    {company.companyName} ({company.domain})
                  </option>
                ))}
            </select>
          </label>
          <label>
            Preferred job roles (comma or newline separated)
            <input
              value={preferredRoles}
              onChange={(event) => setPreferredRoles(event.target.value)}
              placeholder="Software Engineer, Data Analyst"
            />
          </label>
          <label>
            Preferred locations (comma or newline separated)
            <input
              value={preferredLocations}
              onChange={(event) => setPreferredLocations(event.target.value)}
              placeholder="Remote, Bengaluru"
            />
          </label>
          <label className="admin-enabled-field">
            <input
              type="checkbox"
              checked={remoteOnly}
              onChange={(event) => setRemoteOnly(event.target.checked)}
            />
            Remote roles only
          </label>
          <div className="admin-form-actions">
            <button
              className="secondary-button"
              type="button"
              onClick={syncActorTestFromProfile}
              disabled={!profile || isProfileLoading}
            >
              Sync roles and locations from profile
            </button>
            <button
              className="primary-button"
              type="submit"
              disabled={!selectedCompanyId || runAtsActor.isPending}
            >
              {runAtsActor.isPending
                ? "Waiting for Apify..."
                : "Run ATS actor (max 5 records)"}
            </button>
          </div>
        </form>

        {runAtsActor.data ? (
          <>
            <div className="admin-form-actions">
              <p>
                {runAtsActor.data.matchedCount} jobs matched at score{" "}
                {runAtsActor.data.minimumMatchScore}+ and were saved to this
                profile's Job Finder results.
              </p>
              <Link className="secondary-button" to="/job-finder">
                View Job Finder results
              </Link>
            </div>
            <details className="admin-preview-result" open>
              <summary>
                Raw dataset output — {runAtsActor.data.run.actorId}
              </summary>
              <p>
                {runAtsActor.data.run.itemCount} dataset records returned for{" "}
                {runAtsActor.data.run.companyNames.join(", ")}.
              </p>
              <details>
                <summary>Actor input sent</summary>
                <pre>
                  {JSON.stringify(runAtsActor.data.run.input, null, 2)}
                </pre>
              </details>
              <pre>
                {JSON.stringify(runAtsActor.data.run.rawItems, null, 2)}
              </pre>
            </details>
          </>
        ) : null}

        <div className="profile-card-header admin-preview-history-heading">
          <h2>Recent ATS actor runs</h2>
          <button
            className="secondary-button"
            type="button"
            onClick={() => void actorRuns.refetch()}
            disabled={actorRuns.isFetching}
          >
            {actorRuns.isFetching ? "Refreshing..." : "Refresh"}
          </button>
        </div>
        {actorRuns.isPending ? <p>Loading actor run history...</p> : null}
        {!actorRuns.isPending && !actorRuns.data?.length ? (
          <p className="empty-text">No ATS actor runs have been saved.</p>
        ) : null}
        <div className="admin-input-preview-list">
          {actorRuns.data?.map((run) => (
            <details key={run._id}>
              <summary>
                {run.actorKey} · {run.companyNames.join(", ")} · {run.itemCount}{" "}
                records · {formatDate(run.createdAt)}
              </summary>
              <p>Actor: {run.actorId}</p>
              <details>
                <summary>Actor input sent</summary>
                <pre>{JSON.stringify(run.input, null, 2)}</pre>
              </details>
              <pre>{JSON.stringify(run.rawItems, null, 2)}</pre>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
