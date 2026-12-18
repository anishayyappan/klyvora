import { prisma } from "@/lib/prisma";
import { decryptJson } from "@/lib/crypto";
import { normalizeEmail } from "@/services/audience";
import { recordOrderAndAttribution } from "@/services/events";

export function assertSafeStoreUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Store URL must use http or https.");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("169.254.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    throw new Error("Private or loopback store URLs are not allowed.");
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

function buildWooAuthHeaders(consumerKey: string, consumerSecret: string) {
  const token = Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");
  return {
    Authorization: `Basic ${token}`,
    Accept: "application/json",
    "User-Agent": "klyvora-sync/1.0",
  };
}

async function wooFetch<T>(
  baseUrl: string,
  endpoint: string,
  consumerKey: string,
  consumerSecret: string
): Promise<T> {
  const url = `${baseUrl}/wp-json/wc/v3/${endpoint.replace(/^\/+/, "")}`;
  let res = await fetch(url, {
    headers: buildWooAuthHeaders(consumerKey, consumerSecret),
    signal: AbortSignal.timeout(20000),
  });

  // Some shared WordPress hosts strip the Authorization header; retry with query auth over HTTPS
  if (res.status === 401 && url.startsWith("https://")) {
    const sep = url.includes("?") ? "&" : "?";
    const fallbackUrl = `${url}${sep}consumer_key=${encodeURIComponent(
      consumerKey
    )}&consumer_secret=${encodeURIComponent(consumerSecret)}`;
    res = await fetch(fallbackUrl, {
      headers: { Accept: "application/json", "User-Agent": "klyvora-sync/1.0" },
      signal: AbortSignal.timeout(20000),
    });
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let detail = text.slice(0, 200);
    try {
      const json = JSON.parse(text) as { message?: string; code?: string };
      if (json.message) detail = json.message;
    } catch {
      // keep raw snippet
    }
    throw new Error(`WooCommerce API HTTP ${res.status}: ${detail || res.statusText}`);
  }

  return (await res.json()) as T;
}

