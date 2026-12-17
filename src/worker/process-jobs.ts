import os from "os";
import { claimPendingJobs, completeJob, failJob } from "@/services/job-queue";
import { executeCampaignRecipientJob } from "@/services/campaigns";
import { executeAutomationStepJob } from "@/services/automations";

export async function processBatch(batchSize = 25) {
  const workerId = `${os.hostname()}-${process.pid}`;
  const jobs = await claimPendingJobs(workerId, batchSize);
  let succeeded = 0;
  let failed = 0;

  for (const job of jobs) {
    try {
      const payload = JSON.parse(job.payloadJson) as Record<string, string>;

      if (job.jobType === "CAMPAIGN_SEND_RECIPIENT") {
        await executeCampaignRecipientJob({
          workspaceId: job.workspaceId!,
          campaignId: payload.campaignId,
          contactId: payload.contactId,
        });
      } else if (job.jobType === "AUTOMATION_STEP") {
        await executeAutomationStepJob(payload.executionId);
      }

      await completeJob(job.id);
      succeeded++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Job execution failed";
      await failJob(job.id, job.attempts, job.maxAttempts, msg);
      failed++;
    }
  }

  return { claimed: jobs.length, succeeded, failed };
}
