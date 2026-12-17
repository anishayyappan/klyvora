"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Send,
  Pause,
  Play,
  Trash2,
  Monitor,
  Smartphone,
  FileText,
  BookmarkPlus,
} from "lucide-react";

interface CampaignDetail {
  id: string;
  name: string;
  subject: string;
  previewText: string | null;
  senderName: string;
  senderEmail: string;
  status: string;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  openCount: number;
  clickCount: number;
  bounceCount: number;
  complaintCount: number;
  attributedRevenue: number;
  designJson: string;
  htmlContent: string;
  textContent: string;
  segment?: { id: string; name: string } | null;
  recipients: Array<{
    id: string;
    status: string;
    skipReason: string | null;
    sentAt: string | null;
    contact: { id: string; email: string; firstName: string | null };
  }>;
}

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewTab, setPreviewTab] = useState<"desktop" | "mobile" | "text">("desktop");
  const [testEmail, setTestEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  async function loadCampaign() {
    setLoading(true);
    const res = await fetch(`/api/campaigns/${params.id}`);
    const data = await res.json();
    if (res.ok) setCampaign(data.campaign);
    setLoading(false);
  }

  useEffect(() => {
    loadCampaign();
  }, [params.id]);

  async function handleLaunch() {
    setNotice(null);
    const res = await fetch(`/api/campaigns/${params.id}/launch`, { method: "POST" });
    const data = await res.json();
    setNotice(
      res.ok
        ? `Queued for ${data.queuedCount} eligible recipients.`
        : data.error || "Failed to launch"
    );
    loadCampaign();
  }

  async function handleStatus(status: "PAUSED" | "SENDING" | "CANCELLED") {
    const res = await fetch(`/api/campaigns/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) loadCampaign();
  }

  async function handleTestSend(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    const res = await fetch(`/api/campaigns/${params.id}/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toEmail: testEmail }),
    });
    const data = await res.json();
    setNotice(
      res.ok ? `Test email sent to ${testEmail}.` : data.error || "Test send failed"
    );
  }

  async function handleSaveAsTemplate() {
    if (!campaign) return;
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `${campaign.name} Template`,
        category: "campaign",
        subject: campaign.subject,
        previewText: campaign.previewText || "",
        design: JSON.parse(campaign.designJson || '{"blocks":[]}'),
      }),
    });
    setNotice(res.ok ? "Saved campaign as reusable template." : "Failed to save template.");
  }

  async function handleDelete() {
    const res = await fetch(`/api/campaigns/${params.id}`, { method: "DELETE" });
    if (res.ok) router.push("/campaigns");
  }

  if (loading) return <div className="p-8 text-sm text-slate-500">Loading campaign...</div>;
  if (!campaign) return <div className="p-8 text-sm text-red-600">Campaign not found.</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/campaigns"
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{campaign.name}</h1>
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                {campaign.status}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Subject: {campaign.subject} · Audience:{" "}
              {campaign.segment?.name || "All subscribed contacts"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveAsTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <BookmarkPlus className="w-3.5 h-3.5" /> Save as Template
          </button>
          {["DRAFT", "SCHEDULED"].includes(campaign.status) && (
            <button
              type="button"
              onClick={handleLaunch}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
            >
              <Send className="w-3.5 h-3.5" /> Launch Campaign
            </button>
          )}
          {campaign.status === "SENDING" && (
            <button
              type="button"
              onClick={() => handleStatus("PAUSED")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs font-medium"
            >
              <Pause className="w-3.5 h-3.5" /> Pause
            </button>
          )}
          {campaign.status === "PAUSED" && (
            <button
              type="button"
              onClick={() => handleStatus("SENDING")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium"
            >
              <Play className="w-3.5 h-3.5" /> Resume
            </button>
          )}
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

      {/* Performance Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
        <Stat label="Recipients" value={String(campaign.totalRecipients)} />
        <Stat label="Sent" value={String(campaign.sentCount)} />
        <Stat label="Delivered" value={String(campaign.deliveredCount)} />
        <Stat label="Opens" value={String(campaign.openCount)} />
        <Stat label="Clicks" value={String(campaign.clickCount)} />
        <Stat
          label="Revenue"
          value={`₹${campaign.attributedRevenue.toLocaleString("en-IN")}`}
        />
      </div>

      {/* Test Email + Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 space-y-4">
          <form
            onSubmit={handleTestSend}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold text-slate-900">Send Test Email</h2>
            <input
              type="email"
              required
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="you@yourdomain.com"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
            >
              Send Test
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">
              Recent Recipients
            </h2>
            {campaign.recipients.length === 0 ? (
              <p className="text-xs text-slate-500">Not dispatched yet.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {campaign.recipients.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100"
                  >
                    <span className="truncate text-slate-700">{r.contact.email}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 shrink-0">
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-8 bg-slate-100 border border-slate-200 rounded-xl p-4 flex flex-col items-center">
          <div className="flex items-center gap-1.5 mb-3 bg-white border border-slate-200 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setPreviewTab("desktop")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${
                previewTab === "desktop" ? "bg-[#00337C] text-white" : "text-slate-600"
              }`}
            >
              <Monitor className="w-3.5 h-3.5" /> Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab("mobile")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${
                previewTab === "mobile" ? "bg-[#00337C] text-white" : "text-slate-600"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Mobile
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab("text")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${
                previewTab === "text" ? "bg-[#00337C] text-white" : "text-slate-600"
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Plain Text
            </button>
          </div>

          {previewTab === "text" ? (
            <pre className="w-full bg-white border border-slate-200 rounded-lg p-4 text-xs whitespace-pre-wrap font-mono text-slate-700">
              {campaign.textContent || "(No plain text content)"}
            </pre>
          ) : (
            <iframe
              title="Email preview"
              srcDoc={campaign.htmlContent}
              className={`bg-white border border-slate-200 rounded-lg h-[480px] transition-all ${
                previewTab === "mobile" ? "w-[360px]" : "w-full"
              }`}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="text-[11px] font-medium text-slate-500 uppercase">{label}</div>
      <div className="text-lg font-bold text-slate-900 mt-1">{value}</div>
    </div>
  );
}
