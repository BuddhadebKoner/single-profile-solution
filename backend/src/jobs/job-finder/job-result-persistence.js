import { JobResult } from "../../models/job-result.model.js";
import { SearchSessionJobLink } from "../../models/search-session-job-link.model.js";

const WRITE_BATCH_SIZE = 100;

async function bulkWriteBatches(model, operations) {
  for (let index = 0; index < operations.length; index += WRITE_BATCH_SIZE) {
    await model.bulkWrite(
      operations.slice(index, index + WRITE_BATCH_SIZE),
      { ordered: false }
    );
  }
}

export async function persistMatchedJobs({
  profileId,
  searchSessionId,
  matches,
  expiresAt,
}) {
  if (!matches.length) return 0;

  const resultWrites = matches.map(({ job, match }) => ({
    updateOne: {
      filter: {
        profileId,
        sourceActor: job.sourceActor,
        externalId: job.externalId,
      },
      update: {
        $set: {
          ...job,
          profileId,
          searchSessionId,
          match,
          collectedAt: new Date(),
          expiresAt,
        },
        $setOnInsert: { status: "ACTIVE", availability: "UNVERIFIED" },
      },
      upsert: true,
    },
  }));
  let duplicateJobsRemoved = 0;
  for (let index = 0; index < resultWrites.length; index += WRITE_BATCH_SIZE) {
    const batch = resultWrites.slice(index, index + WRITE_BATCH_SIZE);
    const result = await JobResult.bulkWrite(batch, { ordered: false });
    duplicateJobsRemoved += batch.length - result.upsertedCount;
  }

  const savedJobs = await JobResult.find({
    profileId,
    $or: matches.map(({ job }) => ({
      sourceActor: job.sourceActor,
      externalId: job.externalId,
    })),
  })
    .select("_id")
    .lean();
  const linkWrites = savedJobs.map((savedJob) => ({
    updateOne: {
      filter: {
        searchSessionId,
        jobResultId: savedJob._id,
      },
      update: {
        $setOnInsert: {
          profileId,
          searchSessionId,
          jobResultId: savedJob._id,
          expiresAt,
        },
      },
      upsert: true,
    },
  }));
  await bulkWriteBatches(SearchSessionJobLink, linkWrites);

  return duplicateJobsRemoved;
}
