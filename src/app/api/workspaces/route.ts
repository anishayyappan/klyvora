import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const CreateWorkspaceSchema = z.object({
  name: z.string().min(2).max(100),
  businessName: z.string().max(150).optional(),
  websiteUrl: z.string().url().optional().or(z.literal("")),
  industry: z.string().max(100).optional(),
  currency: z.string().min(3).max(5).default("INR"),
  timezone: z.string().default("Asia/Kolkata"),
});

export async function GET() {
  try {
    const ctx = await requireAuth("workspace:read");
    const memberships = await prisma.workspaceMember.findMany({
      where: { userId: ctx.user.id },
      include: { workspace: true },
    });
    return NextResponse.json({
      workspaces: memberships.map((m) => ({ ...m.workspace, role: m.role })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("workspace:read");
    const body = await req.json();
    const parsed = CreateWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const slug = `${parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "store"}-${Math.random().toString(36).slice(2, 7)}`;

    const workspace = await prisma.$transaction(async (tx) => {
      const ws = await tx.workspace.create({
        data: {
          name: parsed.data.name.trim(),
          slug,
          businessName: parsed.data.businessName || parsed.data.name.trim(),
          websiteUrl: parsed.data.websiteUrl || null,
          industry: parsed.data.industry || null,
          currency: parsed.data.currency,
          timezone: parsed.data.timezone,
          onboardingStep: 2,
        },
      });

      await tx.workspaceMember.create({
        data: {
          workspaceId: ws.id,
          userId: ctx.user.id,
          role: "OWNER",
        },
      });

      await tx.subscription.create({
        data: {
          workspaceId: ws.id,
          planCode: "FREE_TRIAL",
          status: "ACTIVE",
          currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      });

      await tx.session.update({
        where: { id: ctx.sessionId },
        data: { activeWorkspaceId: ws.id },
      });

      return ws;
    });

    await recordAuditLog({
      workspaceId: workspace.id,
      userId: ctx.user.id,
      action: "workspace.created",
      entityType: "Workspace",
      entityId: workspace.id,
    });

    return NextResponse.json({ workspace }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
