import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/lib/prisma";
import { SesApiProvider } from "../src/services/email-providers/ses-api";
import { processNormalizedFeedbackEvents } from "../src/services/email-providers";

describe("Phase 3: Email Provider Feedback, Suppression & Idempotency", () => {
  const wsId = "test-ws-p3-" + Date.now();
  let contactId = "";
  let campaignId = "";

  beforeAll(async () => {
    await prisma.workspace.create({
      data: { id: wsId, name: "Phase 3 Store", slug: wsId },
    });
    const contact = await prisma.contact.create({
      data: {
        workspaceId: wsId,
        email: "bounce@example.com",
        emailNormalized: "bounce@example.com",
        subscriptionStatus: "SUBSCRIBED",
      },
    });
    contactId = contact.id;

    const campaign = await prisma.campaign.create({
      data: {
        workspaceId: wsId,
        name: "Test Campaign",
        senderName: "klyvora",
        senderEmail: "hello@klyvora.test",
        subject: "Hello",
      },
    });
    campaignId = campaign.id;

    await prisma.campaignRecipient.create({
      data: {
        campaignId,
        contactId,
        status: "SENT",
        providerMessageId: "ses-msg-123",
      },
    });

    await prisma.emailDeliveryLog.create({
      data: {
        workspaceId: wsId,
        campaignId,
        contactId,
        recipientEmail: "bounce@example.com",
        providerType: "SES_API",
        providerMessageId: "ses-msg-123",
        status: "ACCEPTED",
      },
    });
  });

  afterAll(async () => {
    await prisma.workspace.delete({ where: { id: wsId } });
  });

  it("parses SES hard bounce feedback and suppresses contact idempotently", async () => {
    const ses = new SesApiProvider({
      region: "ap-south-1",
      accessKeyId: "test",
      secretAccessKey: "test",
    });

    const events = ses.processFeedbackEvent({
      eventType: "Bounce",
      mail: { messageId: "ses-msg-123" },
      bounce: {
        bounceType: "Permanent",
        bouncedRecipients: [{ emailAddress: "bounce@example.com" }],
      },
    });

    expect(events).toHaveLength(1);
    expect(events[0].eventType).toBe("HARD_BOUNCE");

    const first = await processNormalizedFeedbackEvents({
      workspaceId: wsId,
      providerType: "SES_API",
      events,
    });
    expect(first.processed).toBe(1);

    // Re-processing same event must be idempotent
    const second = await processNormalizedFeedbackEvents({
      workspaceId: wsId,
      providerType: "SES_API",
      events,
    });
    expect(second.processed).toBe(0);

    const contact = await prisma.contact.findUnique({ where: { id: contactId } });
    expect(contact?.subscriptionStatus).toBe("SUPPRESSED");

    const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
    expect(campaign?.bounceCount).toBe(1);
  });
});
