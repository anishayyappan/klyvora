import { prisma } from "@/lib/prisma";
import { isContactEligibleForMarketing } from "@/services/audience";
import { evaluateWorkspaceSegment, type SegmentDefinition } from "@/services/segmentation";
import { enqueueJob } from "@/services/job-queue";
import { getActiveWorkspaceProvider } from "@/services/email-providers";
import { interpolateVariables } from "@/services/email-builder";

export async function queueCampaignSend(params: {
  workspaceId: string;
  campaignId: string;
}) {
  const campaign = await prisma.campaign.findFirst({
    where: { id: params.campaignId, workspaceId: params.workspaceId },
    include: { segment: true },
  });
  if (!campaign) throw new Error("Campaign not found");

  if (!["DRAFT", "SCHEDULED", "PAUSED"].includes(campaign.status)) {
    throw new Error(`Cannot launch campaign in status ${campaign.status}`);
  }

  // Safety gate: require configured active provider
  const activeProvider = await getActiveWorkspaceProvider(params.workspaceId);
  if (!activeProvider) {
    throw new Error("Configure an active email provider before launching a campaign.");
  }

  let contactIds: string[] = [];
  if (campaign.segment) {
    const def = JSON.parse(campaign.segment.definitionJson) as SegmentDefinition;
    const evalRes = await evaluateWorkspaceSegment(params.workspaceId, def);
    contactIds = evalRes.contactIds;
  } else if (campaign.listId) {
    const members = await prisma.contactListMember.findMany({
      where: { listId: campaign.listId },
      select: { contactId: true },
    });
    contactIds = members.map((m) => m.contactId);
  } else {
    const subs = await prisma.contact.findMany({
      where: {
        workspaceId: params.workspaceId,
        deletedAt: null,
        subscriptionStatus: "SUBSCRIBED",
      },
      select: { id: true },
    });
    contactIds = subs.map((s) => s.id);
  }

  const uniqueIds = Array.from(new Set(contactIds));
  const smartCutoff =
    campaign.smartSendingHours && campaign.smartSendingHours > 0
      ? new Date(Date.now() - campaign.smartSendingHours * 60 * 60 * 1000)
      : null;

  let queuedCount = 0;

  for (const contactId of uniqueIds) {
    const eligibility = await isContactEligibleForMarketing(
      params.workspaceId,
      contactId
    );
    if (!eligibility.eligible) continue;

    if (smartCutoff) {
      const recentlySent = await prisma.emailDeliveryLog.findFirst({
        where: {
          workspaceId: params.workspaceId,
          contactId,
          messageType: "MARKETING",
          sentAt: { gte: smartCutoff },
        },
        select: { id: true },
      });
      if (recentlySent) continue;
    }

    await prisma.campaignRecipient.upsert({
      where: {
        campaignId_contactId: { campaignId: campaign.id, contactId },
      },
      update: { status: "QUEUED" },
      create: {
        campaignId: campaign.id,
        contactId,
        status: "QUEUED",
      },
    });

    await enqueueJob({
      workspaceId: params.workspaceId,
      jobType: "CAMPAIGN_SEND_RECIPIENT",
      payload: { campaignId: campaign.id, contactId },
      idempotencyKey: `campaign:${campaign.id}:contact:${contactId}`,
      runAt: campaign.scheduledAt ?? new Date(),
    });
    queuedCount++;
  }

  await prisma.campaign.update({
    where: { id: campaign.id },
    data: {
      status: queuedCount > 0 ? "QUEUED" : "COMPLETED",
      totalRecipients: queuedCount,
      startedAt: new Date(),
      ...(queuedCount === 0 ? { completedAt: new Date() } : {}),
    },
  });

  return { queuedCount };
}

