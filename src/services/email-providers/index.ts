import { prisma } from "@/lib/prisma";
import { decryptJson } from "@/lib/crypto";
import { suppressAndUnsubscribe } from "@/services/audience";
import { SesApiProvider, type SesApiCredentials } from "./ses-api";
import { SmtpProvider, type SmtpCredentials } from "./smtp";
import type { EmailProvider, NormalizedFeedbackEvent } from "./types";

export function buildEmailProvider(
  providerType: string,
  encryptedCredentials: string
): EmailProvider {
  const creds = decryptJson<Record<string, unknown>>(encryptedCredentials);

  if (providerType === "SES_API") {
    return new SesApiProvider({
      region: String(creds.region || "ap-south-1"),
      accessKeyId: String(creds.accessKeyId || ""),
      secretAccessKey: String(creds.secretAccessKey || ""),
      configurationSet: creds.configurationSet
        ? String(creds.configurationSet)
        : undefined,
    } satisfies SesApiCredentials);
  }

  return new SmtpProvider({
    host: String(creds.host || ""),
    port: Number(creds.port || 587),
    username: String(creds.username || ""),
    password: String(creds.password || ""),
    secure: Boolean(creds.secure),
  } satisfies SmtpCredentials);
}

export async function getActiveWorkspaceProvider(workspaceId: string) {
  const config = await prisma.providerConfiguration.findFirst({
    where: { workspaceId, isActive: true },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  if (!config) return null;
  return {
    config,
    provider: buildEmailProvider(config.providerType, config.encryptedCredentials),
  };
}

export async function processNormalizedFeedbackEvents(params: {
  workspaceId: string;
  providerType: string;
  events: NormalizedFeedbackEvent[];
}) {
  let processed = 0;

  for (const ev of params.events) {
    const existing = await prisma.providerEvent.findUnique({
      where: { idempotencyKey: ev.idempotencyKey },
    });
    if (existing) continue;

    await prisma.providerEvent.create({
      data: {
        workspaceId: params.workspaceId,
        providerType: params.providerType,
        eventType: ev.eventType,
        providerMessageId: ev.providerMessageId ?? null,
        recipientEmail: ev.recipientEmail ?? null,
        idempotencyKey: ev.idempotencyKey,
        rawPayload: ev.rawPayload,
      },
    });

    if (ev.providerMessageId) {
      const logStatus =
        ev.eventType === "DELIVERY"
          ? "DELIVERED"
          : ev.eventType === "HARD_BOUNCE"
          ? "BOUNCED_HARD"
          : ev.eventType === "SOFT_BOUNCE"
          ? "BOUNCED_SOFT"
          : ev.eventType === "COMPLAINT"
          ? "COMPLAINED"
          : ev.eventType === "REJECT"
          ? "REJECTED"
          : "ACCEPTED";

      await prisma.emailDeliveryLog.updateMany({
        where: {
          workspaceId: params.workspaceId,
          providerMessageId: ev.providerMessageId,
        },
        data: {
          status: logStatus,
          ...(ev.eventType === "DELIVERY" ? { deliveredAt: new Date() } : {}),
        },
      });

      const recipient = await prisma.campaignRecipient.findFirst({
        where: { providerMessageId: ev.providerMessageId },
      });

      if (recipient) {
        if (ev.eventType === "DELIVERY") {
          await prisma.$transaction([
            prisma.campaignRecipient.update({
              where: { id: recipient.id },
              data: { status: "DELIVERED", deliveredAt: new Date() },
            }),
            prisma.campaign.update({
              where: { id: recipient.campaignId },
              data: { deliveredCount: { increment: 1 } },
            }),
          ]);
        } else if (
          ev.eventType === "HARD_BOUNCE" ||
          ev.eventType === "SOFT_BOUNCE"
        ) {
          await prisma.$transaction([
            prisma.campaignRecipient.update({
              where: { id: recipient.id },
              data: { status: "BOUNCED" },
            }),
            prisma.campaign.update({
              where: { id: recipient.campaignId },
              data: { bounceCount: { increment: 1 } },
            }),
          ]);
        } else if (ev.eventType === "COMPLAINT") {
          await prisma.$transaction([
            prisma.campaignRecipient.update({
              where: { id: recipient.id },
              data: { status: "COMPLAINED" },
            }),
            prisma.campaign.update({
              where: { id: recipient.campaignId },
              data: { complaintCount: { increment: 1 } },
            }),
          ]);
        }
      }
    }

    // Hard bounces and complaints must immediately suppress future marketing sends
    if (
      ev.recipientEmail &&
      (ev.eventType === "HARD_BOUNCE" || ev.eventType === "COMPLAINT")
    ) {
      await suppressAndUnsubscribe({
        workspaceId: params.workspaceId,
        email: ev.recipientEmail,
        reason: ev.eventType === "HARD_BOUNCE" ? "HARD_BOUNCE" : "COMPLAINT",
        details: `Provider feedback (${params.providerType})`,
      });
    }

    processed++;
  }

  return { processed };
}
