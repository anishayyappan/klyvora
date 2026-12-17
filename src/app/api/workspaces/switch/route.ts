import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const SwitchSchema = z.object({
  workspaceId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("workspace:read");
    const body = await req.json();
    const parsed = SwitchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
    }

    const membership = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: parsed.data.workspaceId,
          userId: ctx.user.id,
        },
      },
      include: { workspace: true },
    });

    if (!membership) {
      return NextResponse.json({ error: "Access denied to workspace" }, { status: 403 });
    }

    await prisma.session.update({
      where: { id: ctx.sessionId },
      data: { activeWorkspaceId: membership.workspaceId },
    });

    return NextResponse.json({
      workspace: membership.workspace,
      role: membership.role,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
