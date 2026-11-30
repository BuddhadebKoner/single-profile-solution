import mongoose from "mongoose";
import { env } from "../src/config/env.config.js";
import { detectAndAddCompany } from "../src/jobs/companies/company.service.js";
import { INDIA_COMPANY_SEEDS } from "../src/jobs/companies/company-seed.config.js";
import { connectDB } from "../src/utils/database.util.js";

const requestedDomains = process.argv.slice(2);
const seeds = requestedDomains.length
  ? requestedDomains.map(
      (domain) =>
        INDIA_COMPANY_SEEDS.find(
          (seed) => seed.domain.toLowerCase() === domain.trim().toLowerCase()
        ) ?? { domain }
    )
  : INDIA_COMPANY_SEEDS;

if (!env.apifyApiToken) {
  console.error("Set APIFY_API_TOKEN before seeding company sources");
  process.exitCode = 1;
} else {
  try {
    await connectDB();
    const failures = [];
    for (const seed of seeds) {
      try {
        const company = await detectAndAddCompany(seed);
        console.log(`Seeded ${company.companyName} (${company.atsPlatform})`);
      } catch (error) {
        failures.push(seed.domain);
        console.error(`Could not seed ${seed.domain}: ${error.message}`);
      }
    }

    console.log(
      `Company seed complete: ${seeds.length - failures.length} succeeded, ${failures.length} failed`
    );
    if (failures.length) process.exitCode = 1;
  } catch (error) {
    console.error(`Company seed failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
