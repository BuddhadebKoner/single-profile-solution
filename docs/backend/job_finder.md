# **Apify Actors architecture — Phase 1 implementation plan**

For your first phase, I would build an **Actor orchestration layer** inside your existing Node.js backend.

The objective is not just to call two Apify Actors. It is to create a system that can:

- Select the right Actor for a company or career website.
- Generate the correct input for that Actor.
- Execute multiple Actor runs safely.
- Track every run and its cost.
- Retrieve datasets and normalize different output formats.
- Match collected jobs against the selected user's profile.
- Handle failures, duplicate jobs and expired results.

Your Job Finder will be triggered manually for a selected profile. There will be no continuous scraping scheduler in this phase.

## **1. First architectural decision: don't couple your backend to individual Actors**

Your current examples use two different Actors:

| Actor                              | Purpose                                     | Input style           |
| ---------------------------------- | ------------------------------------------- | --------------------- |
| `glitchbound/ats-jobs-scraper`     | General ATS/company career-board collection | Company names/domains |
| `glitchbound/workday-jobs-scraper` | Workday-specific collection                 | Workday board URLs    |

Each Actor has its own input schema and output behavior. Your backend should hide those differences behind a common interface.

I would use this design:

## **2. Recommended architecture**

I would separate the system into five layers:

1. **Search Orchestrator** — receives the profile-specific search request and controls the workflow.
2. **Actor Registry and Router** — knows which Actors are available and which one should handle each company/board.
3. **Actor Execution Workers** — execute Apify runs asynchronously and manage their lifecycle.
4. **Result Processing Pipeline** — retrieves datasets, normalizes output, deduplicates and matches jobs.
5. **Search Session Manager** — tracks results, errors, expiry and completion.

**Job Finder API**

Profile ID + search preferences + trigger

**Search Orchestrator**

Validate profile · Create session · Prevent duplicate requests

**Actor Registry + Router**

**ATS adapter**

Company names / domains

**Workday adapter**

Workday board URLs

Routing policy selects the appropriate adapter; it should not automatically execute both for the same board.

**BullMQ + Redis**

Actor execution queue · Run tracking · Retry handling

**Apify**

Run Actor · Dataset · Logs · Usage

**Result processor**

Normalize · Deduplicate · Match

**MongoDB**

Search sessions · Actor runs · Profile-specific jobs · Expiry

The API should return a search-session ID immediately. The frontend should read the session status and display progress instead of keeping an HTTP request open while Apify runs.

## **3. Actor selection and routing strategy**

This is the most important part of the Actor architecture.

Your two Actors overlap in coverage. The broader ATS Actor advertises support for Workday as well as several other ATS systems. Therefore, running both against the same NVIDIA board could produce duplicate collection and duplicate cost.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://apify.com\&sz=32)

Apify+1



I would implement an Actor registry rather than hardcoding Actor IDs throughout the backend.

| Registry field | Purpose                 |
| -------------- | ----------------------- |
| `provider`     | Apify                   |
| `actorKey`     | Actor ID                |
| `category`     | ATS / Workday           |
| `inputAdapter` | Input generator         |
| `enabled`      | Enable or disable Actor |
| `priority`     | Routing preference      |
| `maxItems`     | Result limit            |
| `supports`     | Supported ATS platforms |
| `status`       | Operational status      |

Example configuration:

```
const actorRegistry = {
  ats: {
    actorId: "glitchbound/ats-jobs-scraper",
    enabled: true,
    priority: 1,
    adapter: "ats"
  },

  workday: {
    actorId: "glitchbound/workday-jobs-scraper",
    enabled: true,
    priority: 2,
    adapter: "workday"
  }
};
```

These are application configuration examples, not verified runtime capabilities. Keep the actual input schemas versioned and validated against each Actor's current documentation.

### **How the router should decide**

**Company has a known career-board URL?**

Yes → Identify its ATS platform.

**Known Workday board?**

**Yes**

Use the configured Workday route if selected as primary for that board.

**No**

Use the broad ATS route or another supported connector.

**Only one primary route per board**

A fallback is allowed after a genuine failure, with duplicate-result handling.

