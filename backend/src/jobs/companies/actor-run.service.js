import { isValidObjectId } from "mongoose";
import { ACTOR_REGISTRY } from "../../actor-platform/actor-registry.config.js";
import { runActor } from "../../actor-platform/apify.client.js";
import { AtsInputAdapter } from "../../actor-platform/adapters/scraper/ats/ats.input.js";
import { AtsOutputAdapter } from "../../actor-platform/adapters/scraper/ats/ats.output.js";
import { SearchSession } from "../../models/search-session.model.js";
import { User } from "../../models/user.model.js";
import { buildPreferencesSnapshot } from "../job-finder/job-finder.service.js";
import {
  isJobMatch,
  MINIMUM_MATCH_SCORE,
  scoreJobMatch,
} from "../job-finder/job-matching.js";
import { persistMatchedJobs } from "../job-finder/job-result-persistence.js";
import { ActorRun } from "./actor-run.model.js";
import { Company } from "./company.model.js";

const MAX_TEST_ITEMS = 5;
const atsInputAdapter = new AtsInputAdapter();
const atsOutputAdapter = new AtsOutputAdapter();

function httpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function validateProfileSnapshot(profileSnapshot) {
  if (
    profileSnapshot === null ||
    typeof profileSnapshot !== "object" ||
    Array.isArray(profileSnapshot)
  ) {
    throw httpError("profileSnapshot must be an object", 400);
  }
}

function getProfilePreferences(profile, profileSnapshot) {
  const careerPreferences = profileSnapshot.careerProfile ?? profileSnapshot;
  const preferredJobRoles =
    careerPreferences.preferredJobRoles ??
    careerPreferences.preferredRoles ??
    profile.careerProfile?.preferredJobRoles;
  const preferredLocations =
    careerPreferences.preferredLocations ??
    profile.careerProfile?.preferredLocations;
  return buildPreferencesSnapshot({
    ...profile,
    careerProfile: {
      ...profile.careerProfile,
      preferredJobRoles,
      preferredLocations,
    },
  });
}

async function updateSessionAfterActorError(sessionId, error) {
  const completedAt = new Date();
  await SearchSession.updateOne(
    { _id: sessionId },
    {
      $set: {
        status: "FAILED",
        completedAt,
        lastError: error.message,
        "actorRuns.0.status": "FAILED",
        "actorRuns.0.completedAt": completedAt,
        "actorRuns.0.error": error.message,
      },
      $unset: { activeProfileId: "" },
    }
  );
}

export function buildAtsActorRunInput(company, profileSnapshot = {}) {
  const input = atsInputAdapter.buildInput([company], profileSnapshot);
  input.maxResultsPerCompany = MAX_TEST_ITEMS;
  input.maxItems = MAX_TEST_ITEMS;
  atsInputAdapter.validateInput(input);
  return input;
}

