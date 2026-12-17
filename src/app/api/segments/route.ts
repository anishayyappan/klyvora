import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { evaluateWorkspaceSegment, type SegmentDefinition } from "@/services/segmentation";

const SegmentSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(300).optional(),
  definition: z.object({
    kind: z.literal("group"),
    combinator: z.enum(["AND", "OR"]),
    rules: z.array(z.any()),
  }),
});

export async function GET() {
  try {
    const ctx = await requireAuth("segments:read");
    const segments = await prisma.segment.findMany({
      where: { workspaceId: ctx.workspaceId },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ segments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("segments:write");
    const body = await req.json();
    const parsed = SegmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const evaluation = await evaluateWorkspaceSegment(
      ctx.workspaceId,
      parsed.data.definition as SegmentDefinition
    );

    const segment = await prisma.segment.create({
      data: {
        workspaceId: ctx.workspaceId,
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
        definitionJson: JSON.stringify(parsed.data.definition),
        estimatedCount: evaluation.count,
        lastComputedAt: new Date(),
      },
    });

    return NextResponse.json({ segment, estimatedCount: evaluation.count }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
