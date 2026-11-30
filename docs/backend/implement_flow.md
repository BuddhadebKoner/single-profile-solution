## Current Status

```
✅ User profile data — user fills and updates, saved in DB
✅ actor-platform folder structure — created
⬜ Everything else
```

---

## Critical Blockers (must solve before writing Actor code)

**B1 — No company list exists**
Actors need `nvidia.com`, `stripe.com` etc. Profile says "React dev" — that tells you nothing about which 30 companies to search. Without a seeded company registry, every Actor call will have empty input and fail validation before even reaching Apify.

**B2 — You don't know Actor input schemas yet**
Every `.input.js` file is empty right now. You cannot assume `{ companies: [], maxResults: 100 }` works for all 8 scraper actors. Wrong property name = Actor runs but returns nothing. No error thrown.

**B3 — Actor overlap will double your billing**
`ats-jobs-scraper` already supports Workday, Greenhouse, Lever, Ashby. If you also run `workday-jobs-scraper` on the same boards, same jobs arrive twice, billed twice. Routing rules must be locked before first real run.

**B4 — No search session model exists**
Without a session document, if your worker crashes after Actor starts on Apify, you lose the `runId` and `datasetId` permanently. The Actor ran, money spent, jobs lost.

**B5 — Dataset pagination not handled**
Fetching page 1 only gives you 100 of potentially 500 jobs. No error is thrown. You silently miss 80% of results.

**B6 — Profile snapshot not frozen at trigger time**
User edits skills during a running search. Your matching runs against updated profile, not what was searched. Results are inconsistent.

**B7 — onlyNewJobs is Actor-global, not per-profile**
If this option is on, User A's search marks 200 jobs as "seen". User B's search returns zero because Actor thinks those jobs are already delivered. Must disable this and handle dedup yourself.

**B8 — Zero results ≠ failure**
Your retry logic must not auto-retry when Actor returns 0 jobs. Zero is valid. Only retry on FAILED / TIMED-OUT status.

**B9 — No cost guardrails**
One profile search across 40 companies with descriptions enabled can cost significantly. No daily limit, no per-search cap, no max companies enforcement = uncontrolled spending.

---

## Step-by-Step Implementation Plan

---

### STEP 1 — Read and Verify Every Actor's Input Schema
**Before writing any code in input.js files**

Go to each Actor's Apify page and document the exact input schema. Do not guess.

What to record for each Actor:
```
Actor: glitchbound/ats-jobs-scraper
Input property:  companies       → array of strings (domain or name)
Input property:  maxResultsPerCompany → number
Input property:  includeDescription  → boolean
Verified: YES / NO
Source: [apify.com/glitchbound/ats-jobs-scraper]
```

Do this for all 8 scraper actors before writing a single `.input.js` file.

**Problem here:** Some Actors may not expose their full schema publicly. If you send an unsupported property, behavior is undefined — could silently ignore it or fail. Only send properties you have confirmed exist.

**Output of this step:**
A simple markdown file `actor-schemas.md` with verified input/output fields per Actor. This becomes your source of truth before writing adapters.

---

### STEP 2 — Build Company Registry

**What to build:**
- MongoDB collection: `jobfinder_company_sources`
- Seed it with 20–30 companies manually

**Document shape:**
```js
{
  companyName: "NVIDIA",
  domain: "nvidia.com",
  atsPlatform: "workday",      // workday | greenhouse | lever | ashby | icims | adp | rippling | oracle | workable | teamtailor
  boardUrl: "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite",
  categories: ["software", "semiconductor", "ai"],
  enabled: true,
  lastTestedAt: null,
  lastSuccessfulRunAt: null,
  createdAt: new Date()
}
```

**How to seed without manual research:**
Use `ats-finder` utility actor. Give it a domain, it returns which ATS platform the company uses.

```
Admin triggers ats-finder with "razorpay.com"
  → Actor returns { atsPlatform: "greenhouse", boardUrl: "..." }
  → Auto-create company registry entry
```

