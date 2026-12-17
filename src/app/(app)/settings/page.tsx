"use client";

import React, { useEffect, useState } from "react";
import { Mail, Globe, CheckCircle2, AlertTriangle } from "lucide-react";

interface ProviderItem {
  id: string;
  providerType: string;
  name: string;
  senderEmail: string;
  senderName: string;
  verificationStatus: string;
  productionAccess: boolean;
  lastError: string | null;
}

interface DomainItem {
  id: string;
  domain: string;
  verificationStatus: string;
  spfStatus: string;
  dkimStatus: string;
  dmarcStatus: string;
  dnsRecordsJson: string;
}

export default function SettingsPage() {
  const [providers, setProviders] = useState<ProviderItem[]>([]);
  const [domains, setDomains] = useState<DomainItem[]>([]);

  // Provider form
  const [providerType, setProviderType] = useState<"SES_API" | "SES_SMTP" | "GENERIC_SMTP">("SES_API");
  const [name, setName] = useState("Amazon SES Production");
  const [senderEmail, setSenderEmail] = useState("");
  const [senderName, setSenderName] = useState("");
  const [region, setRegion] = useState("ap-south-1");
  const [accessKeyId, setAccessKeyId] = useState("");
  const [secretAccessKey, setSecretAccessKey] = useState("");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");

  // Domain form
  const [newDomain, setNewDomain] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function loadAll() {
    const [pRes, dRes] = await Promise.all([
      fetch("/api/providers"),
      fetch("/api/domains"),
    ]);
    const pData = await pRes.json();
    const dData = await dRes.json();
    if (pRes.ok) setProviders(pData.providers || []);
    if (dRes.ok) setDomains(dData.domains || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleAddProvider(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    const credentials =
      providerType === "SES_API"
        ? { region, accessKeyId, secretAccessKey }
        : {
            host: smtpHost,
            port: Number(smtpPort),
            username: smtpUser,
            password: smtpPass,
          };

    const res = await fetch("/api/providers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerType,
        name,
        senderEmail,
        senderName,
        credentials,
      }),
    });
    if (res.ok) {
      setStatusMsg("Email provider saved with AES-256-GCM encrypted credentials.");
      setAccessKeyId("");
      setSecretAccessKey("");
      setSmtpPass("");
      loadAll();
    }
  }

  async function handleVerifyProvider(id: string) {
    const res = await fetch(`/api/providers/${id}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (res.ok) {
      setStatusMsg(
        data.status?.verified
          ? "Provider verified successfully!"
          : `Verification failed: ${data.status?.error || "Check credentials"}`
      );
      loadAll();
    }
  }

  async function handleAddDomain(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/domains", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain: newDomain }),
    });
    if (res.ok) {
      setNewDomain("");
      loadAll();
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Workspace & Email Provider Settings
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Configure Amazon SES (API or SMTP), generic SMTP providers, and sending domain DNS verification.
        </p>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#00337C] font-medium">
          {statusMsg}
        </div>
      )}

      {/* Email Provider Config */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Mail className="w-4 h-4 text-[#00337C]" />
          Email Delivery Providers
        </h2>

        <form onSubmit={handleAddProvider} className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
            value={name}
            onChange={(e) => setName(e.target.value)}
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
            placeholder="Sender Email (e.g. hello@yourdomain.com)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />

          {providerType === "SES_API" ? (
            <>
              <input
                type="text"
                required
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                placeholder="AWS Region (e.g. ap-south-1)"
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
                placeholder="Port (587)"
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
            className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
          >
            Save Provider
          </button>
        </form>

        <div className="space-y-2 pt-2">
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
                {p.lastError && (
                  <div className="text-red-600 mt-0.5">{p.lastError}</div>
                )}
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
                  onClick={() => handleVerifyProvider(p.id)}
                  className="px-3 py-1 rounded bg-white border border-slate-300 font-medium hover:bg-slate-100"
                >
                  Verify Connection
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sending Domains */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#00337C]" />
          Sending Domains (SPF, DKIM, DMARC)
        </h2>
        <form onSubmit={handleAddDomain} className="flex gap-2 max-w-md">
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
              <span className="px-2 py-0.5 rounded bg-white border text-slate-700 font-medium">
                {d.verificationStatus}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
