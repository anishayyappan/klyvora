import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateSecureToken } from "@/lib/crypto";

const WebhookSchema = z.object({
  name: z.string().min(2).max(100),
  targetUrl: z.string().url(),
  events: z.string().min(2).default("order_placed,contact_unsubscribed"),
});

export async function GET() {
  try {
    const ctx = await requireAuth("workspace:read");
    const webhooks = await prisma.webhook.findMany({
      where: { workspaceId: ctx.workspaceId },
      select: {
        id: true,
        name: true,
        targetUrl: true,
        events: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ webhooks });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("integrations:manage");
    const body = await req.json();
    const parsed = WebhookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const webhook = await prisma.webhook.create({
      data: {
        workspaceId: ctx.workspaceId,
        name: parsed.data.name.trim(),
        targetUrl: parsed.data.targetUrl.trim(),
        secret: generateSecureToken(24),
        events: parsed.data.events.trim(),
      },
    });
    return NextResponse.json({ webhook }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ctx = await requireAuth("integrations:manage");
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") || "";
    const existing = await prisma.webhook.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
    }
    await prisma.webhook.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
