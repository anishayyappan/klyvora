import { NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const ctx = await requireAuth("workspace:read");
    const [subscription, activeContacts, activeAutomations, totalMembers, emailsThisMonth] =
      await Promise.all([
        prisma.subscription.findUnique({ where: { workspaceId: ctx.workspaceId } }),
        prisma.contact.count({
          where: {
            workspaceId: ctx.workspaceId,
            deletedAt: null,
            subscriptionStatus: "SUBSCRIBED",
          },
        }),
        prisma.automationFlow.count({
          where: { workspaceId: ctx.workspaceId, status: "ACTIVE" },
        }),
        prisma.workspaceMember.count({ where: { workspaceId: ctx.workspaceId } }),
        prisma.emailDeliveryLog.count({
          where: {
            workspaceId: ctx.workspaceId,
            sentAt: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        }),
      ]);

    return NextResponse.json({
      subscription,
      usage: {
        activeContacts,
        activeAutomations,
        totalMembers,
        emailsThisMonth,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