**My preferred starting configuration:** use the broad ATS Actor as the primary connector for the first POC. Test the dedicated Workday Actor against the same known Workday boards. Promote it to the primary Workday route only if its coverage, quality, reliability or cost is better.

Do not execute the fallback merely because the primary returns zero jobs. Zero can be a valid result.

## **4. The missing piece: company discovery**

There is an important limitation in your profile-wise design.

A profile contains skills and job preferences, but the Actors still need companies or career-board URLs to search.

For example, `companies: ["NVIDIA", "Stripe"]` tells the ATS Actor which companies to inspect. It does not mean "search every company in the world for React developers."

So you need a company source for Phase 1.

I recommend a **Company Registry** that you maintain inside your application.

Example:

```
{
  companyName: "NVIDIA",
  domain: "nvidia.com",

  careerSource: {
    atsPlatform: "workday",
    boardUrl: "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite",
    boardToken: null
  },

  categories: [
    "software",
    "product",
    "semiconductor"
  ],

  enabled: true
}
```

When a profile requests Full Stack Developer jobs, the system selects relevant companies from this registry.

For Phase 1, I would support two company-selection methods:

- **Admin-maintained company pool:** a curated list of companies that the backend can select from.
- **Profile-specific target companies:** optional company names or domains provided as part of the search request.

I would not build automated worldwide company discovery yet. That is a separate feature and a separate data-quality challenge.

## **5. Actor execution lifecycle**

I would use BullMQ for execution and keep Apify API calls inside background workers.

Do not call `actor.call()` directly inside the user's HTTP request handler. The official JavaScript client provides `start()` for starting a run and `waitForFinish()` for waiting separately. `call()` waits for completion, which can take a long time.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.apify.com\&sz=32)

Apify Documentation+1



### **Recommended execution flow**

1. **API receives trigger**

   Validate profile, permissions, preferences and available search budget.
2. **Create search session**

   Store session with `QUEUED` status and a unique request/idempotency key.
3. **Create collection tasks**

   Router groups selected companies by Actor and input limits.
4. **Worker starts Actor**

   Generate Actor input, validate it, call Apify `start()` and save the returned run ID.
5. **Monitor Actor run**

   Use a webhook or controlled polling to detect completion. Save status and error details.
6. **Fetch dataset**

   Retrieve dataset records in pages. Do not assume one `listItems()` call always returns the entire dataset.
7. **Process records**

   Validate, normalize, deduplicate, match and save qualifying jobs.
8. **Complete session**

   Calculate totals, mark the session complete or partially complete, and notify the frontend.

### **Why asynchronous execution matters**

Imagine an Actor takes four minutes to finish.

Your API should respond immediately:

```
{
  "success": true,
  "searchSessionId": "session_123",
  "status": "QUEUED",
  "message": "Job search has been queued"
}
```

The frontend can then request the progress endpoint.

### **Webhook versus polling**

There are two reasonable choices:

| Method        | Benefits                      | Limitations                       |
| ------------- | ----------------------------- | --------------------------------- |
| Polling       | Simple to implement and debug | Repeated API requests             |
| Apify webhook | Event-driven completion       | Requires secure callback handling |

Apify supports run events including `ACTOR.RUN.SUCCEEDED`, `FAILED`, `ABORTED` and `TIMED_OUT`. The webhook provides the run ID, which your backend can use to retrieve the run and its dataset.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.apify.com\&sz=32)

Apify Documentation+1



My recommendation:

- Start with polling in your worker for the initial POC.
- Add webhooks when the Actor orchestration is stable.
- Make both completion mechanisms idempotent so a duplicate event cannot process the same dataset twice.

## **6. Actor input generation**

Never let your frontend directly construct Apify input JSON.

The backend should create the Actor input using the profile and company registry.

### **A. ATS Actor input**

Your supplied example:

```
const input = {
  companies: [
    "stripe.com",
    "NVIDIA",
    "Marriott"
  ],
  maxResultsPerCompany: 100
};
```

The backend should generate something similar, but with profile-derived limits and company selection.

Conceptually:

