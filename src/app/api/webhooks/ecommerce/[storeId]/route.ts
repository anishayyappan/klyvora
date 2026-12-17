import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordOrderAndAttribution, ingestCustomerEvent } from "@/services/events";

function verifyHmac(rawBody: string, secret: string, signatureHeader: string | null) {
  if (!signatureHeader) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("base64");
  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  return signatureHeader === expected || signatureHeader === expectedHex;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ storeId: string }> }
) {
  try {
    const { storeId } = await params;
    const store = await prisma.ecommerceStore.findUnique({
      where: { id: storeId },
    });
    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    const rawBody = await req.text();
    const sig =
      req.headers.get("x-wc-webhook-signature") ||
      req.headers.get("x-shopify-hmac-sha256") ||
      req.headers.get("x-klyvora-signature");

    if (!verifyHmac(rawBody, store.webhookSecret, sig)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as Record<string, unknown>;
    const topic =
      req.headers.get("x-wc-webhook-topic") ||
      req.headers.get("x-shopify-topic") ||
      String(payload.topic || "order.created");

    if (topic.includes("order")) {
      const billing = (payload.billing as Record<string, unknown>) || {};
      const customer = (payload.customer as Record<string, unknown>) || {};
      const email = String(
        payload.email || billing.email || customer.email || ""
      );
      if (!email) {
        return NextResponse.json({ ok: true, skipped: "no_customer_email" });
      }

      const lineItems = (payload.line_items as Array<Record<string, unknown>>) || [];
      const res = await recordOrderAndAttribution({
        workspaceId: store.workspaceId,
        storeId: store.id,
        externalOrderId: String(payload.id || payload.order_number || Date.now()),
        orderNumber: String(payload.number || payload.order_number || payload.id || ""),
        customerEmail: email,
        status: String(payload.status || "PAID").toUpperCase(),
        totalAmount: Number(payload.total || payload.total_price || 0),
        currency: String(payload.currency || "INR"),
        items: lineItems.map((li) => ({
          title: String(li.name || li.title || "Item"),
          sku: li.sku ? String(li.sku) : undefined,
          quantity: Number(li.quantity || 1),
          unitPrice: Number(li.price || 0),
        })),
      });

      await prisma.ecommerceStore.update({
        where: { id: store.id },
        data: { lastSyncAt: new Date(), syncStatus: "IDLE" },
      });

      return NextResponse.json({ ok: true, ...res });
    }

    const email = payload.email ? String(payload.email) : undefined;
    const ev = await ingestCustomerEvent({
      workspaceId: store.workspaceId,
      eventType: topic.replace(".", "_"),
      source: store.platform.toLowerCase(),
      email,
      externalRefId: payload.id ? String(payload.id) : undefined,
      idempotencyKey: `wh:${store.id}:${topic}:${payload.id || Date.now()}`,
      properties: payload,
    });

    return NextResponse.json({ ok: true, ...ev });
  } catch (err) {
    console.error("[Ecommerce Webhook Error]", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
