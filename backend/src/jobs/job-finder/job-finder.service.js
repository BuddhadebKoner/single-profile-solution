import { isValidObjectId } from "mongoose";
import { User } from "../../models/user.model.js";
import { SearchSession } from "../../models/search-session.model.js";
import { ActorExecution } from "../../models/actor-execution.model.js";
import { SearchSessionJobLink } from "../../models/search-session-job-link.model.js";
import { ACTOR_REGISTRY } from "../../actor-platform/actor-registry.config.js";
import { getCompaniesForProfile } from "../companies/company-selector.service.js";
import { env } from "../../config/env.config.js";
import { cancelQueuedJob, enqueueSearchSession } from "./job-finder.queue.js";

const MAX_COMPANIES_PER_SEARCH = Math.min(
  env.jobFinderMaxCompanies,
  ACTOR_REGISTRY.ats.maxCompaniesPerRun
);

function httpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function uniqueStrings(values) {
  return [
    ...new Set(
      values
        .filter((value) => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean)
    ),
  ];
}

export function buildPreferencesSnapshot(profile) {
  const careerProfile = profile.careerProfile || {};
  const preferredJobRoles = uniqueStrings([
    ...(careerProfile.preferredJobRoles || []),
    careerProfile.jobRole,
    profile.currentDesignation,
  ]);
  const preferredLocations = uniqueStrings([
    ...(careerProfile.preferredLocations || []),
    profile.currentCity,
  ]);
  const keySkills = uniqueStrings([
    ...(profile.keySkills || []).map((skill) => skill.skillName),
    ...(profile.itSkills || []).map((skill) => skill.skillName),
    ...(profile.employment || []).flatMap((item) => item.topSkills || []),
    ...(profile.projects || []).flatMap((item) => item.technologiesUsed || []),
  ]);

  return {
    careerProfile: {
      preferredJobRoles,
      preferredLocations,
      preferredCompanyCategories:
        careerProfile.preferredCompanyCategories || [],
      preferredCompanyDomains: careerProfile.preferredCompanyDomains || [],
      desiredJobType: careerProfile.desiredJobType || null,
      desiredEmploymentType: careerProfile.desiredEmploymentType || null,
    },
    preferredJobRoles,
    preferredLocations,
    preferredCompanyCategories: careerProfile.preferredCompanyCategories || [],
    preferredCompanyDomains: careerProfile.preferredCompanyDomains || [],
    keySkills,
  };
}

export async function createSearchSession(profileId) {
  const profile = await User.findById(profileId)
    .select(
      "careerProfile keySkills itSkills employment projects currentDesignation currentCity"
    )
    .lean();
  if (!profile) throw httpError("user profile not found", 404);

  const activeSession = await SearchSession.findOne({
    activeProfileId: profileId,
  });
  if (activeSession) {
    return { session: activeSession, reused: true };
  }

  const preferencesSnapshot = buildPreferencesSnapshot(profile);
  if (!preferencesSnapshot.preferredJobRoles.length) {
    throw httpError(
      "Add a preferred job role or job role to your profile before searching",
      400
    );
  }

  const companies = await getCompaniesForProfile(profile);
  if (!companies.length) {
    throw httpError(
      "No enabled company sources match the selected profile preferences",
      400
    );
  }

  const supportedCompanies = companies.filter((company) =>
    ACTOR_REGISTRY.ats.supports.includes(company.atsPlatform)
  );
  if (!supportedCompanies.length) {
    throw httpError(
      "Configured companies are not supported by the currently enabled job search actors",
      422
    );
  }

  const selectedCompanies = supportedCompanies.slice(
    0,
    MAX_COMPANIES_PER_SEARCH
  );
  const warnings = [];
  const unsupportedCount = companies.length - supportedCompanies.length;
  const excessCount = supportedCompanies.length - selectedCompanies.length;
  if (unsupportedCount > 0) {
    warnings.push(
      `${unsupportedCount} matching company sources use ATS platforms not currently supported by the job search worker`
    );
  }
  if (excessCount > 0) {
    warnings.push(
      `Search limited to ${MAX_COMPANIES_PER_SEARCH} company sources`
    );
  }

  try {
    const session = await SearchSession.create({
      profileId,
      triggeredBy: profileId,
      activeProfileId: profileId,
      preferencesSnapshot,
      companiesSelected: selectedCompanies.map((company) => company._id),
      companiesSnapshot: selectedCompanies.map((company) => ({
        companyName: company.companyName,
        domain: company.domain,
        atsPlatform: company.atsPlatform,
        boardUrl: company.boardUrl,
      })),
      warnings,
      totals: { companiesSelected: selectedCompanies.length },
    });
    return { session, reused: false };
  } catch (error) {
    if (error.code !== 11000) throw error;
    const racedSession = await SearchSession.findOne({
      activeProfileId: profileId,
    });
    if (!racedSession) throw error;
    return { session: racedSession, reused: true };
  }
}

