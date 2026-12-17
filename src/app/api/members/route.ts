import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const AddMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(["ADMIN", "MARKETER", "ANALYST", "AGENCY_USER"]),
});

export async function GET() {
  try {
    const ctx = await requireAuth("workspace:read");
    const members = await prisma.workspaceMember.findMany({
      where: { workspaceId: ctx.workspaceId },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json({ members });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("members:manage");
    const body = await req.json();
    const parsed = AddMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { emailNormalized: parsed.data.email.trim().toLowerCase() },
    });
    if (!user) {
      return NextResponse.json(
        { error: "No klyvora user found with that email. Ask them to register first." },
        { status: 404 }
      );
    }

    const member = await prisma.workspaceMember.upsert({
      where: {
        workspaceId_userId: { workspaceId: ctx.workspaceId, userId: user.id },
      },
      update: { role: parsed.data.role },
      create: {
        workspaceId: ctx.workspaceId,
        userId: user.id,
        role: parsed.data.role,
      },
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    await recordAuditLog({
      workspaceId: ctx.workspaceId,
      userId: ctx.user.id,
      action: "member.added",
      entityType: "WorkspaceMember",
      entityId: member.id,
      details: { email: user.email, role: parsed.data.role },
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ctx = await requireAuth("members:manage");
    const { searchParams } = new URL(req.url);
    const memberId = searchParams.get("id") || "";
    const existing = await prisma.workspaceMember.findFirst({
      where: { id: memberId, workspaceId: ctx.workspaceId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }
    if (existing.role === "OWNER") {
      return NextResponse.json({ error: "Cannot remove workspace owner" }, { status: 400 });
    }
    await prisma.workspaceMember.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
