import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { suppressAndUnsubscribe } from "@/services/audience";

const SuppressSchema = z.object({
  email: z.string().email(),
  details: z.string().max(250).optional(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("contacts:read");
    const suppressions = await prisma.suppressionRecord.findMany({
      where: { workspaceId: ctx.workspaceId },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json({ suppressions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("contacts:write");
    const body = await req.json();
    const parsed = SuppressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email required" }, { status: 400 });
    }
    await suppressAndUnsubscribe({
      workspaceId: ctx.workspaceId,
      email: parsed.data.email,
      reason: "MANUAL",
      details: parsed.data.details || "Added manually",
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ctx = await requireAuth("contacts:write");
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") || "";
    const existing = await prisma.suppressionRecord.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Suppression record not found" }, { status: 404 });
    }
    await prisma.suppressionRecord.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
