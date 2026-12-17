import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/lib/prisma";
import { compileEmailDesign } from "../src/services/email-builder";
import { enqueueJob, claimPendingJobs, failJob } from "../src/services/job-queue";
import { ingestCustomerEvent, recordOrderAndAttribution } from "../src/services/events";

describe("Phase 4-7: Email Builder, Durable Queue, Ecommerce Attribution & Automations", () => {
  const wsId = "test-ws-e2e-" + Date.now();
  let storeId = "";
  let contactId = "";
  let campaignId = "";

  beforeAll(async () => {
    await prisma.workspace.create({
      data: { id: wsId, name: "E2E Store", slug: wsId },
    });

    const store = await prisma.ecommerceStore.create({
      data: {
        workspaceId: wsId,
        platform: "WOOCOMMERCE",
        storeName: "E2E Woo",
        storeUrl: "https://e2e.example.com",
        encryptedCredentials: "enc",
        webhookSecret: "sec",
      },
    });
    storeId = store.id;

    const contact = await prisma.contact.create({
      data: {
        workspaceId: wsId,
        email: "shopper@example.com",
        emailNormalized: "shopper@example.com",
        firstName: "Riya",
        subscriptionStatus: "SUBSCRIBED",
      },
    });
    contactId = contact.id;

    const campaign = await prisma.campaign.create({
      data: {
        workspaceId: wsId,
        name: "Diwali Launch",
        senderName: "E2E Store",
        senderEmail: "hello@e2e.example.com",
        subject: "Hi {{first_name}}",
      },
    });
    campaignId = campaign.id;

    await prisma.emailDeliveryLog.create({
      data: {
        workspaceId: wsId,
        campaignId,
        contactId,
        recipientEmail: "shopper@example.com",
        messageType: "MARKETING",
        providerType: "SES_API",
        status: "DELIVERED",
      },
    });
  });

  afterAll(async () => {
    await prisma.workspace.delete({ where: { id: wsId } });
  });

  it("compiles responsive email HTML, strips scripts, and interpolates variables", () => {
    const { html, text } = compileEmailDesign(
      {
        blocks: [
          { id: "1", type: "text", props: { content: "Hello {{first_name}}" } },
          {
            id: "2",
            type: "custom_html",
            props: { html: `<div onclick="alert(1)">Offer</div><script>evil()</script>` },
          },
        ],
      },
      { first_name: "Riya" }
    );

    expect(html).toContain("Hello Riya");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("onclick=");
    expect(text).toContain("Hello Riya");
  });

  it("handles durable job idempotency and dead-letter transitions", async () => {
    const key = `test-job-${Date.now()}`;
    const j1 = await enqueueJob({
      workspaceId: wsId,
      jobType: "TEST_JOB",
      payload: { hello: "world" },
      idempotencyKey: key,
      maxAttempts: 2,
    });
    const j2 = await enqueueJob({
      workspaceId: wsId,
      jobType: "TEST_JOB",
      payload: { hello: "world" },
      idempotencyKey: key,
    });
    expect(j1.id).toBe(j2.id);

    const claimed = await claimPendingJobs("worker-1", 10);
    expect(claimed.some((j) => j.id === j1.id)).toBe(true);

    await failJob(j1.id, 2, 2, "Permanent error", true);
    const updated = await prisma.queuedJob.findUnique({ where: { id: j1.id } });
    expect(updated?.status).toBe("DEAD_LETTER");
  });

  it("triggers abandoned checkout automation and exits it when order_placed arrives", async () => {
    const flow = await prisma.automationFlow.create({
      data: {
        workspaceId: wsId,
        name: "Abandoned Checkout",
        triggerType: "CHECKOUT_STARTED",
        status: "ACTIVE",
        nodes: {
          create: [
            { nodeKey: "n1", nodeType: "TRIGGER", label: "Start", nextNodeKey: "n2" },
            { nodeKey: "n2", nodeType: "WAIT", label: "Wait", configJson: '{"delayMinutes":60}', nextNodeKey: "n3" },
            { nodeKey: "n3", nodeType: "END", label: "End" },
          ],
        },
      },
    });

    const ev1 = await ingestCustomerEvent({
      workspaceId: wsId,
      contactId,
      eventType: "checkout_started",
      source: "woocommerce",
      idempotencyKey: `chk-${Date.now()}`,
    });
    expect(ev1.deduplicated).toBe(false);

    // Duplicate event with same idempotencyKey must be ignored
    const ev1Dup = await ingestCustomerEvent({
      workspaceId: wsId,
      contactId,
      eventType: "checkout_started",
      source: "woocommerce",
      idempotencyKey: ev1.event.idempotencyKey,
    });
    expect(ev1Dup.deduplicated).toBe(true);

    const execBefore = await prisma.automationExecution.findFirst({
      where: { flowId: flow.id, contactId },
    });
    expect(execBefore?.status).toBe("RUNNING");

    // Placing an order attributes revenue once and exits the abandoned checkout journey
    const orderRes = await recordOrderAndAttribution({
      workspaceId: wsId,
      storeId,
      externalOrderId: `ord-${Date.now()}`,
      orderNumber: "1001",
      customerEmail: "shopper@example.com",
      status: "PAID",
      totalAmount: 2499,
      items: [{ title: "Serum", quantity: 1, unitPrice: 2499 }],
    });
    expect(orderRes.deduplicated).toBe(false);

    const execAfter = await prisma.automationExecution.findUnique({
      where: { id: execBefore!.id },
    });
    expect(execAfter?.status).toBe("EXITED");
    expect(execAfter?.exitReason).toBe("PURCHASE_COMPLETED");

    const updatedCampaign = await prisma.campaign.findUnique({
      where: { id: campaignId },
    });
    expect(updatedCampaign?.attributedRevenue).toBe(2499);
  });
});
