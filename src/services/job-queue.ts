import { prisma } from "@/lib/prisma";

export async function enqueueJob(params: {
  workspaceId?: string | null;
  jobType: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  runAt?: Date;
  priority?: number;
  maxAttempts?: number;
}) {
  const existing = await prisma.queuedJob.findUnique({
    where: { idempotencyKey: params.idempotencyKey },
  });
  if (existing) return existing;

  return prisma.queuedJob.create({
    data: {
      workspaceId: params.workspaceId ?? null,
      jobType: params.jobType,
      payloadJson: JSON.stringify(params.payload),
      idempotencyKey: params.idempotencyKey,
      runAt: params.runAt ?? new Date(),
      priority: params.priority ?? 5,
      maxAttempts: params.maxAttempts ?? 5,
    },
  });
}

export async function claimPendingJobs(workerId: string, batchSize = 20) {
  const now = new Date();
  const staleLease = new Date(now.getTime() - 5 * 60 * 1000);

  // Release any jobs whose worker crashed mid-processing
  await prisma.queuedJob.updateMany({
    where: {
      status: "PROCESSING",
      lockedAt: { lt: staleLease },
    },
    data: {
      status: "PENDING",
      lockedAt: null,
      lockedBy: null,
    },
  });

  const candidates = await prisma.queuedJob.findMany({
    where: {
      status: "PENDING",
      runAt: { lte: now },
    },
    orderBy: [{ priority: "asc" }, { runAt: "asc" }],
    take: batchSize,
  });

  const claimed = [];
  for (const job of candidates) {
    const res = await prisma.queuedJob.updateMany({
      where: { id: job.id, status: "PENDING" },
      data: {
        status: "PROCESSING",
        lockedAt: now,
        lockedBy: workerId,
        attempts: { increment: 1 },
      },
    });
    if (res.count === 1) {
      claimed.push({ ...job, attempts: job.attempts + 1 });
    }
  }

  return claimed;
}

export async function completeJob(jobId: string) {
  await prisma.queuedJob.update({
    where: { id: jobId },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      lockedAt: null,
      lockedBy: null,
    },
  });
}

export async function failJob(
  jobId: string,
  attempts: number,
  maxAttempts: number,
  error: string,
  permanent = false
) {
  const isDead = permanent || attempts >= maxAttempts;
  const backoffSeconds = Math.min(3600, Math.pow(2, attempts) * 15);
  const nextRun = new Date(Date.now() + backoffSeconds * 1000);

  await prisma.queuedJob.update({
    where: { id: jobId },
    data: {
      status: isDead ? "DEAD_LETTER" : "PENDING",
      lastError: error.slice(0, 1000),
      runAt: isDead ? undefined : nextRun,
      lockedAt: null,
      lockedBy: null,
    },
  });
}
