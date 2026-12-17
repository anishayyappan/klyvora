import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { evaluateWorkspaceSegment, type SegmentDefinition } from "@/services/segmentation";

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("segments:read");
    const body = await req.json();
    const result = await evaluateWorkspaceSegment(
      ctx.workspaceId,
      body.definition as SegmentDefinition
    );
    return NextResponse.json({ estimatedCount: result.count });
  } catch (err) {
    return handleApiError(err);
  }
}
