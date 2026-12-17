"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Mail,
  MousePointerClick,
  IndianRupee,
  AlertTriangle,
  CheckCircle2,
  Circle,
  ShoppingBag,
  Workflow,
  ArrowUpRight,
  Send,
} from "lucide-react";

interface DashboardData {
  range: string;
  kpis: {
    totalContacts: number;
    marketableContacts: number;
    newSubscribers: number;
    unsubscribedContacts: number;
    totalCampaigns: number;
    emailsSent: number;
    prevEmailsSent: number;
    deliveredEmails: number;
    bounceRate: number;
    complaintRate: number;
    clickThroughRate: number;
    conversionRate: number;
    attributedRevenue: number;
    prevAttributedRevenue: number;
    campaignRevenue: number;
    automationRevenue: number;
  };
  recentCampaigns: Array<{
    id: string;
    name: string;
    status: string;
    sentCount: number;
    deliveredCount: number;
    openCount: number;
    clickCount: number;
    attributedRevenue: number;
  }>;
  activeAutomations: Array<{
    id: string;
    name: string;
    triggerType: string;
    enteredCount: number;
    completedCount: number;
    attributedRevenue: number;
  }>;
  recentEvents: Array<{
    id: string;
    eventType: string;
    source: string;
    occurredAt: string;
    contact?: { email: string; firstName?: string | null } | null;
  }>;
  sendingHealth: {
    providers: Array<{
      id: string;
      name: string;
      providerType: string;
      verificationStatus: string;
      productionAccess: boolean;
    }>;
    domains: Array<{
      id: string;
      domain: string;
      verificationStatus: string;
    }>;
  };
  integrations: Array<{
    id: string;
    storeName: string;
    platform: string;
    syncStatus: string;
  }>;
  onboarding: {
    hasStore: boolean;
    hasProvider: boolean;
    hasVerifiedDomain: boolean;
    hasContacts: boolean;
    hasCampaign: boolean;
    hasAutomation: boolean;
  };
}

const RANGES = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 90 days" },
];

