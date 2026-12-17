import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/services/audience";
import { enqueueJob } from "@/services/job-queue";

export interface IngestEventInput {
  workspaceId: string;
  eventType: string;
  source: string;
  email?: string;
  contactId?: string;
  externalRefId?: string;
  idempotencyKey: string;
  properties?: Record<string, unknown>;
  occurredAt?: Date;
}

export async function ingestCustomerEvent(input: IngestEventInput) {
  const existing = await prisma.customerEvent.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    return { deduplicated: true, event: existing };
  }

  let contactId = input.contactId ?? null;
  if (!contactId && input.email) {
    const emailNormalized = normalizeEmail(input.email);
    const contact = await prisma.contact.upsert({
      where: {
        workspaceId_emailNormalized: {
          workspaceId: input.workspaceId,
          emailNormalized,
        },
      },
      update: {},
      create: {
        workspaceId: input.workspaceId,
        email: input.email.trim(),
        emailNormalized,
        source: input.source,
        subscriptionStatus: "PENDING",
      },
    });
    contactId = contact.id;
  }

  const event = await prisma.customerEvent.create({
    data: {
      workspaceId: input.workspaceId,
      contactId,
      eventType: input.eventType,
      source: input.source,
      externalRefId: input.externalRefId ?? null,
      idempotencyKey: input.idempotencyKey,
      propertiesJson: JSON.stringify(input.properties ?? {}),
      occurredAt: input.occurredAt ?? new Date(),
    },
  });

  if (contactId) {
    // Purchase-based exit condition: if order_placed arrives, exit active abandoned cart/checkout journeys
    if (input.eventType === "order_placed") {
      await prisma.automationExecution.updateMany({
        where: {
          workspaceId: input.workspaceId,
          contactId,
          status: { in: ["RUNNING", "WAITING"] },
          flow: {
            triggerType: { in: ["CHECKOUT_STARTED", "ADDED_TO_CART"] },
          },
        },
        data: {
          status: "EXITED",
          exitReason: "PURCHASE_COMPLETED",
          completedAt: new Date(),
        },
      });
    }

    // Trigger matching active automation flows
    const triggerMap: Record<string, string> = {
      new_subscriber: "NEW_SUBSCRIBER",
      customer_created: "NEW_SUBSCRIBER",
      order_placed: "ORDER_PLACED",
      checkout_started: "CHECKOUT_STARTED",
      added_to_cart: "ADDED_TO_CART",
      product_viewed: "PRODUCT_VIEWED",
    };
    const triggerType =
      triggerMap[input.eventType.toLowerCase()] || input.eventType.toUpperCase();

    const flows = await prisma.automationFlow.findMany({
      where: {
        workspaceId: input.workspaceId,
        status: "ACTIVE",
        triggerType,
      },
      include: { nodes: true },
    });

    for (const flow of flows) {
      if (flow.reentryRule === "ONCE") {
        const alreadyRan = await prisma.automationExecution.findFirst({
          where: { flowId: flow.id, contactId },
        });
        if (alreadyRan) continue;
      }

      const triggerNode = flow.nodes.find((n) => n.nodeType === "TRIGGER");
      const firstNodeKey = triggerNode?.nextNodeKey || triggerNode?.nodeKey;
      if (!firstNodeKey) continue;

      const exec = await prisma.automationExecution.create({
        data: {
          workspaceId: input.workspaceId,
          flowId: flow.id,
          contactId,
          currentNodeKey: firstNodeKey,
          status: "RUNNING",
          triggerEventId: event.id,
        },
      });

      await prisma.automationFlow.update({
        where: { id: flow.id },
        data: { enteredCount: { increment: 1 } },
      });

      await enqueueJob({
        workspaceId: input.workspaceId,
        jobType: "AUTOMATION_STEP",
        payload: { executionId: exec.id },
        idempotencyKey: `auto:${exec.id}:step:0`,
      });
    }
  }

  return { deduplicated: false, event };
}

