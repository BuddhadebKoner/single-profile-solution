import assert from "node:assert/strict";
import test from "node:test";
import { Types } from "mongoose";
import { JobResult } from "../src/models/job-result.model.js";
import { SearchSession } from "../src/models/search-session.model.js";
import { SearchSessionJobLink } from "../src/models/search-session-job-link.model.js";

function hasTtlIndex(schema) {
  return schema
    .indexes()
    .some(
      ([fields, options]) =>
        fields.expiresAt === 1 && options.expireAfterSeconds === 0
    );
}

test("search session schema uses the required collection, defaults, and TTL index", async () => {
  const now = Date.now();
  const session = new SearchSession({
    profileId: new Types.ObjectId(),
    triggeredBy: new Types.ObjectId(),
    preferencesSnapshot: { preferredLocations: ["Remote"] },
  });

  await session.validate();
  assert.equal(session.collection.collectionName, "jobfinder_search_sessions");
  assert.equal(session.status, "QUEUED");
  assert.deepEqual(session.totals.toObject(), {
    companiesSelected: 0,
    actorsStarted: 0,
    jobsCollected: 0,
    jobsProcessed: 0,
    jobsMatched: 0,
    jobsRejected: 0,
    duplicateJobsRemoved: 0,
  });
  assert.ok(session.expiresAt.getTime() >= now + 30 * 24 * 60 * 60 * 1000);
  assert.ok(hasTtlIndex(SearchSession.schema));
  assert.ok(
    SearchSession.schema
      .indexes()
      .some(
        ([fields, options]) =>
          fields.activeProfileId === 1 &&
          options.unique === true &&
          options.sparse === true
      )
  );
});

test("search session schema validates session and actor run statuses", async () => {
  const session = new SearchSession({
    profileId: new Types.ObjectId(),
    triggeredBy: new Types.ObjectId(),
    preferencesSnapshot: {},
    actorRuns: [
      {
        actorKey: "ats",
        actorId: "glitchbound/ats-jobs-scraper",
        status: "RUNNING",
        companiesInput: ["inmobi.com"],
      },
    ],
  });

  await session.validate();
  assert.equal(session.actorRuns[0].status, "RUNNING");
  assert.equal(session.actorRuns[0].runId, null);
  assert.deepEqual(session.actorRuns[0].companiesInput, ["inmobi.com"]);

  session.actorRuns[0].status = "STARTED";
  await assert.rejects(session.validate(), /actorRuns.*status/);

  session.status = "IN_PROGRESS";
  await assert.rejects(session.validate(), /status/);
});

test("job result schema uses the required collection, defaults, and TTL index", async () => {
  const now = Date.now();
  const job = new JobResult({
    profileId: new Types.ObjectId(),
    searchSessionId: new Types.ObjectId(),
    externalId: "job-1",
    sourceActor: "glitchbound/ats-jobs-scraper",
    atsPlatform: "GREENHOUSE",
    company: "Example Corp",
    title: "Software Engineer",
    applyUrl: "https://jobs.example.com/job-1",
  });

  test("search-session job links keep matched results associated with their search", async () => {
    const link = new SearchSessionJobLink({
      profileId: new Types.ObjectId(),
      searchSessionId: new Types.ObjectId(),
      jobResultId: new Types.ObjectId(),
    });

    await link.validate();
    assert.equal(
      link.collection.collectionName,
      "jobfinder_search_session_job_links"
    );
    assert.ok(hasTtlIndex(SearchSessionJobLink.schema));
    assert.ok(
      SearchSessionJobLink.schema
        .indexes()
        .some(
          ([fields, options]) =>
            fields.searchSessionId === 1 &&
            fields.jobResultId === 1 &&
            options.unique === true
        )
    );
  });

  await job.validate();
  assert.equal(job.collection.collectionName, "jobfinder_jobs");
  assert.equal(job.atsPlatform, "greenhouse");
  assert.equal(job.availability, "UNVERIFIED");
  assert.equal(job.status, "ACTIVE");
  assert.deepEqual(job.match.toObject(), {
    score: 0,
    matchedSkills: [],
    missingSkills: [],
    locationMatch: false,
    roleMatch: false,
  });
  assert.ok(job.expiresAt.getTime() >= now + 15 * 24 * 60 * 60 * 1000);
  assert.ok(hasTtlIndex(JobResult.schema));
  assert.ok(
    JobResult.schema
      .indexes()
      .some(
        ([fields, options]) =>
          fields.profileId === 1 &&
          fields.sourceActor === 1 &&
          fields.externalId === 1 &&
          options.unique === true
      )
  );
});