export default function DashboardPage() {
  const [range, setRange] = useState("30d");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/dashboard?range=${range}`)
      .then((res) => res.json())
      .then((json) => {
        if (active && json.kpis) {
          setData(json);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  const onboardingSteps = data
    ? [
        {
          label: "Connect ecommerce store",
          done: data.onboarding.hasStore,
          href: "/integrations",
        },
        {
          label: "Configure email provider (SES / SMTP)",
          done: data.onboarding.hasProvider,
          href: "/settings?tab=providers",
        },
        {
          label: "Verify sending domain",
          done: data.onboarding.hasVerifiedDomain,
          href: "/settings?tab=domains",
        },
        {
          label: "Import or sync contacts",
          done: data.onboarding.hasContacts,
          href: "/audience",
        },
        {
          label: "Create first campaign",
          done: data.onboarding.hasCampaign,
          href: "/campaigns/new",
        },
        {
          label: "Activate an automation journey",
          done: data.onboarding.hasAutomation,
          href: "/automations",
        },
      ]
    : [];

  const completedOnboarding = onboardingSteps.filter((s) => s.done).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Performance Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time customer engagement, deliverability, and attributed revenue.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-1 self-start">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                range === r.id
                  ? "bg-[#00337C] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Onboarding Progress */}
      {data && completedOnboarding < onboardingSteps.length && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Workspace Setup Checklist ({completedOnboarding}/
                {onboardingSteps.length} completed)
              </h2>
              <p className="text-xs text-slate-500">
                Complete sending configuration and domain verification before launching live bulk campaigns.
              </p>
            </div>
            <div className="w-32 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#FFC400] transition-all"
                style={{
                  width: `${(completedOnboarding / onboardingSteps.length) * 100}%`,
                }}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {onboardingSteps.map((step) => (
              <Link
                key={step.label}
                href={step.href}
                className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs font-medium transition ${
                  step.done
                    ? "bg-emerald-50/60 border-emerald-200 text-emerald-900"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:border-[#00337C]"
                }`}
              >
                {step.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span className="truncate">{step.label}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Primary KPI Grid */}
      {loading || !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              title="Attributed Revenue"
              value={`₹${data.kpis.attributedRevenue.toLocaleString("en-IN")}`}
              subtitle={`Campaigns ₹${data.kpis.campaignRevenue.toLocaleString("en-IN")} · Automations ₹${data.kpis.automationRevenue.toLocaleString("en-IN")}`}
              icon={IndianRupee}
              accent="gold"
            />
            <KpiCard
              title="Marketable Contacts"
              value={data.kpis.marketableContacts.toLocaleString()}
              subtitle={`${data.kpis.totalContacts} total · +${data.kpis.newSubscribers} new · ${data.kpis.unsubscribedContacts} unsub`}
              icon={Users}
            />
            <KpiCard
              title="Emails Sent"
              value={data.kpis.emailsSent.toLocaleString()}
              subtitle={`${data.kpis.deliveredEmails} delivered · ${data.kpis.bounceRate}% bounce`}
              icon={Send}
            />
            <KpiCard
              title="Click & Conversion"
              value={`${data.kpis.clickThroughRate}% CTR`}
              subtitle={`${data.kpis.conversionRate}% conversion · ${data.kpis.complaintRate}% complaints`}
              icon={MousePointerClick}
            />
          </div>

          {/* Health & Integrations Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#00337C]" />
                  Sending Health & Providers
                </h2>
                <Link
                  href="/settings?tab=providers"
                  className="text-xs font-medium text-[#00337C] hover:underline"
                >
                  Configure
                </Link>
              </div>
              {data.sendingHealth.providers.length === 0 ? (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  No email provider configured. Add Amazon SES or SMTP to start sending.
                </div>
              ) : (
                <div className="space-y-2">
                  {data.sendingHealth.providers.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{p.name}</span>
                        <span className="ml-2 text-slate-500">{p.providerType}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium ${
                          p.verificationStatus === "VERIFIED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {p.verificationStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#00337C]" />
                  Ecommerce Integrations
                </h2>
                <Link
                  href="/integrations"
                  className="text-xs font-medium text-[#00337C] hover:underline"
                >
                  Manage stores
                </Link>
              </div>
              {data.integrations.length === 0 ? (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                  No store connected yet. Connect WooCommerce, Shopify, or REST API events.
                </div>
              ) : (
                <div className="space-y-2">
                  {data.integrations.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{s.storeName}</span>
                        <span className="ml-2 text-slate-500">{s.platform}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-[#00337C] font-medium">
                        {s.syncStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Campaigns, Automations & Live Events */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Recent Campaigns
                </h2>
                <Link
                  href="/campaigns"
                  className="text-xs font-medium text-[#00337C] hover:underline inline-flex items-center gap-0.5"
                >
                  View all <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
              {data.recentCampaigns.length === 0 ? (
                <p className="text-xs text-slate-500">No campaigns created yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.recentCampaigns.map((c) => (
                    <Link
                      key={c.id}
                      href={`/campaigns/${c.id}`}
                      className="block p-2.5 rounded-lg border border-slate-100 hover:border-slate-300 transition"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {c.name}
                        </span>
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                          {c.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {c.sentCount} sent · {c.clickCount} clicks · ₹
                        {c.attributedRevenue.toLocaleString("en-IN")}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <Workflow className="w-4 h-4 text-[#00337C]" />
                  Active Automations
                </h2>
                <Link
                  href="/automations"
                  className="text-xs font-medium text-[#00337C] hover:underline inline-flex items-center gap-0.5"
                >
                  Builder <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
              {data.activeAutomations.length === 0 ? (
                <p className="text-xs text-slate-500">No active automations.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.activeAutomations.map((a) => (
                    <Link
                      key={a.id}
                      href={`/automations/${a.id}`}
                      className="block p-2.5 rounded-lg border border-slate-100 hover:border-slate-300 transition"
                    >
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {a.name}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        {a.enteredCount} entered · {a.completedCount} completed · ₹
                        {a.attributedRevenue.toLocaleString("en-IN")}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-slate-900 mb-3">
                Recent Customer Events
              </h2>
              {data.recentEvents.length === 0 ? (
                <p className="text-xs text-slate-500">No ecommerce events recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.recentEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-slate-800">
                          {ev.eventType}
                        </span>
                        <div className="text-[11px] text-slate-500 truncate">
                          {ev.contact?.email || ev.source}
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {new Date(ev.occurredAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = "navy",
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "navy" | "gold";
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
          {title}
        </span>
        <div
          className={`p-2 rounded-lg ${
            accent === "gold"
              ? "bg-amber-50 text-amber-600"
              : "bg-blue-50 text-[#00337C]"
          }`}
        >
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="text-2xl font-bold text-slate-900 mt-2">{value}</div>
      <div className="text-xs text-slate-500 mt-1 truncate">{subtitle}</div>
    </div>
  );
}
