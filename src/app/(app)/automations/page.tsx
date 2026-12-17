"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Workflow, Plus, Play, Pause, Zap } from "lucide-react";

interface AutomationItem {
  id: string;
  name: string;
  description: string | null;
  triggerType: string;
  status: string;
  enteredCount: number;
  completedCount: number;
  attributedRevenue: number;
  nodes: Array<{ id: string; nodeKey: string; nodeType: string; label: string }>;
}

const PREBUILT_BLUEPRINTS = [
  {
    name: "Welcome Series",
    triggerType: "NEW_SUBSCRIBER",
    description: "Greet new subscribers and share a first-purchase incentive.",
    nodes: [
      { nodeKey: "n1", nodeType: "TRIGGER", label: "New Subscriber", config: {}, nextNodeKey: "n2" },
      { nodeKey: "n2", nodeType: "SEND_EMAIL", label: "Send Welcome Email", config: { subject: "Welcome to our store, {{first_name}}!" }, nextNodeKey: "n3" },
      { nodeKey: "n3", nodeType: "WAIT", label: "Wait 2 days", config: { delayMinutes: 2880 }, nextNodeKey: "n4" },
      { nodeKey: "n4", nodeType: "END", label: "End Journey", config: {}, nextNodeKey: null },
    ],
  },
  {
    name: "Abandoned Cart Recovery",
    triggerType: "ADDED_TO_CART",
    description: "Nudge shoppers who added items to cart; exits automatically on purchase.",
    nodes: [
      { nodeKey: "n1", nodeType: "TRIGGER", label: "Added to Cart", config: {}, nextNodeKey: "n2" },
      { nodeKey: "n2", nodeType: "WAIT", label: "Wait 2 hours", config: { delayMinutes: 120 }, nextNodeKey: "n3" },
      { nodeKey: "n3", nodeType: "SEND_EMAIL", label: "Cart Reminder", config: { subject: "Still thinking about your cart, {{first_name}}?" }, nextNodeKey: "n4" },
      { nodeKey: "n4", nodeType: "END", label: "End Journey", config: {}, nextNodeKey: null },
    ],
  },
  {
    name: "Abandoned Checkout Recovery",
    triggerType: "CHECKOUT_STARTED",
    description: "Recover abandoned checkouts; exits automatically if customer completes purchase.",
    nodes: [
      { nodeKey: "n1", nodeType: "TRIGGER", label: "Checkout Started", config: {}, nextNodeKey: "n2" },
      { nodeKey: "n2", nodeType: "WAIT", label: "Wait 1 hour", config: { delayMinutes: 60 }, nextNodeKey: "n3" },
      { nodeKey: "n3", nodeType: "SEND_EMAIL", label: "Checkout Reminder", config: { subject: "Complete your checkout before items sell out" }, nextNodeKey: "n4" },
      { nodeKey: "n4", nodeType: "END", label: "End Journey", config: {}, nextNodeKey: null },
    ],
  },
  {
    name: "Post-Purchase Follow-up",
    triggerType: "ORDER_PLACED",
    description: "Thank buyers and tag high spenders automatically.",
    nodes: [
      { nodeKey: "n1", nodeType: "TRIGGER", label: "Order Placed", config: {}, nextNodeKey: "n2" },
      { nodeKey: "n2", nodeType: "CONDITION", label: "Spent >= ₹5,000?", config: { field: "totalSpent", value: 5000 }, trueNodeKey: "n3", falseNodeKey: "n4" },
      { nodeKey: "n3", nodeType: "ADD_TAG", label: "Tag VIP", config: { tagName: "vip" }, nextNodeKey: "n4" },
      { nodeKey: "n4", nodeType: "SEND_EMAIL", label: "Order Thank You", config: { subject: "Thank you for your order, {{first_name}}!" }, nextNodeKey: null },
    ],
  },
  {
    name: "Product Replenishment Reminder",
    triggerType: "ORDER_PLACED",
    description: "Remind repeat-consumable buyers to restock after 30 days.",
    nodes: [
      { nodeKey: "n1", nodeType: "TRIGGER", label: "Order Placed", config: {}, nextNodeKey: "n2" },
      { nodeKey: "n2", nodeType: "WAIT", label: "Wait 30 days", config: { delayMinutes: 43200 }, nextNodeKey: "n3" },
      { nodeKey: "n3", nodeType: "SEND_EMAIL", label: "Time to Restock", config: { subject: "Running low? Reorder in 1 click" }, nextNodeKey: null },
    ],
  },
  {
    name: "Customer Winback",
    triggerType: "CUSTOMER_INACTIVE",
    description: "Re-engage lapsed buyers who haven't ordered in 60+ days.",
    nodes: [
      { nodeKey: "n1", nodeType: "TRIGGER", label: "Customer Inactive", config: {}, nextNodeKey: "n2" },
      { nodeKey: "n2", nodeType: "SEND_EMAIL", label: "We Miss You Offer", config: { subject: "We miss you — enjoy 15% off your next order" }, nextNodeKey: null },
    ],
  },
  {
    name: "First-to-Second Purchase Conversion",
    triggerType: "ORDER_PLACED",
    description: "Convert one-time buyers into repeat customers.",
    nodes: [
      { nodeKey: "n1", nodeType: "TRIGGER", label: "Order Placed", config: {}, nextNodeKey: "n2" },
      { nodeKey: "n2", nodeType: "WAIT", label: "Wait 14 days", config: { delayMinutes: 20160 }, nextNodeKey: "n3" },
      { nodeKey: "n3", nodeType: "CONDITION", label: "Orders == 1?", config: { field: "totalOrders", value: 1 }, trueNodeKey: "n4", falseNodeKey: null },
      { nodeKey: "n4", nodeType: "SEND_EMAIL", label: "Second Order Perk", config: { subject: "A special thank-you gift for your 2nd order" }, nextNodeKey: null },
    ],
  },
  {
    name: "Customer Birthday Campaign",
    triggerType: "CUSTOM_EVENT",
    description: "Celebrate customer birthdays with a personalized reward.",
    nodes: [
      { nodeKey: "n1", nodeType: "TRIGGER", label: "Birthday Event", config: {}, nextNodeKey: "n2" },
      { nodeKey: "n2", nodeType: "SEND_EMAIL", label: "Birthday Gift", config: { subject: "Happy Birthday {{first_name}}! Here's a gift" }, nextNodeKey: null },
    ],
  },
  {
    name: "Customer Re-engagement",
    triggerType: "CUSTOMER_INACTIVE",
    description: "Verify interest from unengaged subscribers before sunsetting.",
    nodes: [
      { nodeKey: "n1", nodeType: "TRIGGER", label: "Subscriber Inactive", config: {}, nextNodeKey: "n2" },
      { nodeKey: "n2", nodeType: "SEND_EMAIL", label: "Still Want Emails?", config: { subject: "Do you still want to hear from us?" }, nextNodeKey: null },
    ],
  },
  {
    name: "VIP Customer Journey",
    triggerType: "ORDER_PLACED",
    description: "Exclusive concierge perks for top-tier customers.",
    nodes: [
      { nodeKey: "n1", nodeType: "TRIGGER", label: "Order Placed", config: {}, nextNodeKey: "n2" },
      { nodeKey: "n2", nodeType: "CONDITION", label: "Spent >= ₹10,000?", config: { field: "totalSpent", value: 10000 }, trueNodeKey: "n3", falseNodeKey: null },
      { nodeKey: "n3", nodeType: "ADD_TAG", label: "Add VIP Tier", config: { tagName: "vip-gold" }, nextNodeKey: "n4" },
      { nodeKey: "n4", nodeType: "SEND_EMAIL", label: "VIP Welcome", config: { subject: "Welcome to our VIP Inner Circle" }, nextNodeKey: null },
    ],
  },
];