export async function verifyStoreConnection(params: {
  platform: string;
  storeUrl: string;
  credentials: Record<string, unknown>;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const baseUrl = assertSafeStoreUrl(params.storeUrl);

    if (params.platform === "WOOCOMMERCE") {
      const key = String(params.credentials.apiKey || "").trim();
      const secret = String(params.credentials.apiSecret || "").trim();
      if (!key || !secret) {
        return {
          ok: false,
          error: "WooCommerce Consumer Key and Consumer Secret are required.",
        };
      }
      await wooFetch(baseUrl, "orders?per_page=1", key, secret);
      return { ok: true };
    }

    if (params.platform === "SHOPIFY") {
      const token = String(params.credentials.apiKey || "").trim();
      if (!token) {
        return { ok: false, error: "Shopify Admin API access token is required." };
      }
      const res = await fetch(`${baseUrl}/admin/api/2024-10/shop.json`, {
        headers: { "X-Shopify-Access-Token": token, Accept: "application/json" },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        return { ok: false, error: `Shopify API HTTP ${res.status}` };
      }
      return { ok: true };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Connection verification failed",
    };
  }
}

export async function syncStoreData(storeId: string, workspaceId: string) {
  const store = await prisma.ecommerceStore.findFirst({
    where: { id: storeId, workspaceId },
  });
  if (!store) throw new Error("Store not found");

  await prisma.ecommerceStore.update({
    where: { id: store.id },
    data: { syncStatus: "SYNCING", lastError: null },
  });

  try {
    const baseUrl = assertSafeStoreUrl(store.storeUrl);
    const creds = decryptJson<Record<string, unknown>>(store.encryptedCredentials);

    let customersSynced = 0;
    let productsSynced = 0;
    let ordersSynced = 0;

    if (store.platform === "WOOCOMMERCE") {
      const key = String(creds.apiKey || "").trim();
      const secret = String(creds.apiSecret || "").trim();
      if (!key || !secret) {
        throw new Error("Missing WooCommerce API credentials");
      }

      // 1. Sync registered WooCommerce customers (up to 5 pages = 500 per manual sync)
      for (let page = 1; page <= 5; page++) {
        const customers = await wooFetch<
          Array<{
            id: number;
            email: string;
            first_name?: string;
            last_name?: string;
            billing?: { phone?: string; first_name?: string; last_name?: string };
          }>
        >(baseUrl, `customers?per_page=100&page=${page}`, key, secret);

        if (!Array.isArray(customers) || customers.length === 0) break;

        for (const c of customers) {
          if (!c.email || !c.email.includes("@")) continue;
          const emailNormalized = normalizeEmail(c.email);

          const suppressed = await prisma.suppressionRecord.findUnique({
            where: {
              workspaceId_emailNormalized: { workspaceId, emailNormalized },
            },
          });

          await prisma.contact.upsert({
            where: {
              workspaceId_emailNormalized: { workspaceId, emailNormalized },
            },
            update: {
              firstName: c.first_name || c.billing?.first_name || undefined,
              lastName: c.last_name || c.billing?.last_name || undefined,
              phone: c.billing?.phone || undefined,
            },
            create: {
              workspaceId,
              email: c.email.trim(),
              emailNormalized,
              firstName: c.first_name || c.billing?.first_name || null,
              lastName: c.last_name || c.billing?.last_name || null,
              phone: c.billing?.phone || null,
              source: "woocommerce",
              subscriptionStatus: suppressed ? "SUPPRESSED" : "SUBSCRIBED",
              consentAt: suppressed ? null : new Date(),
              consentSource: suppressed ? null : "woocommerce_sync",
            },
          });
          customersSynced++;
        }

        if (customers.length < 100) break;
      }

      // 2. Sync WooCommerce products
      for (let page = 1; page <= 3; page++) {
        const products = await wooFetch<
          Array<{
            id: number;
            name: string;
            sku?: string;
            price?: string;
            permalink?: string;
            status?: string;
            images?: Array<{ src?: string }>;
          }>
        >(baseUrl, `products?per_page=100&page=${page}`, key, secret);

        if (!Array.isArray(products) || products.length === 0) break;

        for (const p of products) {
          await prisma.ecommerceProduct.upsert({
            where: {
              storeId_externalId: { storeId: store.id, externalId: String(p.id) },
            },
            update: {
              title: p.name || "Untitled Product",
              sku: p.sku || null,
              price: Number(p.price || 0),
              imageUrl: p.images?.[0]?.src || null,
              productUrl: p.permalink || null,
              status: (p.status || "ACTIVE").toUpperCase(),
            },
            create: {
              workspaceId,
              storeId: store.id,
              externalId: String(p.id),
              title: p.name || "Untitled Product",
              sku: p.sku || null,
              price: Number(p.price || 0),
              imageUrl: p.images?.[0]?.src || null,
              productUrl: p.permalink || null,
              status: (p.status || "ACTIVE").toUpperCase(),
            },
          });
          productsSynced++;
        }

        if (products.length < 100) break;
      }

      // 3. Sync WooCommerce orders (also captures guest checkout buyers!)
      for (let page = 1; page <= 5; page++) {
        const orders = await wooFetch<
          Array<{
            id: number;
            number?: string;
            status?: string;
            total?: string;
            currency?: string;
            date_created_gmt?: string;
            billing?: {
              email?: string;
              first_name?: string;
              last_name?: string;
              phone?: string;
            };
            line_items?: Array<{
              name?: string;
              sku?: string;
              quantity?: number;
              price?: number | string;
            }>;
          }>
        >(baseUrl, `orders?per_page=100&page=${page}`, key, secret);

        if (!Array.isArray(orders) || orders.length === 0) break;

        for (const o of orders) {
          const email = o.billing?.email?.trim();
          if (!email || !email.includes("@")) continue;

          const emailNormalized = normalizeEmail(email);
          const suppressed = await prisma.suppressionRecord.findUnique({
            where: {
              workspaceId_emailNormalized: { workspaceId, emailNormalized },
            },
          });

          // Ensure guest buyer contact has name/phone/consent status populated
          await prisma.contact.upsert({
            where: {
              workspaceId_emailNormalized: { workspaceId, emailNormalized },
            },
            update: {
              firstName: o.billing?.first_name || undefined,
              lastName: o.billing?.last_name || undefined,
              phone: o.billing?.phone || undefined,
            },
            create: {
              workspaceId,
              email,
              emailNormalized,
              firstName: o.billing?.first_name || null,
              lastName: o.billing?.last_name || null,
              phone: o.billing?.phone || null,
              source: "woocommerce_order",
              subscriptionStatus: suppressed ? "SUPPRESSED" : "SUBSCRIBED",
              consentAt: suppressed ? null : new Date(),
              consentSource: suppressed ? null : "woocommerce_order_sync",
            },
          });

          const res = await recordOrderAndAttribution({
            workspaceId,
            storeId: store.id,
            externalOrderId: String(o.id),
            orderNumber: String(o.number || o.id),
            customerEmail: email,
            status: String(o.status || "PAID").toUpperCase(),
            totalAmount: Number(o.total || 0),
            currency: o.currency || "INR",
            orderedAt: o.date_created_gmt
              ? new Date(o.date_created_gmt + "Z")
              : new Date(),
            items: (o.line_items || []).map((li) => ({
              title: String(li.name || "Item"),
              sku: li.sku ? String(li.sku) : undefined,
              quantity: Number(li.quantity || 1),
              unitPrice: Number(li.price || 0),
            })),
          });
          if (!res.deduplicated) ordersSynced++;
        }

        if (orders.length < 100) break;
      }
    }

    await prisma.ecommerceStore.update({
      where: { id: store.id },
      data: {
        syncStatus: "IDLE",
        lastSyncAt: new Date(),
        lastError: null,
      },
    });

    return { customersSynced, productsSynced, ordersSynced };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed";
    await prisma.ecommerceStore.update({
      where: { id: store.id },
      data: {
        syncStatus: "ERROR",
        lastError: message.slice(0, 500),
      },
    });
    throw err;
  }
}
