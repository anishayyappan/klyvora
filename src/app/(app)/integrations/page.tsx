"use client";

import React, { useEffect, useState } from "react";
import { ShoppingBag, Plus } from "lucide-react";

interface StoreItem {
  id: string;
  platform: string;
  storeName: string;
  storeUrl: string;
  syncStatus: string;
  lastSyncAt: string | null;
}

export default function IntegrationsPage() {
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [platform, setPlatform] = useState<"WOOCOMMERCE" | "SHOPIFY" | "CUSTOM_API">("WOOCOMMERCE");
  const [storeName, setStoreName] = useState("");
  const [storeUrl, setStoreUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);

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
    if (res.ok) {
      setCreatedSecret(data.store.webhookSecret);
      setStoreName("");
      setStoreUrl("");
      setApiKey("");
      setApiSecret("");
      loadStores();
    }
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
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Consumer Key / Access Token"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="password"
            value={apiSecret}
            onChange={(e) => setApiSecret(e.target.value)}
            placeholder="Consumer Secret"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
          >
            Connect Store
          </button>
        </div>

        {createdSecret && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            Store connected. Webhook HMAC Secret: <code className="font-mono font-bold">{createdSecret}</code>
          </div>
        )}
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
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-[#00337C]">
                  {s.platform}
                </span>
                <span className="text-xs text-slate-500">{s.syncStatus}</span>
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                {s.storeName}
              </h3>
              <p className="text-xs text-slate-500">{s.storeUrl}</p>
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                Webhook URL:{" "}
                <code className="bg-slate-100 px-1.5 py-0.5 rounded">
                  /api/webhooks/ecommerce/{s.id}
                </code>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
