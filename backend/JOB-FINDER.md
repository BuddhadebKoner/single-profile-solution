# Job Finder background processing

The API persists search sessions in MongoDB and submits deterministic jobs to BullMQ. Run the API and worker as separate processes. Redis is required for queue operations; MongoDB remains the source of truth for sessions, Actor executions, matched jobs, and audit history.

## Local configuration

Copy `.env.example` to `.env` and set credentials locally. Do not commit `.env` or put Redis/Apify credentials in source control.

Important settings:

| Variable                                                                                | Purpose                                     |
| --------------------------------------------------------------------------------------- | ------------------------------------------- |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_USERNAME`, `REDIS_PASSWORD`, `REDIS_DB`, `REDIS_TLS` | Redis connection                            |
| `JOB_FINDER_QUEUE_NAME`                                                                 | BullMQ queue name                           |
| `JOB_FINDER_WORKER_CONCURRENCY`                                                         | Worker concurrency; starts at `1`           |
| `JOB_FINDER_MAX_RETRIES`, `JOB_FINDER_RETRY_DELAY_MS`                                   | Exponential retry policy                    |
| `JOB_FINDER_MAX_QUEUE_SIZE`                                                             | Queue capacity (default and hard maximum: 20) |
| `JOB_FINDER_MAX_CONCURRENT_APIFY_RUNS`                                                  | Separate global Apify run limit             |
| `JOB_SEARCH_MAX_COMPANIES`, `JOB_SEARCH_MAX_ITEMS`                                      | Search input and dataset caps               |
| `APIFY_API_TOKEN`, `APIFY_BASE_URL`                                                     | Apify API credentials and endpoint          |
| `APIFY_TIMEOUT_SECONDS`, `APIFY_POLL_INTERVAL_MS`                                       | Actor timeout and polling                   |
| `JOB_FINDER_TEMP_RETENTION_HOURS`                                                       | Temporary matched/rejected record retention |
| `WORKER_SHUTDOWN_TIMEOUT_MS`                                                            | Graceful worker shutdown deadline           |
| `ADMIN_MONITOR_REFRESH_MS`, `LOG_LEVEL`                                                 | Monitoring refresh and log verbosity        |

`MONGODB_URI` and the existing authentication/email variables are also required by the backend.

## Start processes

With MongoDB and Redis already reachable and `.env` configured, use separate terminals from `backend/`:

```powershell
npm start
npm run worker
```

For development, use `npm run dev` for the API and `npm run worker:dev` for the worker. The API does not start a worker. Queue submissions fail with a service-unavailable response when Redis cannot accept them; a persisted queued session can be reconciled when the worker restarts.

The existing backend Dockerfile can be used for both processes:

```powershell
docker build -t single-profile-backend ./backend
docker run --env-file backend/.env -p 5000:5000 single-profile-backend
docker run --env-file backend/.env single-profile-backend node worker.js
```

Provide MongoDB and Redis separately and configure hostnames reachable from the containers. This repository does not include a Redis/MongoDB Compose stack.

## API

All user routes require the existing Bearer-token authentication. Ownership is derived from the authenticated user, not request payloads.

| Method and path                                    | Purpose                                             |
| -------------------------------------------------- | --------------------------------------------------- |
| `POST /api/job-finder/search`                      | Create/reuse a user's active session and enqueue it |
| `GET /api/job-finder/sessions`                     | Recent owned search history                         |
| `GET /api/job-finder/sessions/current`             | Active or most recent owned session                 |
| `GET /api/job-finder/sessions/:sessionId`          | Owned session                                       |
| `GET /api/job-finder/sessions/:sessionId/progress` | Session and Actor execution state                   |
| `GET /api/job-finder/sessions/:sessionId/events`   | Authenticated Server-Sent Events progress stream    |
| `GET /api/job-finder/sessions/:sessionId/jobs`     | Matched results for the owned session               |
| `POST /api/job-finder/sessions/:sessionId/cancel`  | Cancel a queued or running search                   |

Admin routes are under `/api/admin/job-finder` and require both authentication and the existing `ADMIN_EMAILS` allowlist. They expose overview, sessions, Actor executions, errors, usage, audit logs, queue pause/resume, session retry/cancel, and approved Actor enable/disable operations.

The user dashboard is `/job-finder`; admin monitoring is `/admin/job-finder`.

## Current execution boundary

The background worker currently executes the ATS scraper (`glitchbound/ats-jobs-scraper`) and its existing input/output adapters. Other Actors in the registry are shown as not wired into the worker and cannot be enabled through the Job Finder monitoring endpoint. Do not treat those Actors as supported until their schemas and execution paths have been implemented and verified.
