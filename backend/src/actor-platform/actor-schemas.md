# Actor Schema Reference

Last checked: 2026-11-25

This reference covers the first two scraper actors only, following the staged
verification order. Input fields below come from each actor's published
OpenAPI `inputSchema` for the build linked in the source column. Dataset output
fields are intentionally left unverified until a small test run is inspected.

The suggested `/v2/acts/{username}~{actor}/input-schema` URL returned
`page-not-found` for these actors. Use the build's OpenAPI file linked below;
its `components.schemas.inputSchema` is the published input contract.
Apify also documents `POST /v2/actors/:actorId/validate-input`, which validates
a payload but does not retrieve the schema:
<https://docs.apify.com/api/v2/actor-validate-input-post>.

## 1. `glitchbound/ats-jobs-scraper`

- Actor page: <https://apify.com/glitchbound/ats-jobs-scraper>
- Published build: `G1umZCSDSe4h1VdLi` (`latest`, version `0.1`)
- Input schema source:
  <https://api.apify.com/v2/actors/yYHC14XOtg2kLcJxG/builds/G1umZCSDSe4h1VdLi/openapi.json>

### Input

The published OpenAPI schema has no top-level `required` list. For a company
scrape, provide `companies`; use `boards` to bypass discovery and target known
boards directly. With neither, the Actor can use its indexed-search mode when
search filters are provided.

| Property               | Type       | Required by schema | Default | Notes                                                                           |
| ---------------------- | ---------- | -----------------: | ------- | ------------------------------------------------------------------------------- |
| `companies`            | `string[]` |                 No | None    | Company names or domains.                                                       |
| `boards`               | `string[]` |                 No | None    | Direct board identifiers, such as `greenhouse:stripe` or a Workday careers URL. |
| `titleKeywords`        | `string[]` |                 No | None    | Include matching job titles.                                                    |
| `titleExclude`         | `string[]` |                 No | None    | Exclude matching job titles.                                                    |
| `locationKeywords`     | `string[]` |                 No | None    | Include matching locations.                                                     |
| `remoteOnly`           | `boolean`  |                 No | `false` | Restrict results to remote roles.                                               |
| `postedAfter`          | `string`   |                 No | None    | ISO date or supported relative window.                                          |
| `trackNewJobs`         | `boolean`  |                 No | `true`  | Add new-job tracking fields.                                                    |
| `onlyNewJobs`          | `boolean`  |                 No | `false` | Return only jobs not seen in earlier runs.                                      |
| `includeDescription`   | `boolean`  |                 No | `false` | Fetch full descriptions.                                                        |
| `maxResultsPerCompany` | `integer`  |                 No | `1000`  | Per-company result limit in this published build.                               |
| `maxItems`             | `integer`  |                 No | None    | Total result limit.                                                             |
| `proxyConfiguration`   | `object`   |                 No | `{}`    | Apify proxy configuration.                                                      |

Minimal company-search input for a capped test:

```json
{
  "companies": ["stripe.com"],
  "maxResultsPerCompany": 3,
  "includeDescription": false
}
```

### Output

One raw dataset record from an InMobi test run was inspected. The adapter maps
the observed fields below to the common job schema. This confirms one output
shape; inspect future records too because actor output can vary by ATS board.

| Field                                                                                                                 | Type            | Nullable | Notes                                                                  |
| --------------------------------------------------------------------------------------------------------------------- | --------------- | -------- | ---------------------------------------------------------------------- |
| `jobId`                                                                                                               | string          | No       | Normalized to `externalId`.                                            |
| `company`                                                                                                             | string          | No       | Copied to `company`.                                                   |
| `title`                                                                                                               | string          | No       | Copied to `title`.                                                     |
| `location`                                                                                                            | string          | No       | Copied to `location`.                                                  |
| `url`                                                                                                                 | string          | No       | Normalized to `applyUrl`; records without a non-empty URL are skipped. |
| `postedAt`                                                                                                            | ISO date string | No       | Parsed to `Date`.                                                      |
| `atsPlatform`                                                                                                         | string          | No       | Normalized to lowercase `atsPlatform`.                                 |
| `employmentType`                                                                                                      | string          | No       | Copied to `employmentType`.                                            |
| `isRemote`                                                                                                            | boolean         | No       | Used with a case-insensitive `remote` check on location.               |
| `updatedAt`, `requisitionId`, `boardToken`, `boardUrl`, `workArrangement`, `country`, `region`, `city`, `firstSeenAt` | mixed           | Yes      | Present in the observed record; not part of the current common schema. |