export async function runAtsActor(
  { companyId, profileSnapshot = {} } = {},
  profileId
) {
  if (!isValidObjectId(companyId)) {
    throw httpError("select one valid company", 400);
  }
  if (!isValidObjectId(profileId)) {
    throw httpError("authenticated user profile is required", 401);
  }
  validateProfileSnapshot(profileSnapshot);

  const company = await Company.findOne({ _id: companyId, enabled: true });
  if (!company) {
    throw httpError("company is missing or disabled", 400);
  }

  const actor = ACTOR_REGISTRY.ats;
  if (!actor.enabled) throw httpError("ATS scraper actor is disabled", 503);
  if (!actor.supports.includes(company.atsPlatform)) {
    throw httpError(
      `${company.atsPlatform} is not supported by the ATS scraper actor`,
      400
    );
  }

  const profile = await User.findById(profileId)
    .select(
      "careerProfile keySkills itSkills employment projects currentDesignation currentCity"
    )
    .lean();
  if (!profile) throw httpError("user profile not found", 404);
  const preferencesSnapshot = getProfilePreferences(profile, profileSnapshot);
  if (!preferencesSnapshot.preferredJobRoles.length) {
    throw httpError(
      "Add a preferred job role or job role to your profile before searching",
      400
    );
  }
  if (
    await SearchSession.findOne({ activeProfileId: profileId }).select("_id")
  ) {
    throw httpError(
      "A Job Finder search is already active for this profile",
      409
    );
  }

  const input = buildAtsActorRunInput(company, profileSnapshot);
  const startedAt = new Date();
  let session;
  try {
    session = await SearchSession.create({
      profileId,
      triggeredBy: profileId,
      activeProfileId: profileId,
      status: "RUNNING",
      preferencesSnapshot,
      companiesSelected: [company._id],
      companiesSnapshot: [
        {
          companyName: company.companyName,
          domain: company.domain,
          atsPlatform: company.atsPlatform,
          boardUrl: company.boardUrl,
        },
      ],
      totals: { companiesSelected: 1, actorsStarted: 1 },
      actorRuns: [
        {
          actorKey: "ats",
          actorId: actor.actorId,
          status: "STARTING",
          companiesInput: input.companies,
          startedAt,
        },
      ],
      startedAt,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw httpError(
        "A Job Finder search is already active for this profile",
        409
      );
    }
    throw error;
  }

  let rawItems;
  try {
    rawItems = await runActor(actor.actorId, input);
    if (!Array.isArray(rawItems)) {
      throw httpError("ATS scraper returned a non-array dataset response", 502);
    }
  } catch (error) {
    await updateSessionAfterActorError(session._id, error);
    throw error;
  }

  try {
    const run = await ActorRun.create({
      actorKey: "ats",
      actorId: actor.actorId,
      companyNames: [company.companyName],
      input,
      itemCount: rawItems.length,
      rawItems: rawItems.slice(0, MAX_TEST_ITEMS),
    });
    const unique = new Set();
    const matchedJobs = [];
    let collectedRecords = 0;
    let jobsRejected = 0;
    let duplicateJobsRemoved = 0;
    for (const raw of rawItems) {
      let normalized;
      try {
        normalized = atsOutputAdapter.normalizeOutput(raw);
      } catch {
        jobsRejected += 1;
        continue;
      }
      if (!normalized) {
        jobsRejected += 1;
        continue;
      }
      collectedRecords += 1;
      const dedupeKey = `${normalized.sourceActor}:${normalized.externalId}`;
      if (unique.has(dedupeKey)) {
        duplicateJobsRemoved += 1;
        continue;
      }
      unique.add(dedupeKey);
      const match = scoreJobMatch(normalized, preferencesSnapshot);
      if (isJobMatch(match)) {
        matchedJobs.push({ job: normalized, match });
      } else {
        jobsRejected += 1;
      }
    }

    const resultExpiresAt = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
    duplicateJobsRemoved += await persistMatchedJobs({
      profileId,
      searchSessionId: session._id,
      matches: matchedJobs,
      expiresAt: resultExpiresAt,
    });
    const completedAt = new Date();
    await SearchSession.updateOne(
      { _id: session._id },
      {
        $set: {
          status: "COMPLETED",
          completedAt,
          "actorRuns.0.status": "SUCCEEDED",
          "actorRuns.0.completedAt": completedAt,
          "totals.jobsCollected": collectedRecords,
          "totals.jobsProcessed": rawItems.length,
          "totals.jobsMatched": matchedJobs.length,
          "totals.jobsRejected": jobsRejected,
          "totals.duplicateJobsRemoved": duplicateJobsRemoved,
        },
        $unset: { activeProfileId: "" },
      }
    );
    return {
      run,
      sessionId: String(session._id),
      matchedCount: matchedJobs.length,
      rejectedCount: jobsRejected,
      minimumMatchScore: MINIMUM_MATCH_SCORE,
    };
  } catch (error) {
    const completedAt = new Date();
    await SearchSession.updateOne(
      { _id: session._id },
      {
        $set: {
          status: "PARTIAL",
          completedAt,
          lastError: error.message,
          "actorRuns.0.status": "SUCCEEDED",
          "actorRuns.0.completedAt": completedAt,
        },
        $unset: { activeProfileId: "" },
      }
    );
    throw error;
  }
}

export async function getRecentActorRuns() {
  return ActorRun.find().sort({ createdAt: -1 }).limit(25).lean();
}
