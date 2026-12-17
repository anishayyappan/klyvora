import { prisma } from "./prisma";

export async function recordAuditLog(params: {
  workspaceId?: string | null;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  await prisma.auditLog.create({
    data: {
      workspaceId: params.workspaceId ?? null,
      userId: params.userId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      detailsJson: JSON.stringify(params.details ?? {}),
      ipAddress: params.ipAddress ?? null,
    },
  });
}