- Input schema verified from published OpenAPI: **Yes**
- Dataset output verified from one test record: **Yes**
- ATS output adapter regression-tested against that record: **Yes**
- More ATS board output variants verified: **No**

## 2. `glitchbound/workday-jobs-scraper`

- Actor page: <https://apify.com/glitchbound/workday-jobs-scraper>
- Published build: `v0apyJKKKuny3OWtn` (`beta`, version `0.1`)
- Input schema source:
  <https://api.apify.com/v2/actors/NBV0pPk6WuGv4IgAI/builds/v0apyJKKKuny3OWtn/openapi.json>

### Input

The published OpenAPI schema has no top-level `required` list. The Actor
accepts company names in `companies` and careers URLs in `boards`. Use a
Workday careers URL in `boards` when the run must target a known Workday board.

| Property               | Type       | Required by schema | Default | Notes                                                                                |
| ---------------------- | ---------- | -----------------: | ------- | ------------------------------------------------------------------------------------ |
| `companies`            | `string[]` |                 No | None    | Company names; the Actor may resolve the company on another supported career system. |
| `boards`               | `string[]` |                 No | None    | Direct careers-page URLs; use this for a specific Workday board.                     |
| `titleKeywords`        | `string[]` |                 No | None    | Include matching job titles.                                                         |
| `titleExclude`         | `string[]` |                 No | None    | Exclude matching job titles.                                                         |
| `locationKeywords`     | `string[]` |                 No | None    | Include matching locations.                                                          |
| `remoteOnly`           | `boolean`  |                 No | `false` | Restrict results to remote roles.                                                    |
| `postedAfter`          | `string`   |                 No | None    | ISO date or supported relative window.                                               |
| `trackNewJobs`         | `boolean`  |                 No | `true`  | Add new-job tracking fields.                                                         |
| `onlyNewJobs`          | `boolean`  |                 No | `false` | Return only jobs not seen in earlier runs.                                           |
| `includeDescription`   | `boolean`  |                 No | `false` | Fetch full descriptions and additional job details.                                  |
| `maxResultsPerCompany` | `integer`  |                 No | `1000`  | Per-company result limit in this published build.                                    |
| `maxItems`             | `integer`  |                 No | None    | Total result limit.                                                                  |
| `proxyConfiguration`   | `object`   |                 No | `{}`    | Apify proxy configuration.                                                           |

Minimal direct-board input for a capped test:

```json
{
  "boards": ["https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite"],
  "maxResultsPerCompany": 3,
  "includeDescription": false
}
```

### Output

The actor page describes the result as JSON rows in the default dataset.
Per-record field names and nullability have **not** been confirmed from a
dataset export. Do not treat example output in planning notes as verified
adapter input.

| Field             | Type             | Nullable         | Notes                                              |
| ----------------- | ---------------- | ---------------- | -------------------------------------------------- |
| Per-record fields | Not yet verified | Not yet verified | Inspect a dataset export from the capped test run. |

- Input schema verified from published OpenAPI: **Yes**
- Dataset output verified by test run: **No**
- Test run done: **No**

## Output verification procedure

Run a capped test from the Apify Console or the admin page after checking the
current pay-per-event pricing. Export the default dataset as JSON and compare
additional ATS board records with the observed InMobi schema before treating
the adapter as verified across all supported platforms.

Further actors should be added only after the current actor's input adapter and
output normalization have been implemented and tested.

## Application preview limits

The application intentionally overrides the published default result limit of
`1000`: the ATS adapter sends `maxResultsPerCompany: 100` and caps a run at 50
companies; the Workday adapter sends `maxResultsPerCompany: 300` and caps a run
at 20 board URLs. Both adapters omit `includeDescription` unless a future,
verified requirement enables it.