```
{
  companies: selectedCompanyInputs,

  maxResultsPerCompany: 50,

  // Add only filters supported by the current Actor schema.
  titleKeywords: selectedRoleKeywords,
  locationKeywords: selectedLocationKeywords,

  includeDescription: true
}
```

Do not assume every Actor accepts these exact property names. The ATS Actor's current input schema must be the authority for its adapter. The public listing documents company input, title/location filters and description options.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://apify.com\&sz=32)

Apify+1



### **B. Workday Actor input**

Your supplied example:

```
const input = {
  boards: [
    "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite"
  ],
  maxResultsPerCompany: 300
};
```

The adapter should receive board records from the registry and generate this input.

For example:

```
{
  boards: selectedWorkdayBoardUrls,
  maxResultsPerCompany: 100
}
```

Keep the `boards` property and `maxResultsPerCompany` as defined in your supplied example. Verify the full current schema, including optional filters, before enabling additional properties.

### **Input validation rules**

Before submitting a run:

- Reject empty company and board lists.
- Validate board URLs.
- Remove duplicate company domains and URLs.
- Apply per-run result caps.
- Enforce a maximum company count.
- Validate title and location keyword counts.
- Ensure descriptions are enabled only where needed.
- Reject unsupported or unknown input properties.
- Save the final input JSON for debugging and audit.

**Important:** Store the input that was actually sent to Apify, not just the profile ID. This allows you to reproduce and investigate a search later.

## **7. Handling multiple Actor runs**

Suppose the profile selects 40 companies:

- 25 supported by the broad ATS Actor.
- 15 known Workday boards.

The router groups them into collection tasks.

However, if the broad ATS Actor already handles Workday and is your primary route, those 15 boards should not also be submitted to the dedicated Workday Actor.

I would initially limit execution concurrency to 2 Actor runs per search session, subject to your Apify plan and account limits.

Example:

```
Search Session
     |
     +-- Collection Task 1: ATS Actor
     |
     +-- Collection Task 2: Workday Actor
     |
     +-- Wait for both tasks
              |
              +-- Process successful dataset
              |
              +-- Record failures
              |
              +-- Calculate final session status
```

The session must support partial success. If one Actor fails and the other succeeds, the user should still receive the successful results.

## **8. The data models**

I would create four primary collections for the Actor architecture.

### **A.&#x20;**`jobfinder_search_sessions`

One document per triggered search.

```
{
  profileId: ObjectId(),

  status: "RUNNING",

  triggeredBy: ObjectId(),

  preferencesSnapshot: {},

  totals: {
    companiesSelected: 30,
    actorsStarted: 2,
    jobsCollected: 0,
    jobsMatched: 0,
    jobsRejected: 0
  },

  startedAt: Date,
  completedAt: null,

  expiresAt: Date
}
```

Store a snapshot of the profile preferences so a profile edit during collection does not silently change the search being processed.

### **B.&#x20;**`jobfinder_actor_runs`

One document per actual Apify run.

```
{
  searchSessionId: ObjectId(),

  provider: "APIFY",

  actorId: "glitchbound/ats-jobs-scraper",

  runId: "APIFY_RUN_ID",
  datasetId: "APIFY_DATASET_ID",

  status: "RUNNING",

  inputSnapshot: {},

  stats: {
    itemsCollected: 0,
    itemsProcessed: 0
  },

  usage: {
    totalUsd: null
  },

  startedAt: Date,
  completedAt: null,

  error: null
}
```

The `usage.totalUsd` value should be filled from the actual run metadata when available, not estimated from the number of jobs.

### **C.&#x20;**`jobfinder_jobs`

Store only matched jobs for the selected profile.

```
{
  profileId: ObjectId(),
  searchSessionId: ObjectId(),

  sourceActorRunId: ObjectId(),

  externalId: "source-job-id",
  company: "NVIDIA",
  title: "Software Engineer",

  location: "Bangalore",
  description: "...",

  applyUrl: "...",

  matchScore: 90,

  status: "ACTIVE",

  collectedAt: Date,
  expiresAt: Date
}
```

### **D.&#x20;**`jobfinder_company_sources`

The company registry containing:

- Company identity.
- Domain.
- Career-page URL.
- ATS platform.
- Actor route.
- Board URL or identifier.
- Enabled/disabled status.
- Last tested time.
- Last successful collection time.

