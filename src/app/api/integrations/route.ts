import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptJson, generateSecureToken } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import {
  assertSafeStoreUrl,
  syncStoreData,
  verifyStoreConnection,
} from "@/services/ecommerce-sync";

const StoreSchema = z.object({
  platform: z.enum(["WOOCOMMERCE", "SHOPIFY", "CUSTOM_API"]),
  storeName: z.string().min(2).max(120),
  storeUrl: z.string().url(),
  credentials: z.record(z.string(), z.unknown()).default({}),
});

export async function GET() {
  try {
    const ctx = await requireAuth("workspace:read");
    const stores = await prisma.ecommerceStore.findMany({
      where: { workspaceId: ctx.workspaceId },
      select: {
        id: true,
        platform: true,
        storeName: true,
        storeUrl: true,
        webhookSecret: true,
        syncStatus: true,
        lastSyncAt: true,
        lastError: true,
        createdAt: true,
        _count: { select: { products: true, orders: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ stores });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("integrations:manage");
    const body = await req.json();
    const parsed = StoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const safeUrl = assertSafeStoreUrl(parsed.data.storeUrl);

    // Verify actual API connectivity before saving as connected
    const verification = await verifyStoreConnection({
      platform: parsed.data.platform,
      storeUrl: safeUrl,
      credentials: parsed.data.credentials,
    });

    if (!verification.ok) {
      return NextResponse.json(
        { error: verification.error || "Could not connect to store API" },
        { status: 400 }
      );
    }

    const store = await prisma.ecommerceStore.create({
      data: {
        workspaceId: ctx.workspaceId,
        platform: parsed.data.platform,
        storeName: parsed.data.storeName.trim(),
        storeUrl: safeUrl,
        encryptedCredentials: encryptJson(parsed.data.credentials),
        webhookSecret: generateSecureToken(24),
        syncStatus: "IDLE",
      },
      select: {
        id: true,
        platform: true,
        storeName: true,
        storeUrl: true,
        webhookSecret: true,
        syncStatus: true,
      },
    });

    await recordAuditLog({
      workspaceId: ctx.workspaceId,
      userId: ctx.user.id,
      action: "store.connected",
      entityType: "EcommerceStore",
      entityId: store.id,
    });

    let initialSync = null;
    if (parsed.data.platform === "WOOCOMMERCE") {
      try {
        initialSync = await syncStoreData(store.id, ctx.workspaceId);
      } catch {
        // Store is connected; sync error is recorded on store.lastError
      }
    }

    return NextResponse.json({ store, initialSync }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
