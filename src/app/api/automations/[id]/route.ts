import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("automations:read");
    const { id } = await params;

    const automation = await prisma.automationFlow.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
      include: {
        nodes: true,
        executions: {
          orderBy: { startedAt: "desc" },
          take: 50,
          include: {
            contact: {
              select: { id: true, email: true, firstName: true, lastName: true },
            },
            steps: { orderBy: { executedAt: "asc" } },
          },
        },
      },
    });

    if (!automation) {
      return NextResponse.json({ error: "Automation not found" }, { status: 404 });
    }

    return NextResponse.json({ automation });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("automations:write");
    const { id } = await params;
    const body = await req.json();
    const status = String(body.status || "");

    if (!["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"].includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const existing = await prisma.automationFlow.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Automation not found" }, { status: 404 });
    }

    const updated = await prisma.automationFlow.update({
      where: { id },
      data: { status },
    });

    return NextResponse.json({ automation: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("automations:write");
    const { id } = await params;
    const existing = await prisma.automationFlow.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Automation not found" }, { status: 404 });
    }
    await prisma.automationFlow.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
