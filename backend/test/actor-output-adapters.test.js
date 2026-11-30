import assert from "node:assert/strict";
import test from "node:test";
import { AtsOutputAdapter } from "../src/actor-platform/adapters/scraper/ats/ats.output.js";
import { ACTOR_REGISTRY } from "../src/actor-platform/actor-registry.config.js";

test("ATS output adapter normalizes supported aliases to the common job shape", () => {
  const adapter = new AtsOutputAdapter();
  const postedAt = "2026-11-20T12:00:00.000Z";
  const normalized = adapter.normalizeOutput({
    jobId: "job-123",
    companyName: "Example Corp",
    jobTitle: "Software Engineer",
    jobDescription: "Build reliable services",
    jobLocation: "Remote - India",
    jobUrl: "https://jobs.example.com/job-123",
    postedAt,
    ats: "Greenhouse",
    employmentType: "Full-time",
  });

  assert.deepEqual(normalized, {
    externalId: "job-123",
    company: "Example Corp",
    title: "Software Engineer",
    description: "Build reliable services",
    location: "Remote - India",
    isRemote: true,
    applyUrl: "https://jobs.example.com/job-123",
    employmentType: "Full-time",
    postedAt: new Date(postedAt),
    sourceActor: ACTOR_REGISTRY.ats.actorId,
    atsPlatform: "greenhouse",
    collectedAt: normalized.collectedAt,
  });
  assert.ok(normalized.collectedAt instanceof Date);
});

test("ATS output adapter normalizes the observed InMobi dataset record", () => {
  const adapter = new AtsOutputAdapter();
  const normalized = adapter.normalizeOutput({
    jobId: "8377592",
    title: "Consultant- Global Business Operations",
    company: "InMobi",
    location: "Bangalore",
    url: "https://job-boards.greenhouse.io/inmobi/jobs/8377592",
    postedAt: "2026-11-24T12:35:49Z",
    updatedAt: "2026-11-24T12:37:02Z",
    requisitionId: "11800",
    atsPlatform: "greenhouse",
    boardToken: "inmobi",
    boardUrl: "https://boards.greenhouse.io/inmobi",
    employmentType: "contract",
    workArrangement: "onsite",
    isRemote: false,
    country: "India",
    region: "Karnataka",
    city: "Bengaluru",
    firstSeenAt: "2026-11-24",
  });

  assert.equal(normalized.externalId, "8377592");
  assert.equal(normalized.company, "InMobi");
  assert.equal(normalized.title, "Consultant- Global Business Operations");
  assert.equal(normalized.description, null);
  assert.equal(normalized.location, "Bangalore");
  assert.equal(normalized.isRemote, false);
  assert.equal(
    normalized.applyUrl,
    "https://job-boards.greenhouse.io/inmobi/jobs/8377592"
  );
  assert.equal(normalized.employmentType, "contract");
  assert.equal(normalized.postedAt.toISOString(), "2026-11-24T12:35:49.000Z");
  assert.equal(normalized.sourceActor, ACTOR_REGISTRY.ats.actorId);
  assert.equal(normalized.atsPlatform, "greenhouse");
  assert.ok(normalized.collectedAt instanceof Date);
});

test("ATS output adapter rejects records without an application URL", () => {
  const adapter = new AtsOutputAdapter();
  assert.equal(adapter.normalizeOutput({ title: "No apply link" }), null);
  assert.throws(() => adapter.normalizeOutput(null), /must be a record object/);
});

test("ATS output adapter uses a stable fallback ID and null for invalid optional values", () => {
  const adapter = new AtsOutputAdapter();
  const raw = {
    company: "Example Corp",
    title: "Engineer",
    location: "Bengaluru",
    url: "https://jobs.example.com/engineer",
    postedAt: "not-a-date",
  };

  const normalized = adapter.normalizeOutput(raw);
  assert.equal(normalized.externalId, adapter.normalizeOutput(raw).externalId);
  assert.equal(normalized.description, null);
  assert.equal(normalized.employmentType, null);
  assert.equal(normalized.postedAt, null);
  assert.equal(normalized.isRemote, false);
  assert.equal(normalized.atsPlatform, "unknown");
});