export async function executeCampaignRecipientJob(params: {
  workspaceId: string;
  campaignId: string;
  contactId: string;
}) {
  const campaign = await prisma.campaign.findFirst({
    where: { id: params.campaignId, workspaceId: params.workspaceId },
  });
  if (!campaign || campaign.status === "PAUSED" || campaign.status === "CANCELLED") {
    return { skipped: true, reason: "CAMPAIGN_NOT_ACTIVE" };
  }

  // Re-check consent & suppression immediately before sending
  const eligibility = await isContactEligibleForMarketing(
    params.workspaceId,
    params.contactId
  );
  const contact = await prisma.contact.findUnique({
    where: { id: params.contactId },
  });

  if (!eligibility.eligible || !contact) {
    await prisma.campaignRecipient.updateMany({
      where: { campaignId: params.campaignId, contactId: params.contactId },
      data: {
        status: "SKIPPED",
        skipReason: eligibility.reason || "INELIGIBLE",
      },
    });
    return { skipped: true, reason: eligibility.reason };
  }

  const activeProvider = await getActiveWorkspaceProvider(params.workspaceId);
  if (!activeProvider) {
    throw new Error("No active email provider configured");
  }

  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const unsubscribeUrl = `${appUrl}/api/contacts/unsubscribe?w=${params.workspaceId}&c=${contact.id}`;
  const vars = {
    first_name: contact.firstName || "there",
    last_name: contact.lastName || "",
    email: contact.email,
    unsubscribe_url: unsubscribeUrl,
  };

  const recipientRecord = await prisma.campaignRecipient.findUnique({
    where: {
      campaignId_contactId: {
        campaignId: campaign.id,
        contactId: contact.id,
      },
    },
    select: { id: true },
  });

  let html = interpolateVariables(campaign.htmlContent, vars);
  if (recipientRecord) {
    // Rewrite external links for click tracking (excluding unsubscribe links)
    html = html.replace(
      /href="(https?:\/\/[^"]+)"/gi,
      (match, url) => {
        if (String(url).includes("/api/contacts/unsubscribe")) return match;
        return `href="${appUrl}/api/track/click/${recipientRecord.id}?url=${encodeURIComponent(
          url
        )}"`;
      }
    );
    const pixel = `<img src="${appUrl}/api/track/open/${recipientRecord.id}" width="1" height="1" alt="" style="display:none;" />`;
    html = html.includes("</body>")
      ? html.replace("</body>", `${pixel}</body>`)
      : `${html}${pixel}`;
  }
  const text = interpolateVariables(campaign.textContent, vars);
  const subject = interpolateVariables(campaign.subject, vars);

  const sendRes = await activeProvider.provider.sendEmail({
    from: `${campaign.senderName} <${campaign.senderEmail}>`,
    to: contact.email,
    replyTo: campaign.replyToEmail ?? undefined,
    subject,
    html,
    text,
    headers: {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });

  await prisma.emailDeliveryLog.create({
    data: {
      workspaceId: params.workspaceId,
      campaignId: campaign.id,
      contactId: contact.id,
      recipientEmail: contact.email,
      messageType: "MARKETING",
      providerType: activeProvider.config.providerType,
      providerMessageId: sendRes.providerMessageId ?? null,
      status: sendRes.success ? "ACCEPTED" : "FAILED",
      errorMessage: sendRes.error ?? null,
    },
  });

  if (!sendRes.success) {
    if (sendRes.isPermanentFailure) {
      await prisma.campaignRecipient.updateMany({
        where: { campaignId: campaign.id, contactId: contact.id },
        data: { status: "FAILED", skipReason: sendRes.error },
      });
    }
    throw new Error(sendRes.error || "Provider send failed");
  }

  await prisma.$transaction([
    prisma.campaignRecipient.updateMany({
      where: { campaignId: campaign.id, contactId: contact.id },
      data: {
        status: "SENT",
        providerMessageId: sendRes.providerMessageId ?? null,
        sentAt: new Date(),
      },
    }),
    prisma.campaign.update({
      where: { id: campaign.id },
      data: {
        status: "SENDING",
        sentCount: { increment: 1 },
      },
    }),
  ]);

  return { sent: true, providerMessageId: sendRes.providerMessageId };
}
