"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Mail,
  Globe,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Users,
  Key,
  ShieldBan,
  CreditCard,
  History,
  Trash2,
} from "lucide-react";

type TabId =
  | "providers"
  | "domains"
  | "workspace"
  | "team"
  | "api"
  | "suppressions"
  | "billing"
  | "audit";

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading settings...</div>}>
      <SettingsContent />
    </Suspense>
  );
}

function SettingsContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as TabId) || "providers";
  const [tab, setTab] = useState<TabId>(initialTab);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Providers
  const [providers, setProviders] = useState<
    Array<{
      id: string;
      providerType: string;
      name: string;
      senderEmail: string;
      verificationStatus: string;
      lastError: string | null;
    }>
  >([]);
  const [providerType, setProviderType] = useState<"SES_API" | "SES_SMTP" | "GENERIC_SMTP">("SES_API");
  const [pName, setPName] = useState("Amazon SES Production");
  const [senderEmail, setSenderEmail] = useState("");
  const [senderName, setSenderName] = useState("");
  const [region, setRegion] = useState("ap-southeast-2");
  const [accessKeyId, setAccessKeyId] = useState("");
  const [secretAccessKey, setSecretAccessKey] = useState("");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [testRecipient, setTestRecipient] = useState("");

  // Domains
  const [domains, setDomains] = useState<
    Array<{
      id: string;
      domain: string;
      verificationStatus: string;
      spfStatus: string;
      dkimStatus: string;
      dmarcStatus: string;
    }>
  >([]);
  const [newDomain, setNewDomain] = useState("");

  // Workspace
  const [wsName, setWsName] = useState("");
  const [wsBusiness, setWsBusiness] = useState("");
  const [wsWebsite, setWsWebsite] = useState("");
  const [wsCurrency, setWsCurrency] = useState("INR");
  const [wsTimezone, setWsTimezone] = useState("Asia/Kolkata");
  const [wsFooter, setWsFooter] = useState("");
  const [newWsName, setNewWsName] = useState("");

  // Team
  const [members, setMembers] = useState<
    Array<{ id: string; role: string; user: { name: string; email: string } }>
  >([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("MARKETER");

  // API & Webhooks
  const [apiKeys, setApiKeys] = useState<
    Array<{ id: string; name: string; keyPrefix: string; revokedAt: string | null }>
  >([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [webhooks, setWebhooks] = useState<
    Array<{ id: string; name: string; targetUrl: string; events: string }>
  >([]);
  const [whName, setWhName] = useState("");
  const [whUrl, setWhUrl] = useState("");

  // Suppressions
  const [suppressions, setSuppressions] = useState<
    Array<{ id: string; emailNormalized: string; reason: string; createdAt: string }>
  >([]);
  const [suppressEmail, setSuppressEmail] = useState("");

  // Billing & Audit
  const [billing, setBilling] = useState<{
    subscription: {
      planCode: string;
      maxActiveContacts: number;
      monthlyEmailQuota: number;
      maxAutomations: number;
    } | null;
    usage: {
      activeContacts: number;
      activeAutomations: number;
      totalMembers: number;
      emailsThisMonth: number;
    };
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<
    Array<{
      id: string;
      action: string;
      entityType: string;
      createdAt: string;
      user?: { email: string } | null;
    }>
  >([]);

  useEffect(() => {
    const t = searchParams.get("tab") as TabId | null;
    if (t) setTab(t);
  }, [searchParams]);

  async function loadTab(currentTab: TabId) {
    if (currentTab === "providers") {
      const r = await fetch("/api/providers");
      const d = await r.json();
      if (r.ok) setProviders(d.providers || []);
    } else if (currentTab === "domains") {
      const r = await fetch("/api/domains");
      const d = await r.json();
      if (r.ok) setDomains(d.domains || []);
    } else if (currentTab === "workspace") {
      const r = await fetch("/api/workspaces/current");
      const d = await r.json();
      if (r.ok && d.workspace) {
        setWsName(d.workspace.name || "");
        setWsBusiness(d.workspace.businessName || "");
        setWsWebsite(d.workspace.websiteUrl || "");
        setWsCurrency(d.workspace.currency || "INR");
        setWsTimezone(d.workspace.timezone || "Asia/Kolkata");
        setWsFooter(d.workspace.footerAddress || "");
      }
    } else if (currentTab === "team") {
      const r = await fetch("/api/members");
      const d = await r.json();
      if (r.ok) setMembers(d.members || []);
    } else if (currentTab === "api") {
      const [kRes, wRes] = await Promise.all([
        fetch("/api/api-keys"),
        fetch("/api/webhooks"),
      ]);
      const kData = await kRes.json();
      const wData = await wRes.json();
      if (kRes.ok) setApiKeys(kData.apiKeys || []);
      if (wRes.ok) setWebhooks(wData.webhooks || []);
    } else if (currentTab === "suppressions") {
      const r = await fetch("/api/suppressions");
      const d = await r.json();
      if (r.ok) setSuppressions(d.suppressions || []);
    } else if (currentTab === "billing") {
      const r = await fetch("/api/billing");
      const d = await r.json();
      if (r.ok) setBilling(d);
    } else if (currentTab === "audit") {
      const r = await fetch("/api/audit-logs");
      const d = await r.json();
      if (r.ok) setAuditLogs(d.logs || []);
    }
  }

  useEffect(() => {
    loadTab(tab);
  }, [tab]);

  const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "providers", label: "Email Providers", icon: Mail },
    { id: "domains", label: "Sending Domains", icon: Globe },
    { id: "workspace", label: "Workspace & Brand", icon: Building2 },
    { id: "team", label: "Team & Roles", icon: Users },
    { id: "api", label: "API & Webhooks", icon: Key },
    { id: "suppressions", label: "Suppressions", icon: ShieldBan },
    { id: "billing", label: "Billing & Usage", icon: CreditCard },
    { id: "audit", label: "Audit Logs", icon: History },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage email delivery, sending domains, workspace branding, team access, API keys, and compliance.
        </p>
      </div>

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1.5 bg-white border border-slate-200 rounded-xl p-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setStatusMsg(null);
                setTab(t.id);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                active
                  ? "bg-[#00337C] text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#00337C] font-medium">
          {statusMsg}
        </div>
      )}

      {/* 1. PROVIDERS */}
      {tab === "providers" && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const credentials =
                providerType === "SES_API"
                  ? { region, accessKeyId, secretAccessKey }
                  : { host: smtpHost, port: Number(smtpPort), username: smtpUser, password: smtpPass };
              const res = await fetch("/api/providers", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ providerType, name: pName, senderEmail, senderName, credentials }),
              });
              if (res.ok) {
                setStatusMsg("Email provider saved with AES-256-GCM encrypted credentials.");
                setAccessKeyId("");
                setSecretAccessKey("");
                setSmtpPass("");
                loadTab("providers");
              }
            }}
            className="grid grid-cols-1 md:grid-cols-3 gap-3"
          >
            <select
              value={providerType}
              onChange={(e) => setProviderType(e.target.value as typeof providerType)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="SES_API">Amazon SES API</option>
              <option value="SES_SMTP">Amazon SES SMTP</option>
              <option value="GENERIC_SMTP">Generic SMTP</option>
            </select>
            <input
              type="text"
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="Provider Label"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Sender Name"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="email"
              required
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder="Sender Email"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            {providerType === "SES_API" ? (
              <>
                <input
                  type="text"
                  required
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="AWS Region"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={accessKeyId}
                  onChange={(e) => setAccessKeyId(e.target.value)}
                  placeholder="AWS Access Key ID"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="password"
                  required
                  value={secretAccessKey}
                  onChange={(e) => setSecretAccessKey(e.target.value)}
                  placeholder="AWS Secret Access Key"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </>
            ) : (
              <>
                <input
                  type="text"
                  required
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  placeholder="SMTP Hostname"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  required
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                  placeholder="Port"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  placeholder="SMTP Username"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="password"
                  required
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  placeholder="SMTP Password"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </>
            )}
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
            >
              Save Provider
            </button>
          </form>

          <div className="flex items-center gap-2 max-w-md pt-2 border-t border-slate-100">
            <input
              type="email"
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              placeholder="Optional test email recipient"
              className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <div className="space-y-2">
            {providers.map((p) => (
              <div
                key={p.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-900">{p.name}</span>
                  <span className="ml-2 text-slate-500">
                    {p.providerType} · {p.senderEmail}
                  </span>
                  {p.lastError && <div className="text-red-600 mt-0.5">{p.lastError}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                      p.verificationStatus === "VERIFIED"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {p.verificationStatus === "VERIFIED" ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <AlertTriangle className="w-3 h-3" />
                    )}
                    {p.verificationStatus}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await fetch(`/api/providers/${p.id}/verify`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ testEmail: testRecipient || undefined }),
                      });
                      const d = await res.json();
                      setStatusMsg(
                        d.status?.verified
                          ? testRecipient
                            ? `Verified and test email sent to ${testRecipient}.`
                            : "Provider verified successfully!"
                          : `Verification failed: ${d.status?.error || "Check credentials"}`
                      );
                      loadTab("providers");
                    }}
                    className="px-3 py-1 rounded bg-white border border-slate-300 font-medium hover:bg-slate-100"
                  >
                    Verify & Test
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. DOMAINS */}
      {tab === "domains" && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/domains", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ domain: newDomain }),
              });
              if (res.ok) {
                setNewDomain("");
                loadTab("domains");
              }
            }}
            className="flex gap-2 max-w-md"
          >
            <input
              type="text"
              required
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="mail.yourdomain.com"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
            >
              Add Domain
            </button>
          </form>

          <div className="space-y-2">
            {domains.map((d) => (
              <div
                key={d.id}
                className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs flex items-center justify-between"
              >
                <div>
                  <span className="font-semibold text-slate-900">{d.domain}</span>
                  <div className="text-slate-500 mt-0.5">
                    SPF: {d.spfStatus} · DKIM: {d.dkimStatus} · DMARC: {d.dmarcStatus}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-white border text-slate-700 font-medium">
                    {d.verificationStatus}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch("/api/domains", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ id: d.id }),
                      });
                      setStatusMsg(`DNS records checked for ${d.domain}.`);
                      loadTab("domains");
                    }}
                    className="px-3 py-1 rounded bg-white border border-slate-300 font-medium hover:bg-slate-100"
                  >
                    Check DNS
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. WORKSPACE & BRAND */}
      {tab === "workspace" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/workspaces/current", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  name: wsName,
                  businessName: wsBusiness || null,
                  websiteUrl: wsWebsite || null,
                  currency: wsCurrency,
                  timezone: wsTimezone,
                  footerAddress: wsFooter || null,
                }),
              });
              setStatusMsg(res.ok ? "Workspace settings saved." : "Failed to save.");
            }}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
          >
            <h2 className="text-sm font-semibold text-slate-900">
              Current Workspace Profile
            </h2>
            <input
              type="text"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="Workspace Name"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={wsBusiness}
              onChange={(e) => setWsBusiness(e.target.value)}
              placeholder="Legal Business Name"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              value={wsWebsite}
              onChange={(e) => setWsWebsite(e.target.value)}
              placeholder="https://yourstore.com"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={wsCurrency}
                onChange={(e) => setWsCurrency(e.target.value)}
                placeholder="Currency (INR)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={wsTimezone}
                onChange={(e) => setWsTimezone(e.target.value)}
                placeholder="Timezone"
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <input
              type="text"
              value={wsFooter}
              onChange={(e) => setWsFooter(e.target.value)}
              placeholder="Physical Footer Address (Anti-spam compliance)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
            >
              Save Workspace
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/workspaces", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: newWsName }),
              });
              if (res.ok) {
                window.location.reload();
              }
            }}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 self-start"
          >
            <h2 className="text-sm font-semibold text-slate-900">
              Create Additional Workspace
            </h2>
            <p className="text-xs text-slate-500">
              Add a new store or client workspace with isolated contacts, campaigns, and providers.
            </p>
            <input
              type="text"
              required
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="New Store Name"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
            >
              Create & Switch Workspace
            </button>
          </form>
        </div>
      )}

      {/* 4. TEAM */}
      {tab === "team" && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/members", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
              });
              const d = await res.json();
              setStatusMsg(res.ok ? "Member added." : d.error || "Failed to add member.");
              if (res.ok) {
                setInviteEmail("");
                loadTab("team");
              }
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Teammate email"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="ADMIN">Administrator</option>
              <option value="MARKETER">Marketer</option>
              <option value="ANALYST">Analyst</option>
              <option value="AGENCY_USER">Agency User</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
            >
              Add Member
            </button>
          </form>

          <div className="space-y-2">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-900">{m.user.name}</span>
                  <span className="ml-2 text-slate-500">{m.user.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-white border font-medium">
                    {m.role}
                  </span>
                  {m.role !== "OWNER" && (
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/members?id=${m.id}`, { method: "DELETE" });
                        loadTab("team");
                      }}
                      className="p-1 text-red-500 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. API & WEBHOOKS */}
      {tab === "api" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">API Keys</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetch("/api/api-keys", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ name: newKeyName }),
                });
                const d = await res.json();
                if (res.ok) {
                  setCreatedKey(d.plainTextKey);
                  setNewKeyName("");
                  loadTab("api");
                }
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                required
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                placeholder="Key name (e.g. Storefront Tracking)"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
              >
                Create Key
              </button>
            </form>
            {createdKey && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs">
                Copy this key now (shown once):{" "}
                <code className="font-mono font-bold">{createdKey}</code>
              </div>
            )}
            <div className="space-y-2">
              {apiKeys.map((k) => (
                <div
                  key={k.id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                >
                  <div>
                    <span className="font-semibold">{k.name}</span>{" "}
                    <code className="text-slate-500">{k.keyPrefix}...</code>
                  </div>
                  {k.revokedAt ? (
                    <span className="text-red-600">Revoked</span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/api-keys?id=${k.id}`, { method: "DELETE" });
                        loadTab("api");
                      }}
                      className="text-red-600 hover:underline"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Outbound Webhooks
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetch("/api/webhooks", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ name: whName, targetUrl: whUrl }),
                });
                if (res.ok) {
                  setWhName("");
                  setWhUrl("");
                  loadTab("api");
                }
              }}
              className="space-y-2"
            >
              <input
                type="text"
                required
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                placeholder="Webhook name"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="url"
                required
                value={whUrl}
                onChange={(e) => setWhUrl(e.target.value)}
                placeholder="https://yourapp.com/webhooks/klyvora"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
              >
                Add Webhook
              </button>
            </form>
            <div className="space-y-2">
              {webhooks.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                >
                  <div className="truncate">
                    <span className="font-semibold">{w.name}</span>{" "}
                    <span className="text-slate-500">{w.targetUrl}</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/webhooks?id=${w.id}`, { method: "DELETE" });
                      loadTab("api");
                    }}
                    className="p-1 text-red-500 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. SUPPRESSIONS */}
      {tab === "suppressions" && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/suppressions", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: suppressEmail }),
              });
              if (res.ok) {
                setSuppressEmail("");
                loadTab("suppressions");
              }
            }}
            className="flex gap-2 max-w-md"
          >
            <input
              type="email"
              required
              value={suppressEmail}
              onChange={(e) => setSuppressEmail(e.target.value)}
              placeholder="Suppress email address"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
            >
              Suppress
            </button>
          </form>
          <div className="space-y-2">
            {suppressions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
              >
                <div>
                  <span className="font-semibold">{s.emailNormalized}</span>
                  <span className="ml-2 text-slate-500">{s.reason}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/suppressions?id=${s.id}`, { method: "DELETE" });
                    loadTab("suppressions");
                  }}
                  className="text-red-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. BILLING */}
      {tab === "billing" && billing && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Current Plan: {billing.subscription?.planCode || "FREE_TRIAL"}
              </h2>
              <p className="text-xs text-slate-500">
                Monthly usage and workspace entitlements
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Active Contacts</div>
              <div className="text-lg font-bold mt-1">
                {billing.usage.activeContacts} /{" "}
                {billing.subscription?.maxActiveContacts || 1000}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Emails Sent (Month)</div>
              <div className="text-lg font-bold mt-1">
                {billing.usage.emailsThisMonth} /{" "}
                {billing.subscription?.monthlyEmailQuota || 5000}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Active Automations</div>
              <div className="text-lg font-bold mt-1">
                {billing.usage.activeAutomations} /{" "}
                {billing.subscription?.maxAutomations || 5}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Team Members</div>
              <div className="text-lg font-bold mt-1">{billing.usage.totalMembers}</div>
            </div>
          </div>
        </div>
      )}

      {/* 8. AUDIT LOGS */}
      {tab === "audit" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Entity</th>
                <th className="py-2.5 px-4">User</th>
                <th className="py-2.5 px-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-4 font-semibold text-slate-900">
                    {log.action}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{log.entityType}</td>
                  <td className="py-2.5 px-4 text-slate-600">
                    {log.user?.email || "System"}
                  </td>
                  <td className="py-2.5 px-4 text-slate-500">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