export default function AutomationsPage() {
  const [flows, setFlows] = useState<AutomationItem[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  async function loadFlows() {
    const res = await fetch("/api/automations");
    const data = await res.json();
    if (res.ok) setFlows(data.automations || []);
  }

  useEffect(() => {
    loadFlows();
  }, []);

  async function createFromBlueprint(bp: (typeof PREBUILT_BLUEPRINTS)[number]) {
    const res = await fetch("/api/automations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bp),
    });
    if (res.ok) {
      setShowCreate(false);
      loadFlows();
    }
  }

  async function toggleStatus(id: string, current: string) {
    const nextStatus = current === "ACTIVE" ? "PAUSED" : "ACTIVE";
    const res = await fetch(`/api/automations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) loadFlows();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Automations</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Event-driven customer journeys with persistent state, delays, branching, and purchase exit conditions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
        >
          <Plus className="w-4 h-4" />
          New Automation
        </button>
      </div>

      {showCreate && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Prebuilt Ecommerce Journeys ({PREBUILT_BLUEPRINTS.length} blueprints)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {PREBUILT_BLUEPRINTS.map((bp) => (
              <div
                key={bp.name}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between"
              >
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00337C] bg-blue-100 px-2 py-0.5 rounded">
                    <Zap className="w-3 h-3" /> {bp.triggerType}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900 mt-2">
                    {bp.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">{bp.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => createFromBlueprint(bp)}
                  className="mt-4 w-full py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
                >
                  Use Blueprint
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {flows.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Workflow className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">
              No automation flows created yet
            </p>
          </div>
        ) : (
          flows.map((f) => (
            <div
              key={f.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {f.triggerType}
                  </span>
                  <Link
                    href={`/automations/${f.id}`}
                    className="block text-base font-semibold text-[#00337C] hover:underline mt-2"
                  >
                    {f.name}
                  </Link>
                  {f.description && (
                    <p className="text-xs text-slate-500 mt-0.5">{f.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => toggleStatus(f.id, f.status)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    f.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {f.status === "ACTIVE" ? (
                    <>
                      <Pause className="w-3.5 h-3.5" /> Active
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" /> Activate
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                {f.nodes.map((n, idx) => (
                  <React.Fragment key={n.id}>
                    <span className="px-2 py-1 rounded bg-slate-50 border border-slate-200 text-[11px] font-medium text-slate-700">
                      {n.label}
                    </span>
                    {idx < f.nodes.length - 1 && (
                      <span className="text-slate-400 text-xs">→</span>
                    )}
                  </React.Fragment>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100">
                <div>
                  <span className="text-slate-500">Entered</span>
                  <div className="font-semibold text-slate-900">{f.enteredCount}</div>
                </div>
                <div>
                  <span className="text-slate-500">Completed</span>
                  <div className="font-semibold text-slate-900">
                    {f.completedCount}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Revenue</span>
                  <div className="font-semibold text-slate-900">
                    ₹{f.attributedRevenue.toLocaleString("en-IN")}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
