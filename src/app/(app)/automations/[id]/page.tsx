"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Play, Pause, Trash2 } from "lucide-react";

interface AutomationDetail {
  id: string;
  name: string;
  description: string | null;
  triggerType: string;
  status: string;
  reentryRule: string;
  enteredCount: number;
  completedCount: number;
  attributedRevenue: number;
  nodes: Array<{
    id: string;
    nodeKey: string;
    nodeType: string;
    label: string;
  }>;
  executions: Array<{
    id: string;
    status: string;
    exitReason: string | null;
    startedAt: string;
    contact: { id: string; email: string; firstName: string | null };
    steps: Array<{ id: string; nodeKey: string; nodeType: string; status: string }>;
  }>;
}

export default function AutomationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [flow, setFlow] = useState<AutomationDetail | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadFlow() {
    setLoading(true);
    const res = await fetch(`/api/automations/${params.id}`);
    const data = await res.json();
    if (res.ok) setFlow(data.automation);
    setLoading(false);
  }

  useEffect(() => {
    loadFlow();
  }, [params.id]);

  async function toggleStatus() {
    if (!flow) return;
    const nextStatus = flow.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    await fetch(`/api/automations/${flow.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    loadFlow();
  }

  async function handleDelete() {
    const res = await fetch(`/api/automations/${params.id}`, { method: "DELETE" });
    if (res.ok) router.push("/automations");
  }

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading automation...</div>;
  if (!flow) return <div className="p-8 text-sm text-red-600">Automation not found.</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/automations"
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{flow.name}</h1>
            <p className="text-xs text-slate-500">
              Trigger: {flow.triggerType} · Re-entry: {flow.reentryRule} · Status:{" "}
              {flow.status}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleStatus}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
              flow.status === "ACTIVE"
                ? "bg-amber-50 text-amber-800 border border-amber-300"
                : "bg-[#00337C] text-white"
            }`}
          >
            {flow.status === "ACTIVE" ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause Flow
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Activate Flow
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-xs font-medium hover:bg-red-50"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Entered Contacts</div>
          <div className="text-2xl font-bold mt-1">{flow.enteredCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Completed Journeys</div>
          <div className="text-2xl font-bold mt-1">{flow.completedCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Attributed Revenue</div>
          <div className="text-2xl font-bold mt-1">
            ₹{flow.attributedRevenue.toLocaleString("en-IN")}
          </div>
        </div>
      </div>

      {/* Journey Nodes */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Journey Workflow
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {flow.nodes.map((n, idx) => (
            <React.Fragment key={n.id}>
              <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                <div className="text-[10px] font-semibold text-[#00337C] uppercase">
                  {n.nodeType}
                </div>
                <div className="font-medium text-slate-900">{n.label}</div>
              </div>
              {idx < flow.nodes.length - 1 && (
                <span className="text-slate-400 font-bold">→</span>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Execution History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Execution History
          </h2>
        </div>
        {flow.executions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No contacts have entered this automation yet.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2.5 px-4">Contact</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Steps Completed</th>
                <th className="py-2.5 px-4">Started</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {flow.executions.map((ex) => (
                <tr key={ex.id}>
                  <td className="py-2.5 px-4 font-medium text-slate-900">
                    {ex.contact.email}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {ex.status}
                      {ex.exitReason ? ` (${ex.exitReason})` : ""}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">
                    {ex.steps.length} steps
                  </td>
                  <td className="py-2.5 px-4 text-slate-500">
                    {new Date(ex.startedAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