**Category taxonomy — agree on this now:**
```js
const COMPANY_CATEGORIES = [
  "software",
  "fintech",
  "ecommerce",
  "ai-ml",
  "semiconductor",
  "saas",
  "startup",
  "enterprise",
  "product",
  "consulting"
];
```

Profile will reference these same categories when user sets preferences. If taxonomy doesn't match, company selection returns nothing.

**Files to create:**
```
companies/
  company.model.js          ← mongoose schema
  company.service.js        ← getCompaniesByCategory(), addCompany(), toggleEnabled()
  company.controller.js     ← admin REST handlers
  company-selector.service.js ← maps profile to company list
```

**Admin endpoints:**
```
GET    /api/admin/companies
POST   /api/admin/companies
PATCH  /api/admin/companies/:id
DELETE /api/admin/companies/:id
POST   /api/admin/companies/detect-ats   ← triggers ats-finder actor for a domain
```

**Blocker if skipped:** Step 3 onwards cannot be tested end-to-end. Actor input will always be empty array.

---

### STEP 3 — Write All Input Adapters

Now that you have verified schemas from Step 1, fill in every `.input.js` file.

**Base contract every input adapter must follow:**
```js
// base-actor.adapter.js — add this method contract
class BaseActorAdapter {
  buildInput(companies, profileSnapshot) {
    throw new Error('buildInput() must be implemented');
  }
  
  validateInput(input) {
    throw new Error('validateInput() must be implemented');
  }
  
  normalizeOutput(rawRecord) {
    throw new Error('normalizeOutput() must be implemented');
  }
}
```

**ATS scraper input (example — verify property names first):**
```js
// adapters/scraper/ats/ats.input.js

class AtsInputAdapter extends BaseActorAdapter {
  buildInput(companies, profileSnapshot) {
    const companyInputs = companies
      .map(c => c.domain || c.companyName)
      .filter(Boolean);
      
    return {
      companies: companyInputs,
      maxResultsPerCompany: 50,
      includeDescription: true
      // only add properties confirmed in schema
    };
  }
  
  validateInput(input) {
    if (!input.companies || input.companies.length === 0) {
      throw new Error('ATS input: companies array is empty');
    }
    if (input.companies.length > 50) {
      throw new Error('ATS input: exceeds max 50 companies per run');
    }
    return true;
  }
}
```

**Index actor input (different — keyword-based, not company-based):**
```js
// adapters/index/greenhouse-api/greenhouse-api.input.js

class GreenhouseApiInputAdapter extends BaseActorAdapter {
  buildInput(companies, profileSnapshot) {
    // Index actors don't need company list
    // They search a pre-built index by keywords
    return {
      query: profileSnapshot.preferredRoles.join(' '),
      location: profileSnapshot.preferredLocations.join(' '),
      maxResults: 200
      // verify exact property names from Actor page
    };
  }
}
```

**Problem here:** You have 8 scraper adapters + 6 index adapters. Each has different input property names. Do NOT start coding all 14 at once. Implement in this order:

```
Priority 1 (implement now):   ats.input.js        ← handles most companies
Priority 2 (implement next):  workday.input.js     ← fallback for workday boards
Priority 3 (implement after POC): rippling, adp, oracle, icims, workable, job-board
Priority 4 (evaluate last):   all index adapters
```

---

### STEP 4 — Write All Output Adapters

Every Actor returns different field names. Output adapters normalize to your common schema.

**Common schema every output adapter must produce:**
```js
{
  externalId: string,          // source's own job ID — required for dedup
  company: string,
  title: string,
  description: string | null,
  location: string,
  isRemote: boolean,
  applyUrl: string,            // reject record if missing
  employmentType: string | null,
  postedAt: Date | null,
  sourceActor: string,         // "glitchbound/ats-jobs-scraper"
  atsPlatform: string,         // "workday"
  collectedAt: Date
}
```