This makes your system configurable without changing application code every time you add a company.

## **9. Normalization and duplicate handling**

Different Actors may return different field names and data structures.

Your system must never directly save Actor output as the final application job document.

Build one adapter per Actor:

```
ATS Actor Dataset
        |
        v
ATS Output Adapter
        |
        v
Common Job Schema

Workday Actor Dataset
        |
        v
Workday Output Adapter
        |
        v
Common Job Schema
```

A normalized job should contain:

| Field                     | Purpose                   |
| ------------------------- | ------------------------- |
| `externalId`              | Source's job identifier   |
| `companyName`             | Company                   |
| `title`                   | Job title                 |
| `description`             | Job description           |
| `location`                | Location                  |
| `isRemote`                | Remote status             |
| `employmentType`          | Full-time, contract, etc. |
| `salaryMin` / `salaryMax` | Published salary          |
| `salaryCurrency`          | Currency                  |
| `postedAt`                | Source posting date       |
| `applyUrl`                | Original application URL  |
| `sourceActor`             | Actor that collected it   |
| `sourceBoard`             | Original career board     |
| `collectedAt`             | Collection timestamp      |

### **Deduplication**

Use a layered deduplication key:

1. Same ATS platform + board + external job ID.
2. Canonicalized apply URL.
3. Company + normalized title + location as a fallback.

Do not use the title alone. A company can have several different jobs with the same title.

Also, if the same job arrives from both Actors, select the best record rather than saving two copies.

## **10. Result processing and matching**

Once normalized:

```
Actor Dataset
     |
     v
Schema Validation
     |
     v
Duplicate Detection
     |
     v
Profile Matching
     |
     +-- Match → Save
     |
     +-- No match → Discard
```

For the first phase, I would use a two-stage filter:

**Stage 1 — Eligibility filters**

- Job title relevant to preferred roles.
- Experience within an acceptable range.
- Location or remote compatibility.
- Employment type compatible with preferences.

**Stage 2 — Scoring**

- Skills match.
- Role similarity.
- Experience compatibility.
- Location.
- Salary, where published.

Only matching jobs are persisted.

One useful addition: keep aggregate counts of rejected records and rejection reasons. You do not need to retain every rejected job just to know why a profile received fewer results.

## **11. Expiry and cleanup**

Because your system is on-demand, expiry should be tied to the search session.

My proposed rules:

| Record                | Expiry policy                                         |
| --------------------- | ----------------------------------------------------- |
| Active search session | 30 days                                               |
| Unsaved job result    | 15 days                                               |
| Actor run metadata    | 30 days                                               |
| Saved job reference   | Retain until removed, but revalidate job availability |
| Failed search session | 7 days                                                |

I would add MongoDB TTL indexes for temporary records.

For example:

```
db.jobfinder_jobs.createIndex(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);
```

But don't use TTL as your business-logic status manager. MongoDB TTL deletion is asynchronous. Your application should check `expiresAt` when retrieving jobs and exclude expired results immediately.

Also, keep saved-job records separate from temporary search results. If an unsaved search result expires, it should not accidentally delete a user's saved-job history.

## **12. Backend API design**

I would expose the following endpoints.

| Method | Endpoint                                    | Responsibility                  |
| ------ | ------------------------------------------- | ------------------------------- |
| POST   | `/api/job-finder/search`                    | Trigger profile-specific search |
| GET    | `/api/job-finder/search/:sessionId`         | Get session status and progress |
| GET    | `/api/job-finder/search/:sessionId/jobs`    | Get results                     |
| GET    | `/api/job-finder/search/history/:profileId` | Previous search sessions        |
| POST   | `/api/job-finder/search/:sessionId/cancel`  | Cancel pending work             |
| POST   | `/api/job-finder/jobs/:jobId/save`          | Save a job                      |
| POST   | `/api/job-finder/jobs/:jobId/dismiss`       | Dismiss a job                   |
| GET    | `/api/admin/job-finder/actors`              | View configured Actors          |
| GET    | `/api/admin/job-finder/runs`                | Inspect Actor executions        |
| GET    | `/api/admin/job-finder/companies`           | Manage company registry         |

