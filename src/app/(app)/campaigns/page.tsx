"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Mail, Plus, Send } from "lucide-react";

interface CampaignItem {
  id: string;
  name: string;
  subject: string;
  status: string;
  campaignType: string;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  clickCount: number;
  attributedRevenue: number;
  createdAt: string;
  segment?: { name: string } | null;
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  async function loadCampaigns() {
    setLoading(true);
    const res = await fetch("/api/campaigns");
    const data = await res.json();
    if (res.ok) setCampaigns(data.campaigns || []);
    setLoading(false);
  }

  useEffect(() => {
    loadCampaigns();
  }, []);

  async function handleLaunch(id: string) {
    setMessage(null);
    const res = await fetch(`/api/campaigns/${id}/launch`, { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      setMessage(`Campaign queued for ${data.queuedCount} eligible recipients.`);
      loadCampaigns();
    } else {
      setMessage(data.error || "Failed to launch campaign.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Campaigns</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Create, design, schedule, and track email campaigns.
          </p>
        </div>
        <Link
          href="/campaigns/new"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
        >
          <Plus className="w-4 h-4" />
          New Campaign
        </Link>
      </div>

      {message && (
        <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#00337C] font-medium">
          {message}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading campaigns...
          </div>
        ) : campaigns.length === 0 ? (
          <div className="p-12 text-center">
            <Mail className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">No campaigns yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Build your first email campaign with the visual block editor.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Audience</th>
                  <th className="py-3 px-4 text-right">Sent</th>
                  <th className="py-3 px-4 text-right">Clicks</th>
                  <th className="py-3 px-4 text-right">Revenue</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <Link
                        href={`/campaigns/${c.id}`}
                        className="font-semibold text-[#00337C] hover:underline"
                      >
                        {c.name}
                      </Link>
                      <div className="text-xs text-slate-500 truncate max-w-xs">
                        {c.subject}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {c.segment?.name || "All subscribed contacts"}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700">
                      {c.sentCount} / {c.totalRecipients}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700">
                      {c.clickCount}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-slate-900">
                      ₹{c.attributedRevenue.toLocaleString("en-IN")}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {["DRAFT", "SCHEDULED"].includes(c.status) && (
                        <button
                          type="button"
                          onClick={() => handleLaunch(c.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00337C] text-white text-xs font-medium hover:bg-[#002357]"
                        >
                          <Send className="w-3 h-3" />
                          Launch
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