**ATS output adapter (example):**
```js
// adapters/scraper/ats/ats.output.js
// Field names here are illustrative — verify against actual Actor output

class AtsOutputAdapter extends BaseActorAdapter {
  normalizeOutput(raw) {
    if (!raw.applyUrl && !raw.jobUrl && !raw.url) {
      return null; // reject — no apply URL
    }
    
    return {
      externalId: raw.jobId || raw.id || this.generateFallbackId(raw),
      company: raw.company || raw.companyName || 'Unknown',
      title: raw.title || raw.jobTitle || '',
      description: raw.description || raw.jobDescription || null,
      location: raw.location || raw.jobLocation || '',
      isRemote: this.detectRemote(raw.location, raw.remote),
      applyUrl: raw.applyUrl || raw.jobUrl || raw.url,
      employmentType: raw.employmentType || null,
      postedAt: raw.postedAt ? new Date(raw.postedAt) : null,
      sourceActor: 'glitchbound/ats-jobs-scraper',
      atsPlatform: raw.ats || raw.atsPlatform || 'unknown',
      collectedAt: new Date()
    };
  }
  
  detectRemote(location, remoteFlag) {
    if (remoteFlag === true) return true;
    if (!location) return false;
    return /remote/i.test(location);
  }
  
  generateFallbackId(raw) {
    // only if Actor provides no ID
    const str = `${raw.company}-${raw.title}-${raw.location}`;
    return require('crypto').createHash('md5').update(str).digest('hex');
  }
}
```

**Problem here:** You won't know the exact field names until you run the Actor once and inspect its raw output. Plan:
1. Run ATS actor on 2–3 test companies
2. `console.log` the raw dataset record
3. Map field names → write output adapter
4. Only then mark it production-ready

---

### STEP 5 — Build Data Models (MongoDB Schemas)

Four collections needed:

**A. Search Session:**
```js
// models/search-session.model.js
{
  profileId: ObjectId,
  status: String,              // QUEUED | RUNNING | PROCESSING | COMPLETED | PARTIAL | FAILED
  triggeredBy: ObjectId,
  
  preferencesSnapshot: Object, // frozen copy of profile at trigger time — B6 fix
  companiesSelected: [ObjectId],
  
  actorRuns: [{
    actorKey: String,          // "ats", "workday" etc
    actorId: String,           // "glitchbound/ats-jobs-scraper"
    runId: String,             // apify run ID
    datasetId: String,         // apify dataset ID
    status: String,            // QUEUED | RUNNING | SUCCEEDED | FAILED | TIMED-OUT
    companiesInput: [String],
    startedAt: Date,
    completedAt: Date,
    error: String
  }],
  
  totals: {
    companiesSelected: Number,
    actorsStarted: Number,
    jobsCollected: Number,
    jobsMatched: Number,
    jobsRejected: Number
  },
  
  startedAt: Date,
  completedAt: Date,
  expiresAt: Date              // +30 days
}
```

**B. Job Result:**
```js
// models/job-result.model.js
{
  profileId: ObjectId,
  searchSessionId: ObjectId,
  
  externalId: String,
  sourceActor: String,
  atsPlatform: String,
  
  company: String,
  title: String,
  description: String,
  location: String,
  isRemote: Boolean,
  applyUrl: String,
  employmentType: String,
  postedAt: Date,
  
  match: {
    score: Number,
    matchedSkills: [String],
    missingSkills: [String],
    locationMatch: Boolean,
    roleMatch: Boolean
  },
  
  availability: String,        // UNVERIFIED | OPEN | CLOSED
  status: String,              // ACTIVE | SAVED | DISMISSED | EXPIRED
  
  collectedAt: Date,
  expiresAt: Date              // +15 days — TTL index on this field
}
```

**TTL indexes — create these on first run:**
```js
db.jobfinder_jobs.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
db.jobfinder_search_sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
```

---

### STEP 6 — Build Search Orchestrator + Queue

**Flow triggered by POST /api/job-finder/search:**
```
Request arrives with profileId
        ↓
Load profile from DB
        ↓
Check: active session already exists for this profile?
  YES → return existing sessionId (prevent duplicate — B8 fix)
  NO  → continue
        ↓
Freeze profile snapshot (B6 fix)
        ↓
Select companies from registry by profile categories
        ↓
If companies.length === 0 → return error "No companies configured for this profile"
        ↓
Create session document → status: QUEUED
        ↓
Add job to BullMQ queue with sessionId
        ↓
Return { sessionId, status: "QUEUED" } immediately
```

