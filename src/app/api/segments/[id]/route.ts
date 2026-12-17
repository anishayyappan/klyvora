import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { evaluateWorkspaceSegment, type SegmentDefinition } from "@/services/segmentation";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("segments:write");
    const { id } = await params;
    const segment = await prisma.segment.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!segment) {
      return NextResponse.json({ error: "Segment not found" }, { status: 404 });
    }

    const def = JSON.parse(segment.definitionJson) as SegmentDefinition;
    const res = await evaluateWorkspaceSegment(ctx.workspaceId, def);
    const updated = await prisma.segment.update({
      where: { id: segment.id },
      data: { estimatedCount: res.count, lastComputedAt: new Date() },
    });
    return NextResponse.json({ segment: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("segments:write");
    const { id } = await params;
    const existing = await prisma.segment.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Segment not found" }, { status: 404 });
    }
    await prisma.segment.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