For the Actor architecture, two additional internal endpoints may be useful:

- `POST /api/webhooks/apify/actor-completed` — receive run completion events.
- `GET /api/admin/job-finder/usage` — inspect Actor costs and usage.

The webhook must validate its origin or secret, verify the run belongs to a known session, and be idempotent. Never trust an arbitrary incoming run ID.

## **13. Suggested folder architecture**

This is how I would organize it in your existing Node.js backend:

```
job-finder/
│
├── config/
│   ├── job-finder.config.js
│   ├── actor-registry.config.js
│   └── actor-limits.config.js
│
├── apify/
│   ├── apify.client.js
│   ├── apify-run.service.js
│   ├── apify-dataset.service.js
│   ├── apify-webhook.controller.js
│   │
│   └── actors/
│       ├── base-actor.adapter.js
│       ├── ats/
│       │   ├── ats.actor.js
│       │   ├── ats.input.js
│       │   └── ats.output.js
│       │
│       └── workday/
│           ├── workday.actor.js
│           ├── workday.input.js
│           └── workday.output.js
│
├── orchestration/
│   ├── search-orchestrator.service.js
│   ├── actor-router.service.js
│   ├── actor-input-builder.service.js
│   ├── actor-execution.service.js
│   ├── actor-status.service.js
│   └── search-session.service.js
│
├── queues/
│   ├── job-finder.queue.js
│   ├── actor-execution.worker.js
│   ├── dataset-processing.worker.js
│   └── queue-events.js
│
├── companies/
│   ├── company.model.js
│   ├── company.service.js
│   ├── company.controller.js
│   └── company-router.service.js
│
├── processing/
│   ├── job-normalizer.service.js
│   ├── job-validator.service.js
│   ├── job-deduplicator.service.js
│   ├── job-matcher.service.js
│   └── job-expiry.service.js
│
├── models/
│   ├── search-session.model.js
│   ├── actor-run.model.js
│   ├── job-result.model.js
│   └── saved-job.model.js
│
├── controllers/
│   ├── search.controller.js
│   ├── results.controller.js
│   └── admin.controller.js
│
├── routes/
│   └── job-finder.routes.js
│
└── tests/
    ├── actor-input.test.js
    ├── actor-router.test.js
    ├── actor-output.test.js
    ├── job-normalizer.test.js
    ├── job-deduplication.test.js
    └── search-lifecycle.test.js
```

You can adjust the naming to match your existing backend conventions. I would keep this as a module, not a new microservice.

## **14. Failure handling and cost protection**

This needs to be designed before production.

| Problem                           | Expected behavior                                      |
| --------------------------------- | ------------------------------------------------------ |
| Invalid Actor input               | Fail that collection task before spending on a run     |
| Apify API unavailable             | Retry with backoff                                     |
| Actor returns FAILED              | Record error; don't process incomplete output          |
| Actor times out                   | Mark task timed out; allow controlled retry            |
| Dataset unavailable               | Retry dataset retrieval separately                     |
| Dataset partially retrieved       | Track offsets and avoid duplicate processing           |
| One Actor succeeds, another fails | Return partial results                                 |
| Duplicate trigger                 | Return existing active session                         |
| Worker crashes                    | Recover pending queue work                             |
| Job has no apply URL              | Reject or flag according to your result-quality policy |

### **Cost guardrails**

I would put these controls in your application:

- Maximum companies per profile search.
- Maximum jobs per company.
- Maximum jobs per Actor run.
- Maximum simultaneous Actor runs.
- Maximum estimated cost per search.
- Maximum total spend per day or month.
- Maximum retry count.
- Description retrieval only when needed.

Save the actual `usageUsd` / total usage value returned by Apify where available. Don't calculate final costs solely from output counts.

The official Apify client already supports retry behavior for transient API errors, including rate limits. Avoid adding aggressive retries on top of it, or you can unintentionally multiply requests.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://github.com\&sz=32)

GitHub+1



## **15. How I would test the Actor architecture**

Before building the entire Job Finder UI, run a controlled POC.

**Actor proof-of-concept test**

**Test companies**

