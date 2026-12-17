import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const FlowSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(400).optional(),
  triggerType: z.string().min(2),
  reentryRule: z.enum(["ONCE", "ALWAYS", "COOLDOWN_DAYS"]).default("ONCE"),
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

export async function GET() {
  try {
    const ctx = await requireAuth("automations:read");
    const flows = await prisma.automationFlow.findMany({
      where: { workspaceId: ctx.workspaceId },
      include: { nodes: true },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ automations: flows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("automations:write");
    const body = await req.json();
    const parsed = FlowSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const flow = await prisma.automationFlow.create({
      data: {
        workspaceId: ctx.workspaceId,
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
        triggerType: parsed.data.triggerType,
        reentryRule: parsed.data.reentryRule,
        status: "DRAFT",
        nodes: {
          create: parsed.data.nodes.map((n) => ({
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
        },
      },
      include: { nodes: true },
    });

    return NextResponse.json({ automation: flow }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