export async function recordOrderAndAttribution(params: {
  workspaceId: string;
  storeId: string;
  externalOrderId: string;
  orderNumber: string;
  customerEmail: string;
  status: string;
  totalAmount: number;
  currency?: string;
  orderedAt?: Date;
  items: Array<{
    title: string;
    sku?: string;
    quantity: number;
    unitPrice: number;
  }>;
}) {
  const emailNormalized = normalizeEmail(params.customerEmail);
  const contact = await prisma.contact.upsert({
    where: {
      workspaceId_emailNormalized: {
        workspaceId: params.workspaceId,
        emailNormalized,
      },
    },
    update: {},
    create: {
      workspaceId: params.workspaceId,
      email: params.customerEmail.trim(),
      emailNormalized,
      source: "ecommerce_order",
      subscriptionStatus: "PENDING",
    },
  });

  const existingOrder = await prisma.ecommerceOrder.findUnique({
    where: {
      storeId_externalId: {
        storeId: params.storeId,
        externalId: params.externalOrderId,
      },
    },
  });
  if (existingOrder) {
    return { deduplicated: true, order: existingOrder };
  }

  const orderedAt = params.orderedAt ?? new Date();
  const order = await prisma.ecommerceOrder.create({
    data: {
      workspaceId: params.workspaceId,
      storeId: params.storeId,
      contactId: contact.id,
      externalId: params.externalOrderId,
      orderNumber: params.orderNumber,
      status: params.status,
      totalAmount: params.totalAmount,
      currency: params.currency || "INR",
      orderedAt,
      items: {
        create: params.items.map((i) => ({
          title: i.title,
          sku: i.sku ?? null,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          totalPrice: i.quantity * i.unitPrice,
        })),
      },
    },
  });

  // Recompute contact lifetime metrics
  const newOrders = contact.totalOrders + 1;
  const newSpent = contact.totalSpent + params.totalAmount;
  await prisma.contact.update({
    where: { id: contact.id },
    data: {
      totalOrders: newOrders,
      totalSpent: newSpent,
      averageOrderValue: newSpent / newOrders,
      lifetimeValue: newSpent,
      lastPurchaseAt: orderedAt,
    },
  });

  // Last-touch attribution within 7 days (never double-counts across campaign & automation)
  const sevenDaysAgo = new Date(orderedAt.getTime() - 7 * 24 * 60 * 60 * 1000);
  const lastDelivery = await prisma.emailDeliveryLog.findFirst({
    where: {
      workspaceId: params.workspaceId,
      contactId: contact.id,
      messageType: "MARKETING",
      sentAt: { gte: sevenDaysAgo, lte: orderedAt },
    },
    orderBy: { sentAt: "desc" },
  });

  if (lastDelivery && (lastDelivery.campaignId || lastDelivery.automationFlowId)) {
    const isCampaign = Boolean(lastDelivery.campaignId);
    await prisma.attributionRecord.create({
      data: {
        workspaceId: params.workspaceId,
        orderId: order.id,
        contactId: contact.id,
        sourceType: isCampaign ? "CAMPAIGN" : "AUTOMATION",
        campaignId: lastDelivery.campaignId,
        automationFlowId: lastDelivery.automationFlowId,
        revenueAmount: params.totalAmount,
      },
    });

    if (lastDelivery.campaignId) {
      await prisma.campaign.update({
        where: { id: lastDelivery.campaignId },
        data: { attributedRevenue: { increment: params.totalAmount } },
      });
    } else if (lastDelivery.automationFlowId) {
      await prisma.automationFlow.update({
        where: { id: lastDelivery.automationFlowId },
        data: { attributedRevenue: { increment: params.totalAmount } },
      });
    }
  }

  await ingestCustomerEvent({
    workspaceId: params.workspaceId,
    contactId: contact.id,
    eventType: "order_placed",
    source: "ecommerce",
    externalRefId: order.id,
    idempotencyKey: `order:${params.storeId}:${params.externalOrderId}`,
    properties: {
      orderNumber: params.orderNumber,
      totalAmount: params.totalAmount,
    },
    occurredAt: orderedAt,
  });

  return { deduplicated: false, order };
}