# **20–30**

**Test duration**\
**3–7 days**

**Coverage to test**

- Workday boards.
- Greenhouse boards.
- Lever / Ashby boards.
- Other supported ATS systems.
- A few companies with multiple career sites.

  **Record for each run**
- Actor input.
- Run ID and status.
- Dataset ID.
- Total collected jobs.
- Valid jobs.
- Duplicate jobs.
- Jobs matching the test profile.
- Jobs missing descriptions or apply URLs.
- Actual Apify usage.

### **Important POC comparison**

Run the broad ATS Actor and dedicated Workday Actor against the same 5–10 Workday boards.

Compare:

| Metric         | What you want to learn                                   |
| -------------- | -------------------------------------------------------- |
| Job coverage   | Which Actor returns more valid open roles?               |
| Data quality   | Which returns better descriptions and application links? |
| Reliability    | Which fails less often?                                  |
| Execution time | Which finishes faster?                                   |
| Cost           | Which costs less for equivalent useful results?          |
| Normalization  | How much custom processing is required?                  |

That test will establish your Actor routing policy with evidence rather than assumptions.

## **16. Implementation order and deliverables**

I would execute the development in this order:

| Phase | Work                         | Expected deliverable                         |
| ----- | ---------------------------- | -------------------------------------------- |
| A     | Apify client + configuration | Secure connection and Actor registry         |
| B     | Actor adapters               | Valid input/output adapters for both Actors  |
| C     | Company registry + router    | Correct Actor selection                      |
| D     | Queue + execution workers    | Asynchronous, recoverable runs               |
| E     | Dataset processing           | Normalized, deduplicated job records         |
| F     | Search session management    | Progress, partial success and failure states |
| G     | Profile matching             | Profile-specific qualifying jobs             |
| H     | Expiry + saved jobs          | Temporary storage lifecycle                  |
| I     | Admin monitoring + testing   | Cost, logs and operational visibility        |

My preferred order is to complete A–F before investing heavily in the frontend. That proves the core collection system first.

## **Final architectural decisions I would lock in**

| Component           | Phase 1 decision                                              |
| ------------------- | ------------------------------------------------------------- |
| Collection provider | Apify                                                         |
| Primary Actor       | Broad ATS Actor, subject to POC                               |
| Secondary Actor     | Dedicated Workday Actor                                       |
| Actor selection     | Registry + routing rules                                      |
| Company discovery   | Curated company registry                                      |
| Execution           | BullMQ background workers                                     |
| Apify interaction   | Start runs asynchronously; poll initially                     |
| Dataset processing  | Separate worker                                               |
| Main database       | Existing MongoDB                                              |
| Queue               | Existing Redis + BullMQ                                       |
| Matching            | Rule-based                                                    |
| Vector DB           | Not included                                                  |
| Storage             | Profile-specific temporary job results                        |
| Expiry              | MongoDB TTL + application-level expiry checks                 |
| Search trigger      | Manual, profile-specific                                      |
| Deployment          | Existing backend, separate worker process/container if needed |

**One final technical recommendation:** keep Actor adapters replaceable. Your application should know what a company, collection task, Actor run and normalized job are — it should not need to know the internal implementation of a particular Glitchbound Actor.

That gives you a reliable first version without locking the entire Job Finder into one scraping provider.

### **Technical references**

- [Apify JavaScript Client API](https://docs.apify.com/api/client/js/reference/class/ApifyClient?utm_source=chatgpt.com)
- [Actor start, call and wait-for-finish methods](https://docs.apify.com/api/client/js/docs/next/concepts/convenience-methods?utm_source=chatgpt.com)
- [Dataset retrieval and pagination](https://docs.apify.com/api/client/js/reference/class/DatasetClient?utm_source=chatgpt.com)
- [Apify run webhooks and events](https://docs.apify.com/integrations/webhooks/events?utm_source=chatgpt.com)
- [Glitchbound ATS Jobs Scraper](https://apify.com/glitchbound/ats-jobs-scraper?utm_source=chatgpt.com)
- [ATS Actor supported systems](https://apify.com/glitchbound/ats-jobs-scraper?utm_source=chatgpt.com)