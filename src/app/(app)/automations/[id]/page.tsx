"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Play, Pause, Trash2, Plus, Save } from "lucide-react";

interface FlowNodeItem {
  nodeKey: string;
  nodeType: string;
  label: string;
  config: Record<string, string | number>;
  nextNodeKey: string | null;
  trueNodeKey: string | null;
  falseNodeKey: string | null;
}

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
    configJson: string;
    nextNodeKey: string | null;
    trueNodeKey: string | null;
    falseNodeKey: string | null;
  }>;
  executions: Array<{
    id: string;
    status: string;
    exitReason: string | null;
    startedAt: string;
    contact: { id: string; email: string; firstName: string | null };
    steps: Array<{ id: string }>;
  }>;
}

export default function AutomationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [flow, setFlow] = useState<AutomationDetail | null>(null);
  const [nodes, setNodes] = useState<FlowNodeItem[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadFlow() {
    setLoading(true);
    const res = await fetch(`/api/automations/${params.id}`);
    const data = await res.json();
    if (res.ok && data.automation) {
      setFlow(data.automation);
      const parsed: FlowNodeItem[] = data.automation.nodes.map(
        (n: AutomationDetail["nodes"][number]) => ({
          nodeKey: n.nodeKey,
          nodeType: n.nodeType,
          label: n.label,
          config: JSON.parse(n.configJson || "{}"),
          nextNodeKey: n.nextNodeKey,
          trueNodeKey: n.trueNodeKey,
          falseNodeKey: n.falseNodeKey,
        })
      );
      setNodes(parsed);
      if (parsed.length > 0) setSelectedKey(parsed[0].nodeKey);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadFlow();
  }, [params.id]);

  const selectedNode = nodes.find((n) => n.nodeKey === selectedKey) || null;

  function addNode(nodeType: "SEND_EMAIL" | "WAIT" | "CONDITION" | "ADD_TAG") {
    const key = "n_" + Math.random().toString(36).slice(2, 6);
    const labels: Record<typeof nodeType, string> = {
      SEND_EMAIL: "Send Email",
      WAIT: "Time Delay",
      CONDITION: "Conditional Split",
      ADD_TAG: "Add Tag",
    };
    const configs: Record<typeof nodeType, Record<string, string | number>> = {
      SEND_EMAIL: {
        subject: "A special note for you, {{first_name}}",
        html: "<p>Hi {{first_name}}, check out our latest picks.</p>",
      },
      WAIT: { delayMinutes: 60 },
      CONDITION: { field: "totalOrders", value: 1 },
      ADD_TAG: { tagName: "engaged" },
    };

    const nextNodes = [...nodes];
    if (nextNodes.length > 0) {
      const last = nextNodes[nextNodes.length - 1];
      if (!last.nextNodeKey) last.nextNodeKey = key;
    }
    nextNodes.push({
      nodeKey: key,
      nodeType,
      label: labels[nodeType],
      config: configs[nodeType],
      nextNodeKey: null,
      trueNodeKey: null,
      falseNodeKey: null,
    });
    setNodes(nextNodes);
    setSelectedKey(key);
  }

  function updateSelected(patch: Partial<FlowNodeItem>) {
    setNodes((prev) =>
      prev.map((n) => (n.nodeKey === selectedKey ? { ...n, ...patch } : n))
    );
  }

  async function saveFlowNodes() {
    setSaving(true);
    setNotice(null);
    const res = await fetch(`/api/automations/${params.id}/nodes`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nodes }),
    });
    setSaving(false);
    setNotice(res.ok ? "Flow workflow saved." : "Failed to save flow.");
    if (res.ok) loadFlow();
  }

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

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading flow builder...</div>;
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
              Trigger: {flow.triggerType} · Re-entry: {flow.reentryRule} · Status: {flow.status}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={saveFlowNodes}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save Flow"}
          </button>
          <button
            type="button"
            onClick={toggleStatus}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
              flow.status === "ACTIVE"
                ? "bg-amber-50 text-amber-800 border border-amber-300"
                : "bg-emerald-600 text-white"
            }`}
          >
            {flow.status === "ACTIVE" ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Activate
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

      {notice && (
        <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#00337C] font-medium">
          {notice}
        </div>
      )}

      {/* Visual Flow Canvas + Node Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 bg-slate-100 border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 uppercase">
              Visual Flow Canvas
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => addNode("SEND_EMAIL")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-slate-300 text-xs font-medium hover:border-[#00337C]"
              >
                <Plus className="w-3 h-3" /> Email
              </button>
              <button
                type="button"
                onClick={() => addNode("WAIT")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-slate-300 text-xs font-medium hover:border-[#00337C]"
              >
                <Plus className="w-3 h-3" /> Wait
              </button>
              <button
                type="button"
                onClick={() => addNode("CONDITION")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-slate-300 text-xs font-medium hover:border-[#00337C]"
              >
                <Plus className="w-3 h-3" /> Split
              </button>
              <button
                type="button"
                onClick={() => addNode("ADD_TAG")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-slate-300 text-xs font-medium hover:border-[#00337C]"
              >
                <Plus className="w-3 h-3" /> Tag
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center space-y-2 py-2">
            {nodes.map((n, idx) => (
              <React.Fragment key={n.nodeKey}>
                <button
                  type="button"
                  onClick={() => setSelectedKey(n.nodeKey)}
                  className={`w-full max-w-sm text-left p-4 rounded-xl bg-white border-2 shadow-xs transition ${
                    selectedKey === n.nodeKey
                      ? "border-[#00337C]"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-[#00337C]">
                      {n.nodeType}
                    </span>
                    <span className="text-[10px] text-slate-400">{n.nodeKey}</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-1.5">
                    {n.label}
                  </div>
                  {n.nodeType === "SEND_EMAIL" && n.config.subject && (
                    <div className="text-xs text-slate-500 mt-0.5 truncate">
                      Subject: {String(n.config.subject)}
                    </div>
                  )}
                  {n.nodeType === "WAIT" && (
                    <div className="text-xs text-slate-500 mt-0.5">
                      Delay: {String(n.config.delayMinutes || 60)} minutes
                    </div>
                  )}
                </button>
                {idx < nodes.length - 1 && (
                  <div className="h-5 w-0.5 bg-slate-300" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Node Inspector */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 self-start">
          <h2 className="text-sm font-semibold text-slate-900">
            Node Configuration
          </h2>
          {!selectedNode ? (
            <p className="text-xs text-slate-500">Select a node on the canvas to edit it.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Label</label>
                <input
                  type="text"
                  value={selectedNode.label}
                  onChange={(e) => updateSelected({ label: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              {selectedNode.nodeType === "SEND_EMAIL" && (
                <>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Email Subject
                    </label>
                    <input
                      type="text"
                      value={String(selectedNode.config.subject || "")}
                      onChange={(e) =>
                        updateSelected({
                          config: { ...selectedNode.config, subject: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Email Body (HTML)
                    </label>
                    <textarea
                      rows={4}
                      value={String(selectedNode.config.html || "")}
                      onChange={(e) =>
                        updateSelected({
                          config: { ...selectedNode.config, html: e.target.value },
                        })
                      }
                      className="w-full p-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </>
              )}

              {selectedNode.nodeType === "WAIT" && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Delay (Minutes)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={Number(selectedNode.config.delayMinutes || 60)}
                    onChange={(e) =>
                      updateSelected({
                        config: {
                          ...selectedNode.config,
                          delayMinutes: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              {selectedNode.nodeType === "ADD_TAG" && (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Tag Name
                  </label>
                  <input
                    type="text"
                    value={String(selectedNode.config.tagName || "")}
                    onChange={(e) =>
                      updateSelected({
                        config: { ...selectedNode.config, tagName: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              {selectedNode.nodeType === "CONDITION" && (
                <>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Condition Field
                    </label>
                    <select
                      value={String(selectedNode.config.field || "totalOrders")}
                      onChange={(e) =>
                        updateSelected({
                          config: { ...selectedNode.config, field: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="totalOrders">Total Orders &gt;=</option>
                      <option value="totalSpent">Total Spent &gt;=</option>
                      <option value="hasTag">Has Tag</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Value</label>
                    <input
                      type="text"
                      value={String(selectedNode.config.value || "")}
                      onChange={(e) =>
                        updateSelected({
                          config: { ...selectedNode.config, value: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Execution History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 flex justify-between text-sm font-semibold text-slate-900">
          <span>Execution History ({flow.enteredCount} entered)</span>
          <span className="text-xs font-normal text-slate-500">
            ₹{flow.attributedRevenue.toLocaleString("en-IN")} attributed revenue
          </span>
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
                <th className="py-2.5 px-4">Steps</th>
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
                  <td className="py-2.5 px-4 text-slate-600">{ex.steps.length}</td>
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
