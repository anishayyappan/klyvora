import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const UpdateNodesSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  reentryRule: z.enum(["ONCE", "ALWAYS", "COOLDOWN_DAYS"]).optional(),
  nodes: z.array(
    z.object({
      nodeKey: z.string(),
      nodeType: z.string(),
      label: z.string(),
      config: z.record(z.string(), z.unknown()).default({}),
      positionX: z.number().default(0),
      positionY: z.number().default(0),
      nextNodeKey: z.string().nullable().optional(),
      trueNodeKey: z.string().nullable().optional(),
      falseNodeKey: z.string().nullable().optional(),
    })
  ),
});

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("automations:write");
    const { id } = await params;
    const body = await req.json();
    const parsed = UpdateNodesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.automationFlow.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Automation not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.automationFlow.update({
        where: { id: existing.id },
        data: {
          ...(parsed.data.name ? { name: parsed.data.name.trim() } : {}),
          ...(parsed.data.reentryRule ? { reentryRule: parsed.data.reentryRule } : {}),
        },
      });

      await tx.automationNode.deleteMany({ where: { flowId: existing.id } });

      await tx.automationNode.createMany({
        data: parsed.data.nodes.map((n) => ({
          flowId: existing.id,
          nodeKey: n.nodeKey,
          nodeType: n.nodeType,
          label: n.label,
          configJson: JSON.stringify(n.config),
          positionX: n.positionX,
          positionY: n.positionY,
          nextNodeKey: n.nextNodeKey ?? null,
          trueNodeKey: n.trueNodeKey ?? null,
          falseNodeKey: n.falseNodeKey ?? null,
        })),
      });
    });

    const updated = await prisma.automationFlow.findUnique({
      where: { id: existing.id },
      include: { nodes: true },
    });

    return NextResponse.json({ automation: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
