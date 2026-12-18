import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptJson } from "@/lib/crypto";
import { verifyStoreConnection } from "@/services/ecommerce-sync";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("integrations:manage");
    const { id } = await params;

    const store = await prisma.ecommerceStore.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    const creds = decryptJson<Record<string, unknown>>(store.encryptedCredentials);
    const check = await verifyStoreConnection({
      platform: store.platform,
      storeUrl: store.storeUrl,
      credentials: creds,
    });

    await prisma.ecommerceStore.update({
      where: { id: store.id },
      data: {
        syncStatus: check.ok ? "IDLE" : "ERROR",
        lastError: check.ok ? null : check.error || "Connection failed",
      },
    });

    return NextResponse.json(check, { status: check.ok ? 200 : 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
