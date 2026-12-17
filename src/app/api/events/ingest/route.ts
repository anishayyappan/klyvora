import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/crypto";
import { ingestCustomerEvent } from "@/services/events";

const EventSchema = z.object({
  eventType: z.string().min(2).max(100),
  email: z.string().email().optional(),
  contactId: z.string().optional(),
  source: z.string().default("storefront_api"),
  externalRefId: z.string().optional(),
  idempotencyKey: z.string().min(4).max(200),
  properties: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      return NextResponse.json({ error: "API key required" }, { status: 401 });
    }

    const apiKey = await prisma.apiKey.findUnique({
      where: { keyHash: hashToken(token) },
    });
    if (!apiKey || apiKey.revokedAt) {
      return NextResponse.json({ error: "Invalid or revoked API key" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = EventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    await prisma.apiKey.update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    });

    const result = await ingestCustomerEvent({
      workspaceId: apiKey.workspaceId,
      ...parsed.data,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[Event Ingest Error]", err);
    return NextResponse.json({ error: "Failed to ingest event" }, { status: 500 });
  }
}