export async function getOwnedSearchSession(profileId, sessionId) {
  if (!isValidObjectId(sessionId)) {
    throw httpError("invalid search session id", 400);
  }
  const session = await SearchSession.findOne({
    _id: sessionId,
    profileId,
  }).lean();
  if (!session) throw httpError("search session not found", 404);
  return session;
}

export async function getCurrentSearchSession(profileId) {
  return (
    (await SearchSession.findOne({ activeProfileId: profileId }).sort({
      createdAt: -1,
    })) || (await SearchSession.findOne({ profileId }).sort({ createdAt: -1 }))
  );
}

export async function queueSession(session) {
  const job = await enqueueSearchSession(session);
  await SearchSession.updateOne(
    { _id: session._id, status: "QUEUED" },
    { $set: { queueJobId: job.id } }
  );
  return job;
}

export async function getSearchHistory(profileId, limit = 20) {
  return SearchSession.find({ profileId })
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(Number(limit) || 20, 1), 50))
    .lean();
}

export async function getSearchProgress(profileId, sessionId) {
  const session = await getOwnedSearchSession(profileId, sessionId);
  const actorExecutions = await ActorExecution.find({
    searchSessionId: session._id,
  })
    .sort({ createdAt: 1 })
    .lean();
  return { session, actorExecutions };
}

export async function cancelSearch(profileId, sessionId) {
  const session = await getOwnedSearchSession(profileId, sessionId);
  if (
    !["QUEUED", "RUNNING", "RETRYING", "PROCESSING"].includes(session.status)
  ) {
    throw httpError("search session is not active", 409);
  }

  const jobId = session.queueJobId || `search-${session._id}`;
  const queueResult = await cancelQueuedJob(jobId);
  if (
    queueResult.removed ||
    ((!queueResult.found ||
      ["completed", "failed"].includes(queueResult.state)) &&
      session.status === "QUEUED")
  ) {
    await SearchSession.updateOne(
      { _id: session._id },
      {
        $set: { status: "CANCELLED", completedAt: new Date() },
        $unset: { activeProfileId: "", workerHeartbeatAt: "" },
      }
    );
  } else {
    await SearchSession.updateOne(
      { _id: session._id },
      { $set: { cancelRequestedAt: new Date() } }
    );
  }
  return SearchSession.findById(session._id).lean();
}

export async function getSearchResults(profileId, sessionId) {
  const session = await getOwnedSearchSession(profileId, sessionId);
  const links = await SearchSessionJobLink.find({
    profileId,
    searchSessionId: session._id,
    expiresAt: { $gt: new Date() },
  })
    .populate({
      path: "jobResultId",
      match: { status: { $ne: "DISMISSED" } },
    })
    .lean();
  const jobs = links
    .map((link) => link.jobResultId)
    .filter(Boolean)
    .sort(
      (left, right) =>
        (right.match?.score || 0) - (left.match?.score || 0) ||
        (right.postedAt?.getTime() || 0) - (left.postedAt?.getTime() || 0) ||
        (right.collectedAt?.getTime() || 0) - (left.collectedAt?.getTime() || 0)
    );
  return { session, jobs };
}