**BullMQ worker receives job:**
```
Load session by sessionId
        ↓
Route companies to Actors via actor-router.service.js
        ↓
For each Actor group:
  → Build input via adapter
  → Validate input (reject before spending money — B9 fix)
  → apify.start() → save runId + datasetId IMMEDIATELY (B4 fix)
  → Update session actorRuns array
        ↓
Poll all runs until complete
        ↓
For each SUCCEEDED run:
  → fetch dataset in pages (B5 fix)
  → normalize via output adapter
  → deduplicate
  → match against profile
  → save qualifying jobs
        ↓
Update session totals → status: COMPLETED
```

**Problem here:**
- BullMQ job timeout must be longer than Actor execution time. Set `timeout: 15 * 60 * 1000` (15 mins) minimum.
- If worker crashes between `apify.start()` and saving runId to DB, run is orphaned. Solution: save runId as the absolute first DB write after start, nothing else before it.
- Concurrency: set `concurrency: 1` on worker initially. Don't run 5 search sessions simultaneously until you understand Apify rate limits.

---

### STEP 7 — Profile Matching Engine

```js
// processing/job-matcher.service.js

const WEIGHTS = {
  skills: 35,
  role: 20,
  experience: 25,
  location: 10,
  employmentType: 10
};

const PASS_THRESHOLD = 60; // only save if score >= 60

function matchJob(normalizedJob, profileSnapshot) {
  
  // Hard filters first — if any fail, don't score, just reject
  if (!normalizedJob.applyUrl) return { pass: false, reason: 'no_apply_url' };
  if (!passesLocationFilter(normalizedJob, profileSnapshot)) return { pass: false, reason: 'location_mismatch' };
  
  // Scoring
  let score = 0;
  const matchedSkills = [];
  const missingSkills = [];
  
  // Skills (35 pts)
  const jobText = `${normalizedJob.title} ${normalizedJob.description}`.toLowerCase();
  for (const skill of profileSnapshot.skills) {
    const normalized = normalizeSkill(skill);
    if (jobText.includes(normalized)) {
      matchedSkills.push(skill);
      score += 35 / profileSnapshot.skills.length;
    } else {
      missingSkills.push(skill);
    }
  }
  
  // Role (20 pts)
  const roleMatch = profileSnapshot.preferredRoles
    .some(role => jobText.includes(role.toLowerCase()));
  if (roleMatch) score += 20;
  
  // Experience (25 pts) — rough heuristic
  score += scoreExperience(normalizedJob.description, profileSnapshot.yearsOfExperience);
  
  // Location (10 pts)
  if (normalizedJob.isRemote || locationMatches(normalizedJob.location, profileSnapshot.preferredLocations)) {
    score += 10;
  }
  
  // Employment type (10 pts)
  if (!normalizedJob.employmentType || normalizedJob.employmentType === profileSnapshot.preferredEmploymentType) {
    score += 10;
  }
  
  const finalScore = Math.round(score);
  
  return {
    pass: finalScore >= PASS_THRESHOLD,
    score: finalScore,
    matchedSkills,
    missingSkills,
    roleMatch,
    locationMatch: normalizedJob.isRemote || locationMatches(normalizedJob.location, profileSnapshot.preferredLocations)
  };
}
```

**Skill normalization — this is important:**
```js
const SKILL_ALIASES = {
  'reactjs': 'react',
  'react.js': 'react',
  'nodejs': 'node.js',
  'node': 'node.js',
  'mongo': 'mongodb',
  'postgres': 'postgresql',
  'aws': 'aws',
  'amazon web services': 'aws'
};

function normalizeSkill(skill) {
  const lower = skill.toLowerCase().trim();
  return SKILL_ALIASES[lower] || lower;
}
```

**Location normalization:**
```js
const LOCATION_ALIASES = {
  'bengaluru': 'bangalore',
  'bengalore': 'bangalore',
  'bombay': 'mumbai',
  'new delhi': 'delhi'
};
```

