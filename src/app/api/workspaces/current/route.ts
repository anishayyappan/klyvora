import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const UpdateWorkspaceSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  businessName: z.string().max(150).optional().nullable(),
  websiteUrl: z.string().max(255).optional().nullable(),
  industry: z.string().max(100).optional().nullable(),
  currency: z.string().min(3).max(5).optional(),
  timezone: z.string().max(60).optional(),
  brandPrimaryHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  brandAccentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  footerAddress: z.string().max(300).optional().nullable(),
  privacyUrl: z.string().max(255).optional().nullable(),
  termsUrl: z.string().max(255).optional().nullable(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("workspace:read");
    const workspace = await prisma.workspace.findUnique({
      where: { id: ctx.workspaceId },
    });
    return NextResponse.json({ workspace });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const ctx = await requireAuth("workspace:manage");
    const body = await req.json();
    const parsed = UpdateWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await prisma.workspace.update({
      where: { id: ctx.workspaceId },
      data: parsed.data,
    });

    await recordAuditLog({
      workspaceId: ctx.workspaceId,
      userId: ctx.user.id,
      action: "workspace.updated",
      entityType: "Workspace",
      entityId: ctx.workspaceId,
    });

    return NextResponse.json({ workspace: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
