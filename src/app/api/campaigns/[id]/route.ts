import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("campaigns:read");
    const { id } = await params;

    const campaign = await prisma.campaign.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
      include: {
        segment: { select: { id: true, name: true, estimatedCount: true } },
        recipients: {
          take: 50,
          orderBy: { updatedAt: "desc" },
          include: {
            contact: {
              select: { id: true, email: true, firstName: true, lastName: true },
            },
          },
        },
      },
    });

    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    return NextResponse.json({ campaign });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("campaigns:write");
    const { id } = await params;
    const body = await req.json();

    const existing = await prisma.campaign.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const nextStatus = body.status ? String(body.status) : undefined;
    if (
      nextStatus &&
      !["DRAFT", "PAUSED", "CANCELLED", "SENDING"].includes(nextStatus)
    ) {
      return NextResponse.json({ error: "Invalid status transition" }, { status: 400 });
    }

    const updated = await prisma.campaign.update({
      where: { id: existing.id },
      data: {
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(body.name ? { name: String(body.name).trim() } : {}),
        ...(body.subject ? { subject: String(body.subject).trim() } : {}),
      },
    });

    return NextResponse.json({ campaign: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("campaigns:write");
    const { id } = await params;

    const existing = await prisma.campaign.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    await prisma.campaign.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
