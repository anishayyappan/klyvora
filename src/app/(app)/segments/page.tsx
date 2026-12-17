"use client";

import React, { useEffect, useState } from "react";
import { Filter, Plus, Users, Trash2, RefreshCw } from "lucide-react";

interface SegmentItem {
  id: string;
  name: string;
  description: string | null;
  estimatedCount: number;
  updatedAt: string;
}

interface RuleItem {
  kind: "condition";
  field: string;
  operator: string;
  value: string;
}

export default function SegmentsPage() {
  const [segments, setSegments] = useState<SegmentItem[]>([]);
  const [showBuilder, setShowBuilder] = useState(false);
  const [name, setName] = useState("");
  const [combinator, setCombinator] = useState<"AND" | "OR">("AND");
  const [rules, setRules] = useState<RuleItem[]>([
    { kind: "condition", field: "subscriptionStatus", operator: "eq", value: "SUBSCRIBED" },
  ]);
  const [previewCount, setPreviewCount] = useState<number | null>(null);

  async function loadSegments() {
    const res = await fetch("/api/segments");
    const data = await res.json();
    if (res.ok) setSegments(data.segments || []);
  }

  useEffect(() => {
    loadSegments();
  }, []);

  async function handlePreview() {
    const res = await fetch("/api/segments/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        definition: { kind: "group", combinator, rules },
      }),
    });
    const data = await res.json();
    if (res.ok) setPreviewCount(data.estimatedCount);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/segments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        definition: { kind: "group", combinator, rules },
      }),
    });
    if (res.ok) {
      setShowBuilder(false);
      setName("");
      setPreviewCount(null);
      loadSegments();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Segments</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Dynamic audience segments updated automatically from customer behavior.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowBuilder(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
        >
          <Plus className="w-4 h-4" />
          Create Segment
        </button>
      </div>

      {showBuilder && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xs"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Segment name (e.g. High-Value Repeat Buyers)"
              className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <select
              value={combinator}
              onChange={(e) => setCombinator(e.target.value as "AND" | "OR")}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="AND">Match ALL conditions (AND)</option>
              <option value="OR">Match ANY condition (OR)</option>
            </select>
          </div>

          <div className="space-y-2">
            {rules.map((r, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2">
                <select
                  value={r.field}
                  onChange={(e) => {
                    const next = [...rules];
                    next[idx].field = e.target.value;
                    setRules(next);
                  }}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="subscriptionStatus">Subscription Status</option>
                  <option value="totalOrders">Total Orders</option>
                  <option value="totalSpent">Total Spent (₹)</option>
                  <option value="lastPurchaseAt">Last Purchase</option>
                  <option value="tag">Has Tag</option>
                  <option value="event">Triggered Event</option>
                  <option value="purchased_product">Purchased Product</option>
                </select>
                <select
                  value={r.operator}
                  onChange={(e) => {
                    const next = [...rules];
                    next[idx].operator = e.target.value;
                    setRules(next);
                  }}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="eq">equals</option>
                  <option value="neq">not equals</option>
                  <option value="gt">greater than</option>
                  <option value="gte">greater or equal</option>
                  <option value="lt">less than</option>
                  <option value="in_last_days">in last N days</option>
                  <option value="not_in_last_days">not in last N days</option>
                </select>
                <input
                  type="text"
                  value={r.value}
                  onChange={(e) => {
                    const next = [...rules];
                    next[idx].value = e.target.value;
                    setRules(next);
                  }}
                  placeholder="Value"
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
                {rules.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setRules(rules.filter((_, i) => i !== idx))}
                    className="p-1.5 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setRules([
                  ...rules,
                  { kind: "condition", field: "totalSpent", operator: "gt", value: "5000" },
                ])
              }
              className="text-xs font-medium text-[#00337C] hover:underline"
            >
              + Add condition
            </button>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handlePreview}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Estimate Audience Size
              </button>
              {previewCount !== null && (
                <span className="text-xs font-semibold text-[#00337C]">
                  {previewCount} matching contacts
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="px-3 py-1.5 text-xs text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
              >
                Save Segment
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {segments.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-xl p-10 text-center">
            <Filter className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">No segments yet</p>
          </div>
        ) : (
          segments.map((s) => (
            <div
              key={s.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{s.name}</h3>
                {s.description && (
                  <p className="text-xs text-slate-500 mt-1">{s.description}</p>
                )}
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold text-[#00337C]">
                  <Users className="w-3.5 h-3.5" />
                  {s.estimatedCount.toLocaleString()} contacts
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Recompute"
                    onClick={async () => {
                      await fetch(`/api/segments/${s.id}`, { method: "POST" });
                      loadSegments();
                    }}
                    className="p-1 text-slate-500 hover:bg-slate-100 rounded"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete"
                    onClick={async () => {
                      await fetch(`/api/segments/${s.id}`, { method: "DELETE" });
                      loadSegments();
                    }}
                    className="p-1 text-red-500 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