---

### STEP 8 — Deduplication

```js
// processing/job-deduplicator.service.js
// Run this WITHIN a session, not across sessions

async function isDuplicate(normalizedJob, sessionId) {
  
  // Key 1: same ATS platform + externalId
  if (normalizedJob.externalId) {
    const existing = await JobResult.findOne({
      searchSessionId: sessionId,
      atsPlatform: normalizedJob.atsPlatform,
      externalId: normalizedJob.externalId
    });
    if (existing) return true;
  }
  
  // Key 2: canonical apply URL
  const cleanUrl = canonicalizeUrl(normalizedJob.applyUrl);
  const byUrl = await JobResult.findOne({
    searchSessionId: sessionId,
    applyUrl: cleanUrl
  });
  if (byUrl) return true;
  
  // Key 3: company + title + location fingerprint
  const fingerprint = generateFingerprint(
    normalizedJob.company,
    normalizedJob.title,
    normalizedJob.location
  );
  const byFingerprint = await JobResult.findOne({
    searchSessionId: sessionId,
    deduplicationKey: fingerprint
  });
  if (byFingerprint) return true;
  
  return false;
}

function canonicalizeUrl(url) {
  try {
    const u = new URL(url);
    u.search = ''; // strip utm params
    return u.toString().toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}
```

---

### STEP 9 — Frontend Polling Endpoints

```
POST   /api/job-finder/search              ← trigger search
GET    /api/job-finder/search/:sessionId   ← poll status
GET    /api/job-finder/search/:sessionId/jobs ← fetch results when COMPLETED
GET    /api/job-finder/search/history/:profileId ← previous sessions
POST   /api/job-finder/search/:sessionId/cancel ← cancel queued run
POST   /api/job-finder/jobs/:jobId/save    ← save a job
POST   /api/job-finder/jobs/:jobId/dismiss ← dismiss (never show again)
```

**Frontend polling pattern:**
```
Trigger search → get sessionId
  ↓
Poll GET /search/:sessionId every 5 seconds
  ↓
When status = COMPLETED or PARTIAL
  → fetch GET /search/:sessionId/jobs
  → display results
  
Show progress during polling:
  "Starting search..." (QUEUED)
  "Collecting jobs from 25 companies..." (RUNNING)
  "Processing results..." (PROCESSING)
  "Found 42 matching jobs" (COMPLETED)
```

---

## Execution Order — What to Build When

| Order | Task | Depends on | Estimated complexity |
|---|---|---|---|
| 1 | Verify all Actor schemas (manual research) | Nothing | Low — just documentation |
| 2 | Company registry model + seed 20 companies | Schema research | Low |
| 3 | ats.input.js + ats.output.js only | Actor schema verified | Low |
| 4 | Apify client + test one real ATS actor run | Company registry | Low |
| 5 | Search session model | Nothing | Low |
| 6 | POST /search endpoint + BullMQ queue | Session model | Medium |
| 7 | Worker: start actor + save runId + poll | Apify client | Medium |
| 8 | Dataset pagination + raw output logging | Worker | Medium |
| 9 | workday.input.js + workday.output.js | Raw output seen | Low |
| 10 | Normalization + dedup | Output adapters | Medium |
| 11 | Profile matching + scoring | Normalized jobs | Medium |
| 12 | Job storage + TTL indexes | Matching | Low |
| 13 | GET /search/:sessionId polling endpoint | Session model | Low |
| 14 | GET /search/:sessionId/jobs results | Job storage | Low |
| 15 | Save / dismiss job endpoints | Job storage | Low |
| 16 | Remaining scraper adapters (rippling, adp etc) | Pattern established | Low each |
| 17 | Index actors (greenhouse-api etc) | Scraper working | Medium |
| 18 | ats-finder utility in admin flow | Company registry | Low |
| 19 | Cost guardrails + admin monitoring | Everything working | Medium |

**Start at 1. Don't jump to 6 without 1–3 done. Without a verified schema and real company data, your first Actor run will fail silently and you won't know why.**