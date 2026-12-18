"use client";

import React, { useEffect, useState } from "react";
import {
  ShoppingBag,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Trash2,
} from "lucide-react";

interface StoreItem {
  id: string;
  platform: string;
  storeName: string;
  storeUrl: string;
  webhookSecret: string;
  syncStatus: string;
  lastSyncAt: string | null;
  lastError: string | null;
  _count?: { products: number; orders: number };
}

export default function IntegrationsPage() {
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [platform, setPlatform] = useState<"WOOCOMMERCE" | "SHOPIFY" | "CUSTOM_API">(
    "WOOCOMMERCE"
  );
  const [storeName, setStoreName] = useState("");
  const [storeUrl, setStoreUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadStores() {
    const res = await fetch("/api/integrations");
    const data = await res.json();
    if (res.ok) setStores(data.stores || []);
  }

  useEffect(() => {
    loadStores();
  }, []);

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setConnecting(true);
    try {
      const res = await fetch("/api/integrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform,
          storeName,
          storeUrl,
          credentials: { apiKey, apiSecret },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to connect store.");
      } else {
        const sync = data.initialSync;
        setNotice(
          sync
            ? `Store verified and connected! Synced ${sync.customersSynced} customers, ${sync.productsSynced} products, and ${sync.ordersSynced} orders.`
            : `Store verified and connected. Webhook HMAC Secret: ${data.store.webhookSecret}`
        );
        setStoreName("");
        setStoreUrl("");
        setApiKey("");
        setApiSecret("");
        loadStores();
      }
    } catch {
      setError("Network error while verifying store connection.");
    } finally {
      setConnecting(false);
    }
  }

  async function handleSync(id: string) {
    setError(null);
    setNotice(null);
    setSyncingId(id);
    try {
      const res = await fetch(`/api/integrations/${id}/sync`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sync failed.");
      } else {
        setNotice(
          `Sync complete: ${data.report.customersSynced} customers, ${data.report.productsSynced} products, ${data.report.ordersSynced} new orders synced.`
        );
      }
      loadStores();
    } finally {
      setSyncingId(null);
    }
  }

  async function handleVerify(id: string) {
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/integrations/${id}/verify`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Connection test failed.");
    } else {
      setNotice("Store REST API connection verified successfully.");
    }
    loadStores();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/integrations/${id}`, { method: "DELETE" });
    loadStores();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Ecommerce Integrations
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Connect WooCommerce, Shopify, or custom storefront webhooks to sync customers, products, and orders.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      <form
        onSubmit={handleConnect}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#00337C]" />
          Connect Store
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as typeof platform)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="WOOCOMMERCE">WooCommerce</option>
            <option value="SHOPIFY">Shopify</option>
            <option value="CUSTOM_API">Generic REST / Webhook</option>
          </select>
          <input
            type="text"
            required
            value={storeName}
            onChange={(e) => setStoreName(e.target.value)}
            placeholder="Store Name"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="url"
            required
            value={storeUrl}
            onChange={(e) => setStoreUrl(e.target.value)}
            placeholder="https://yourstore.com"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            required={platform !== "CUSTOM_API"}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={
              platform === "WOOCOMMERCE"
                ? "Consumer Key (ck_...)"
                : "Access Token"
            }
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="password"
            required={platform === "WOOCOMMERCE"}
            value={apiSecret}
            onChange={(e) => setApiSecret(e.target.value)}
            placeholder="Consumer Secret (cs_...)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            disabled={connecting}
            className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357] disabled:opacity-60"
          >
            {connecting ? "Verifying & Syncing..." : "Verify & Connect Store"}
          </button>
        </div>
        <p className="text-[11px] text-slate-500">
          In WooCommerce, go to <strong>WooCommerce → Settings → Advanced → REST API</strong>, create a key with <strong>Read</strong> (or Read/Write) permissions, and paste the Consumer Key & Consumer Secret above.
        </p>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {stores.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-xl p-10 text-center">
            <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">
              No ecommerce stores connected yet
            </p>
          </div>
        ) : (
          stores.map((s) => (
            <div
              key={s.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-[#00337C]">
                  {s.platform}
                </span>
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    s.syncStatus === "ERROR"
                      ? "bg-red-100 text-red-700"
                      : s.syncStatus === "SYNCING"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {s.syncStatus}
                </span>
              </div>

              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {s.storeName}
                </h3>
                <p className="text-xs text-slate-500">{s.storeUrl}</p>
              </div>

              {s.lastError && (
                <div className="p-2 rounded bg-red-50 border border-red-200 text-[11px] text-red-700">
                  {s.lastError}
                </div>
              )}

              <div className="text-[11px] text-slate-600 space-y-1 pt-2 border-t border-slate-100">
                <div>
                  Synced: <strong>{s._count?.products ?? 0}</strong> products ·{" "}
                  <strong>{s._count?.orders ?? 0}</strong> orders
                  {s.lastSyncAt && (
                    <span className="text-slate-400">
                      {" "}
                      · Last sync {new Date(s.lastSyncAt).toLocaleString()}
                    </span>
                  )}
                </div>
                <div>
                  Webhook URL:{" "}
                  <code className="bg-slate-100 px-1.5 py-0.5 rounded">
                    /api/webhooks/ecommerce/{s.id}
                  </code>
                </div>
                <div>
                  Webhook Secret:{" "}
                  <code className="bg-slate-100 px-1.5 py-0.5 rounded">
                    {s.webhookSecret}
                  </code>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={syncingId === s.id}
                  onClick={() => handleSync(s.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${syncingId === s.id ? "animate-spin" : ""}`}
                  />
                  {syncingId === s.id ? "Syncing..." : "Sync Contacts & Orders"}
                </button>
                <button
                  type="button"
                  onClick={() => handleVerify(s.id)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Test Connection
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(s.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-xs font-medium text-red-600 hover:bg-red-50 ml-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
