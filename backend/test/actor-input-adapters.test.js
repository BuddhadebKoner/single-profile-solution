import assert from "node:assert/strict";
import test from "node:test";
import { AtsInputAdapter } from "../src/actor-platform/adapters/scraper/ats/ats.input.js";
import { WorkdayInputAdapter } from "../src/actor-platform/adapters/scraper/workday/workday.input.js";
import { BaseActorAdapter } from "../src/actor-platform/adapters/base-actor.adapter.js";
import { buildAtsActorRunInput } from "../src/jobs/companies/actor-run.service.js";

test("ATS adapter builds the verified company input and profile filters", () => {
  const adapter = new AtsInputAdapter();
  const input = adapter.buildInput(
    [
      { domain: "stripe.com", companyName: "Stripe" },
      { companyName: "Example Corp" },
    ],
    {
      careerProfile: {
        preferredJobRoles: ["Software Engineer", "  "],
        preferredLocations: ["Remote", "Bengaluru"],
      },
      remoteOnly: false,
    }
  );

  assert.deepEqual(input, {
    companies: ["stripe.com", "Example Corp"],
    maxResultsPerCompany: 100,
    includeDescription: false,
    titleKeywords: ["Software Engineer"],
    locationKeywords: ["Remote", "Bengaluru"],
    remoteOnly: false,
  });
  assert.equal(adapter.validateInput(input), true);
});

test("ATS adapter rejects empty and over-limit company inputs", () => {
  const adapter = new AtsInputAdapter();
  assert.throws(() => adapter.buildInput([]), /companies array is empty/);
  assert.throws(
    () =>
      adapter.buildInput(
        Array.from({ length: 51 }, (_, index) => ({
          domain: `company${index}.example`,
        }))
      ),
    /exceeds max 50 companies/
  );
});

test("ATS live-run input is limited to one company and five total records", () => {
  const input = buildAtsActorRunInput(
    { domain: "inmobi.com", companyName: "InMobi" },
    { preferredRoles: ["Engineer"], remoteOnly: false }
  );

  assert.deepEqual(input.companies, ["inmobi.com"]);
  assert.equal(input.maxResultsPerCompany, 5);
  assert.equal(input.maxItems, 5);
});

test("ATS live-run input accepts the InMobi Social Media test profile", () => {
  const input = buildAtsActorRunInput(
    { domain: "inmobi.com", companyName: "InMobi" },
    {
      preferredRoles: ["Manager - Social Media"],
      preferredLocations: ["Bangalore"],
      remoteOnly: false,
    },
  );

  assert.deepEqual(input.companies, ["inmobi.com"]);
  assert.deepEqual(input.titleKeywords, ["Manager - Social Media"]);
  assert.deepEqual(input.locationKeywords, ["Bangalore"]);
  assert.equal(input.maxItems, 5);
});

test("Workday adapter builds board URLs with the verified schema property names", () => {
  const adapter = new WorkdayInputAdapter();
  const input = adapter.buildInput(
    [
      {
        atsPlatform: "workday",
        boardUrl:
          "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite",
      },
    ],
    { preferredRoles: ["Engineer"], preferredLocations: ["US"] }
  );

  assert.deepEqual(input, {
    boards: ["https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite"],
    maxResultsPerCompany: 300,
    includeDescription: false,
    titleKeywords: ["Engineer"],
    locationKeywords: ["US"],
  });
  assert.equal(adapter.validateInput(input), true);
});

test("Workday adapter rejects non-Workday companies and empty board inputs", () => {
  const adapter = new WorkdayInputAdapter();
  assert.throws(() => adapter.buildInput([]), /boards array is empty/);
  assert.throws(
    () =>
      adapter.buildInput([
        {
          atsPlatform: "greenhouse",
          boardUrl: "https://boards.greenhouse.io/example",
        },
      ]),
    /every selected company must have a Workday board URL/
  );
});

test("base actor adapter requires concrete implementations", () => {
  const adapter = new BaseActorAdapter();
  assert.throws(() => adapter.buildInput([], {}), /must be implemented/);
  assert.throws(() => adapter.validateInput({}), /must be implemented/);
  assert.throws(() => adapter.normalizeOutput({}), /must be implemented/);
});
