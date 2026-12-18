"use client";

import React, { useEffect, useState } from "react";
import { Sparkles, Plus, Trash2, Code2, Play, Pause } from "lucide-react";

interface FormItem {
  id: string;
  name: string;
  formType: string;
  status: string;
  headline: string;
  subheadline: string | null;
  buttonText: string;
  submissions: number;
  list?: { id: string; name: string } | null;
}

export default function FormsPage() {
  const [forms, setForms] = useState<FormItem[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [lists, setLists] = useState<Array<{ id: string; name: string }>>([]);
  const [showNew, setShowNew] = useState(false);

  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("Unlock 10% Off Your First Order");
  const [subheadline, setSubheadline] = useState(
    "Join our VIP list for early access and exclusive drops."
  );
  const [buttonText, setButtonText] = useState("Claim 10% Off");
  const [listId, setListId] = useState("");
  const [triggerDelaySec, setTriggerDelaySec] = useState(5);

  async function loadAll() {
    const [fRes, lRes] = await Promise.all([fetch("/api/forms"), fetch("/api/lists")]);
    const fData = await fRes.json();
    const lData = await lRes.json();
    if (fRes.ok) {
      setForms(fData.forms || []);
      setWorkspaceId(fData.workspaceId || "");
    }
    if (lRes.ok) setLists(lData.lists || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/forms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        headline,
        subheadline,
        buttonText,
        listId: listId || null,
        triggerDelaySec: Number(triggerDelaySec),
      }),
    });
    if (res.ok) {
      setShowNew(false);
      setName("");
      loadAll();
    }
  }

  async function toggleStatus(id: string, current: string) {
    await fetch(`/api/forms/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: current === "ACTIVE" ? "PAUSED" : "ACTIVE" }),
    });
    loadAll();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/forms/${id}`, { method: "DELETE" });
    loadAll();
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "https://klyvora.edigimark.com";
  const snippet = `<script src="${origin}/api/public/klyvora.js?w=${workspaceId}" async></script>`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Signup Forms & Storefront Popups
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Capture consented subscribers from your WooCommerce or Shopify storefront and trigger welcome flows automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
        >
          <Plus className="w-4 h-4" /> Create Form
        </button>
      </div>

      {/* Storefront Snippet */}
      {workspaceId && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <Code2 className="w-4 h-4 text-[#00337C]" />
            Storefront Embed Script (paste before &lt;/body&gt; on your store)
          </div>
          <pre className="p-3 rounded-lg bg-slate-900 text-emerald-300 text-xs overflow-x-auto">
            {snippet}
          </pre>
        </div>
      )}

      {showNew && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Form Name (e.g. Welcome 10% Popup)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <select
              value={listId}
              onChange={(e) => setListId(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Add subscribers to List (optional)</option>
              {lists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Popup Headline"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={subheadline}
              onChange={(e) => setSubheadline(e.target.value)}
              placeholder="Subheadline"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={buttonText}
              onChange={(e) => setButtonText(e.target.value)}
              placeholder="Button Text"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="number"
              min={0}
              max={120}
              value={triggerDelaySec}
              onChange={(e) => setTriggerDelaySec(Number(e.target.value))}
              placeholder="Delay (seconds)"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="px-3 py-1.5 text-xs text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
            >
              Publish Form
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {forms.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-xl p-10 text-center">
            <Sparkles className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">No signup forms yet</p>
          </div>
        ) : (
          forms.map((f) => (
            <div
              key={f.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-[#00337C]">
                  {f.formType}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleStatus(f.id, f.status)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${
                      f.status === "ACTIVE"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {f.status === "ACTIVE" ? (
                      <>
                        <Pause className="w-3 h-3" /> Active
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" /> Paused
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(f.id)}
                    className="p-1 text-red-500 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">{f.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{f.headline}</p>
              </div>
              <div className="text-xs text-slate-600 pt-2 border-t border-slate-100 flex justify-between">
                <span>
                  List: <strong>{f.list?.name || "Workspace Contacts"}</strong>
                </span>
                <span>
                  Submissions: <strong>{f.submissions}</strong>
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
