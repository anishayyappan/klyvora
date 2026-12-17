"use client";

import React, { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";

export default function AnalyticsPage() {
  const [data, setData] = useState<{
    kpis: Record<string, number>;
  } | null>(null);

  useEffect(() => {
    fetch("/api/dashboard?range=30d")
      .then((r) => r.json())
      .then((d) => setData(d));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Analytics & Revenue Attribution
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Deduplicated last-touch revenue attribution across campaigns and automations.
        </p>
      </div>

      {!data ? (
        <div className="p-8 text-sm text-slate-500">Loading analytics...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Metric label="Total Attributed Revenue" value={`₹${data.kpis.attributedRevenue?.toLocaleString("en-IN") || 0}`} />
          <Metric label="Campaign Revenue" value={`₹${data.kpis.campaignRevenue?.toLocaleString("en-IN") || 0}`} />
          <Metric label="Automation Revenue" value={`₹${data.kpis.automationRevenue?.toLocaleString("en-IN") || 0}`} />
          <Metric label="Emails Sent (30d)" value={String(data.kpis.emailsSent || 0)} />
          <Metric label="Delivered (30d)" value={String(data.kpis.deliveredEmails || 0)} />
          <Metric label="Bounce Rate" value={`${data.kpis.bounceRate || 0}%`} />
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{label}</span>
        <BarChart3 className="w-4 h-4 text-[#00337C]" />
      </div>
      <div className="text-2xl font-bold text-slate-900 mt-2">{value}</div>
    </div>
  );
}
