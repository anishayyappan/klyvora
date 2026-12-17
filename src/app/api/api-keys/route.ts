import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateSecureToken, hashToken } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

const CreateKeySchema = z.object({
  name: z.string().min(2).max(100),
});

export async function GET() {
  try {
    const ctx = await requireAuth("workspace:read");
    const keys = await prisma.apiKey.findMany({
      where: { workspaceId: ctx.workspaceId },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ apiKeys: keys });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("workspace:manage");
    const body = await req.json();
    const parsed = CreateKeySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Key name required" }, { status: 400 });
    }

    const rawKey = `klv_${generateSecureToken(24)}`;
    const apiKey = await prisma.apiKey.create({
      data: {
        workspaceId: ctx.workspaceId,
        name: parsed.data.name.trim(),
        keyPrefix: rawKey.slice(0, 12),
        keyHash: hashToken(rawKey),
      },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        createdAt: true,
      },
    });

    await recordAuditLog({
      workspaceId: ctx.workspaceId,
      userId: ctx.user.id,
      action: "apikey.created",
      entityType: "ApiKey",
      entityId: apiKey.id,
    });

    return NextResponse.json({ apiKey, plainTextKey: rawKey }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const ctx = await requireAuth("workspace:manage");
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") || "";
    const existing = await prisma.apiKey.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) {
      return NextResponse.json({ error: "API key not found" }, { status: 404 });
    }
    await prisma.apiKey.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
