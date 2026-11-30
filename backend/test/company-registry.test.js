import assert from "node:assert/strict";
import test from "node:test";
import { Company } from "../src/jobs/companies/company.model.js";
import {
  getAvailableCompanies,
  normalizeCompanyDomain,
} from "../src/jobs/companies/company.service.js";
import { buildAtsFinderInput } from "../src/actor-platform/adapters/utility/ats-finder/ats-finder.input.js";
import { getCompaniesForProfile } from "../src/jobs/companies/company-selector.service.js";
import { INDIA_COMPANY_SEEDS } from "../src/jobs/companies/company-seed.config.js";
import { COMPANY_CATEGORIES } from "../src/constants/company.constants.js";
import { normalizeAtsFinderOutput } from "../src/actor-platform/adapters/utility/ats-finder/ats-finder.output.js";

test("company domain normalization accepts hostnames and rejects paths", () => {
  assert.equal(
    normalizeCompanyDomain("https://www.razorpay.com"),
    "razorpay.com"
  );
  assert.throws(() => normalizeCompanyDomain("razorpay.com/careers"), {
    status: 400,
  });
});

test("ATS finder output accepts only supported platform and valid board URL", () => {
  assert.deepEqual(
    normalizeAtsFinderOutput([
      {
        atsPlatform: "Greenhouse",
        boardUrl: "https://boards.greenhouse.io/acme",
      },
    ]),
    { atsPlatform: "greenhouse", boardUrl: "https://boards.greenhouse.io/acme" }
  );
  assert.throws(
    () =>
      normalizeAtsFinderOutput({
        atsPlatform: "unknown",
        boardUrl: "https://jobs.example.com",
      }),
    { status: 502 }
  );
});

test("ATS finder adapter uses the actor's documented companies input", () => {
  assert.deepEqual(buildAtsFinderInput("razorpay.com"), {
    companies: ["razorpay.com"],
    onlyIfHiring: false,
    maxItems: 1,
  });
});

test("ATS finder output unwraps the actor's JSON results field", () => {
  assert.deepEqual(
    normalizeAtsFinderOutput({
      results: JSON.stringify({
        company: "razorpay.com",
        atsFound: true,
        atsPlatform: "greenhouse",
        boardUrl: "https://boards.greenhouse.io/razorpay",
      }),
    }),
    {
      atsPlatform: "greenhouse",
      boardUrl: "https://boards.greenhouse.io/razorpay",
    }
  );
});

test("ATS finder reports negative detection separately from malformed output", () => {
  assert.throws(
    () => normalizeAtsFinderOutput({ atsFound: false }),
    /no supported public ATS board/
  );
});

test("company schema uses the required collection and validates its taxonomy", async () => {
  const company = new Company({
    companyName: "Example",
    domain: "example.com",
    atsPlatform: "greenhouse",
    boardUrl: "https://boards.greenhouse.io/example",
    categories: ["software"],
  });

  await company.validate();
  assert.equal(company.collection.collectionName, "jobfinder_company_sources");
  assert.equal(company.enabled, true);
  assert.equal(company.lastTestedAt, null);
  assert.equal(company.lastSuccessfulRunAt, null);

  const invalidCompany = new Company({
    companyName: "Invalid",
    domain: "invalid.example",
    atsPlatform: "greenhouse",
    boardUrl: "https://jobs.example.com",
    categories: ["other"],
  });
  await assert.rejects(invalidCompany.validate(), /categories/);
});

test("available company options return enabled domains without admin fields", async () => {
  const originalFind = Company.find;
  let filter;
  let projection;
  let sort;
  Company.find = (query) => {
    filter = query;
    return {
      select(value) {
        projection = value;
        return this;
      },
      sort(value) {
        sort = value;
        return this;
      },
      lean() {
        return Promise.resolve([
          {
            _id: "company-id",
            companyName: "InMobi",
            domain: "inmobi.com",
          },
        ]);
      },
    };
  };

  try {
    const companies = await getAvailableCompanies();
    assert.deepEqual(filter, { enabled: true });
    assert.equal(projection, "_id companyName domain");
    assert.deepEqual(sort, { companyName: 1 });
    assert.deepEqual(companies, [
      {
        _id: "company-id",
        companyName: "InMobi",
        domain: "inmobi.com",
      },
    ]);
  } finally {
    Company.find = originalFind;
  }
});

test("profile company selection does not return all companies without preferences", async () => {
  assert.deepEqual(await getCompaniesForProfile({ careerProfile: {} }), []);
});

test("India seed candidates stay within the requested size and shared taxonomy", () => {
  assert.ok(
    INDIA_COMPANY_SEEDS.length >= 20 && INDIA_COMPANY_SEEDS.length <= 30
  );
  assert.equal(
    new Set(INDIA_COMPANY_SEEDS.map(({ domain }) => domain)).size,
    INDIA_COMPANY_SEEDS.length
  );
  assert.ok(
    INDIA_COMPANY_SEEDS.flatMap(({ categories }) => categories).every(
      (category) => COMPANY_CATEGORIES.includes(category)
    )
  );
});
