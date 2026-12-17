import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function getDateRange(preset: string | null, from?: string | null, to?: string | null) {
  const now = new Date();
  let start = new Date(now);
  let end = new Date(now);

  switch (preset) {
    case "today":
      start.setHours(0, 0, 0, 0);
      break;
    case "yesterday":
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      end = new Date(start);
      end.setHours(23, 59, 59, 999);
      break;
    case "7d":
      start.setDate(start.getDate() - 7);
      break;
    case "90d":
      start.setDate(start.getDate() - 90);
      break;
    case "custom":
      if (from) start = new Date(from);
      if (to) end = new Date(to);
      break;
    case "30d":
    default:
      start.setDate(start.getDate() - 30);
      break;
  }

  const durationMs = Math.max(end.getTime() - start.getTime(), 24 * 60 * 60 * 1000);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs);

  return { start, end, prevStart, prevEnd };
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("analytics:read");
    const { searchParams } = new URL(req.url);
    const range = searchParams.get("range") || "30d";
    const { start, end, prevStart, prevEnd } = getDateRange(
      range,
      searchParams.get("from"),
      searchParams.get("to")
    );

    const workspaceId = ctx.workspaceId;

    const [
      totalContacts,
      marketableContacts,
      newSubscribers,
      unsubscribedContacts,
      totalCampaigns,
      deliveryLogs,
      prevDeliveryLogs,
      attributions,
      prevAttributions,
      recentCampaigns,
      activeAutomations,
      recentEvents,
      providers,
      stores,
      domains,
    ] = await Promise.all([
      prisma.contact.count({ where: { workspaceId, deletedAt: null } }),
      prisma.contact.count({
        where: { workspaceId, deletedAt: null, subscriptionStatus: "SUBSCRIBED" },
      }),
      prisma.contact.count({
        where: {
          workspaceId,
          deletedAt: null,
          subscriptionStatus: "SUBSCRIBED",
          createdAt: { gte: start, lte: end },
        },
      }),
      prisma.contact.count({
        where: { workspaceId, deletedAt: null, subscriptionStatus: "UNSUBSCRIBED" },
      }),
      prisma.campaign.count({ where: { workspaceId } }),
      prisma.emailDeliveryLog.findMany({
        where: { workspaceId, sentAt: { gte: start, lte: end } },
        select: { status: true },
      }),
      prisma.emailDeliveryLog.findMany({
        where: { workspaceId, sentAt: { gte: prevStart, lte: prevEnd } },
        select: { status: true },
      }),
      prisma.attributionRecord.findMany({
        where: { workspaceId, attributedAt: { gte: start, lte: end } },
        select: { sourceType: true, revenueAmount: true },
      }),
      prisma.attributionRecord.findMany({
        where: { workspaceId, attributedAt: { gte: prevStart, lte: prevEnd } },
        select: { sourceType: true, revenueAmount: true },
      }),
      prisma.campaign.findMany({
        where: { workspaceId },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          name: true,
          status: true,
          sentCount: true,
          deliveredCount: true,
          openCount: true,
          clickCount: true,
          attributedRevenue: true,
          createdAt: true,
        },
      }),
      prisma.automationFlow.findMany({
        where: { workspaceId, status: "ACTIVE" },
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: {
          id: true,
          name: true,
          triggerType: true,
          enteredCount: true,
          completedCount: true,
          attributedRevenue: true,
        },
      }),
      prisma.customerEvent.findMany({
        where: { workspaceId },
        orderBy: { occurredAt: "desc" },
        take: 8,
        include: {
          contact: { select: { id: true, email: true, firstName: true, lastName: true } },
        },
      }),
      prisma.providerConfiguration.findMany({
        where: { workspaceId, isActive: true },
        select: {
          id: true,
          name: true,
          providerType: true,
          verificationStatus: true,
          productionAccess: true,
        },
      }),
      prisma.ecommerceStore.findMany({
        where: { workspaceId },
        select: {
          id: true,
          storeName: true,
          platform: true,
          syncStatus: true,
          lastSyncAt: true,
        },
      }),
      prisma.sendingDomain.findMany({
        where: { workspaceId },
        select: {
          id: true,
          domain: true,
          verificationStatus: true,
          spfStatus: true,
          dkimStatus: true,
        },
      }),
    ]);

    const emailsSent = deliveryLogs.length;
    const deliveredEmails = deliveryLogs.filter((l) => l.status === "DELIVERED").length;
    const bouncedEmails = deliveryLogs.filter(
      (l) => l.status === "BOUNCED_HARD" || l.status === "BOUNCED_SOFT"
    ).length;
    const complaintEmails = deliveryLogs.filter((l) => l.status === "COMPLAINED").length;

    const bounceRate = emailsSent > 0 ? (bouncedEmails / emailsSent) * 100 : 0;
    const complaintRate = emailsSent > 0 ? (complaintEmails / emailsSent) * 100 : 0;

    const campaignRevenue = attributions
      .filter((a) => a.sourceType === "CAMPAIGN")
      .reduce((acc, a) => acc + a.revenueAmount, 0);
    const automationRevenue = attributions
      .filter((a) => a.sourceType === "AUTOMATION")
      .reduce((acc, a) => acc + a.revenueAmount, 0);
    const attributedRevenue = campaignRevenue + automationRevenue;

    const prevEmailsSent = prevDeliveryLogs.length;
    const prevAttributedRevenue = prevAttributions.reduce(
      (acc, a) => acc + a.revenueAmount,
      0
    );

    const totalClicks = recentCampaigns.reduce((acc, c) => acc + c.clickCount, 0);
    const totalSentCampaigns = recentCampaigns.reduce((acc, c) => acc + c.sentCount, 0);
    const clickThroughRate =
      totalSentCampaigns > 0 ? (totalClicks / totalSentCampaigns) * 100 : 0;
    const conversionRate =
      emailsSent > 0 ? (attributions.length / emailsSent) * 100 : 0;

    return NextResponse.json({
      range,
      kpis: {
        totalContacts,
        marketableContacts,
        newSubscribers,
        unsubscribedContacts,
        totalCampaigns,
        emailsSent,
        prevEmailsSent,
        deliveredEmails,
        bounceRate: Number(bounceRate.toFixed(2)),
        complaintRate: Number(complaintRate.toFixed(2)),
        clickThroughRate: Number(clickThroughRate.toFixed(2)),
        conversionRate: Number(conversionRate.toFixed(2)),
        attributedRevenue: Number(attributedRevenue.toFixed(2)),
        prevAttributedRevenue: Number(prevAttributedRevenue.toFixed(2)),
        campaignRevenue: Number(campaignRevenue.toFixed(2)),
        automationRevenue: Number(automationRevenue.toFixed(2)),
      },
      recentCampaigns,
      activeAutomations,
      recentEvents,
      sendingHealth: {
        providers,
        domains,
      },
      integrations: stores,
      onboarding: {
        hasStore: stores.length > 0,
        hasProvider: providers.length > 0,
        hasVerifiedDomain: domains.some((d) => d.verificationStatus === "VERIFIED"),
        hasContacts: totalContacts > 0,
        hasCampaign: totalCampaigns > 0,
        hasAutomation: activeAutomations.length > 0,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
