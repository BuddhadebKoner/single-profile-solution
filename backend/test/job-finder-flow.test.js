import assert from "node:assert/strict";
import test from "node:test";
import { buildPreferencesSnapshot } from "../src/jobs/job-finder/job-finder.service.js";
import {
  buildJobFinderActorInput,
  isJobMatch,
  scoreJobMatch,
  jobSearchProcessorConfig,
} from "../src/jobs/job-finder/job-search.processor.js";

test("profile mapping freezes search roles, locations, categories, and skills", () => {
  const snapshot = buildPreferencesSnapshot({
    currentDesignation: "Backend Engineer",
    currentCity: "Kolkata",
    careerProfile: {
      preferredJobRoles: ["Software Engineer", "Software Engineer"],
      preferredLocations: ["Bengaluru"],
      preferredCompanyCategories: ["software"],
      preferredCompanyDomains: ["inmobi.com"],
      desiredJobType: "Permanent",
      desiredEmploymentType: "Full-time",
    },
    keySkills: [{ skillName: "Node.js" }],
    itSkills: [{ skillName: "MongoDB" }],
    employment: [{ topSkills: ["AWS"] }],
    projects: [{ technologiesUsed: ["React"] }],
  });

  assert.deepEqual(snapshot.preferredJobRoles, [
    "Software Engineer",
    "Backend Engineer",
  ]);
  assert.deepEqual(snapshot.preferredLocations, ["Bengaluru", "Kolkata"]);
  assert.deepEqual(snapshot.preferredCompanyCategories, ["software"]);
  assert.deepEqual(snapshot.preferredCompanyDomains, ["inmobi.com"]);
  assert.deepEqual(snapshot.keySkills, ["Node.js", "MongoDB", "AWS", "React"]);
});

test("job finder builds validated ATS input from frozen companies and preferences", () => {
  const input = buildJobFinderActorInput({
    companiesSnapshot: [
      { domain: "inmobi.com", companyName: "InMobi" },
      { domain: "razorpay.com", companyName: "Razorpay" },
    ],
    preferencesSnapshot: {
      preferredJobRoles: ["Software Engineer"],
      preferredLocations: ["Bengaluru"],
    },
  });

  assert.deepEqual(input.companies, ["inmobi.com", "razorpay.com"]);
  assert.equal(input.titleKeywords, undefined);
  assert.equal(input.locationKeywords, undefined);
  assert.equal(input.includeDescription, true);
  assert.equal(input.maxResultsPerCompany, 100);
  assert.equal(input.maxItems, 1000);
});

test("job match scoring rewards relevant roles, skills, and preferred locations", () => {
  const match = scoreJobMatch(
    {
      title: "Senior Software Engineer",
      description: "Node.js, MongoDB and cloud services",
      location: "Bengaluru",
      isRemote: false,
    },
    {
      preferredJobRoles: ["Software Engineer"],
      preferredLocations: ["Bengaluru"],
      keySkills: ["Node.js", "MongoDB", "AWS"],
    }
  );

  assert.equal(match.roleMatch, true);
  assert.equal(match.locationMatch, true);
  assert.deepEqual(match.matchedSkills, ["Node.js", "MongoDB"]);
  assert.deepEqual(match.missingSkills, ["AWS"]);
  assert.equal(match.score, 90);
});

test("job matching accepts reordered role terms and partial location text", () => {
  const match = scoreJobMatch(
    {
      title: "Social Media Strategist",
      description: "Leads social media strategy and community growth.",
      location: "Bangalore, Karnataka",
      isRemote: false,
    },
    {
      preferredJobRoles: ["Manager - Social Media"],
      preferredLocations: ["Bangalore"],
      keySkills: [],
    },
  );

  assert.equal(match.roleMatch, true);
  assert.equal(match.locationMatch, true);
  assert.equal(match.score, 70);
});

test("job matching ignores a generic title word without matching role terms", () => {
  const match = scoreJobMatch(
    { title: "Sales Manager", location: "Bangalore" },
    {
      preferredJobRoles: ["Manager - Social Media"],
      preferredLocations: ["Bangalore"],
      keySkills: [],
    },
  );

  assert.equal(match.roleMatch, false);
  assert.equal(match.score, 20);
});

test("job matching accepts a score of five and rejects scores below five", () => {
  const match = scoreJobMatch(
    {
      title: "Creative Producer",
      description: "Plans Meta Ads campaigns.",
      location: "Toronto",
      isRemote: false,
    },
    {
      preferredJobRoles: ["Financial Controller"],
      preferredLocations: ["Bangalore"],
      keySkills: [
        "Meta Ads",
        "Google Ads",
        "Campaign Analytics",
        "Growth Experiments",
        "Project Management",
        "Creator Acquisition",
      ],
    }
  );

  assert.equal(match.score, 5);
  assert.equal(isJobMatch(match), true);
  assert.equal(isJobMatch({ score: 4 }), false);
});

test("job finder worker keeps concurrency at one and allows at least 15 minutes", () => {
  assert.equal(jobSearchProcessorConfig.concurrency, 1);
  assert.ok(jobSearchProcessorConfig.timeoutMs >= 15 * 60 * 1000);
});
