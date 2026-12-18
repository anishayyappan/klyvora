"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Plus,
  Upload,
  Download,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";

interface ContactItem {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  subscriptionStatus: string;
  totalOrders: number;
  totalSpent: number;
  createdAt: string;
  tags: Array<{ tag: { id: string; name: string } }>;
}

export default function AudiencePage() {
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [lists, setLists] = useState<Array<{ id: string; name: string }>>([]);
  const [bulkTag, setBulkTag] = useState("");
  const [bulkListId, setBulkListId] = useState("");

  // Add form state
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [consent, setConsent] = useState(true);

  // Import state
  const [csvText, setCsvText] = useState(
    "email,first_name,last_name,phone\npriya@example.com,Priya,Sharma,+919876543210"
  );
  const [importConsent, setImportConsent] = useState(false);
  const [importReport, setImportReport] = useState<Record<string, number> | null>(
    null
  );

  async function loadContacts() {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    const res = await fetch(`/api/contacts?${params.toString()}`);
    const data = await res.json();
    if (res.ok) {
      setContacts(data.contacts || []);
      setTotal(data.pagination?.total || 0);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadContacts();
    fetch("/api/lists")
      .then((r) => r.json())
      .then((d) => setLists(d.lists || []));
  }, [status]);

  async function runBulk(
    action: "ADD_TAG" | "ADD_TO_LIST" | "UNSUBSCRIBE" | "DELETE",
    value?: string
  ) {
    if (selectedIds.length === 0) return;
    await fetch("/api/contacts/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactIds: selectedIds, action, value }),
    });
    setSelectedIds([]);
    setBulkTag("");
    loadContacts();
  }

  async function handleCreateContact(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        firstName,
        lastName,
        subscriptionStatus: consent ? "SUBSCRIBED" : "PENDING",
        tags: tagsInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      }),
    });
    if (res.ok) {
      setShowAdd(false);
      setEmail("");
      setFirstName("");
      setLastName("");
      setTagsInput("");
      loadContacts();
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/contacts/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        csvText,
        consentGranted: importConsent,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setImportReport(data.report);
      loadContacts();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Audience</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {total.toLocaleString()} contacts in your workspace
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/contacts/export"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Contact
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadContacts()}
            placeholder="Search by email or name..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00337C]/20"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="">All statuses</option>
          <option value="SUBSCRIBED">Subscribed</option>
          <option value="PENDING">Pending Consent</option>
          <option value="UNSUBSCRIBED">Unsubscribed</option>
          <option value="SUPPRESSED">Suppressed</option>
        </select>
        <button
          type="button"
          onClick={loadContacts}
          className="px-4 py-2 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200"
        >
          Search
        </button>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[#00337C]">
            {selectedIds.length} selected
          </span>
          <input
            type="text"
            value={bulkTag}
            onChange={(e) => setBulkTag(e.target.value)}
            placeholder="Tag name"
            className="px-2.5 py-1 border border-slate-300 rounded bg-white"
          />
          <button
            type="button"
            onClick={() => runBulk("ADD_TAG", bulkTag)}
            className="px-2.5 py-1 rounded bg-[#00337C] text-white font-medium"
          >
            Add Tag
          </button>
          {lists.length > 0 && (
            <>
              <select
                value={bulkListId}
                onChange={(e) => setBulkListId(e.target.value)}
                className="px-2.5 py-1 border border-slate-300 rounded bg-white"
              >
                <option value="">Select list...</option>
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => bulkListId && runBulk("ADD_TO_LIST", bulkListId)}
                className="px-2.5 py-1 rounded bg-[#00337C] text-white font-medium"
              >
                Add to List
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => runBulk("UNSUBSCRIBE")}
            className="px-2.5 py-1 rounded border border-amber-300 bg-amber-50 text-amber-800 font-medium"
          >
            Unsubscribe
          </button>
          <button
            type="button"
            onClick={() => runBulk("DELETE")}
            className="px-2.5 py-1 rounded border border-red-200 bg-red-50 text-red-700 font-medium"
          >
            Delete
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading contacts...
          </div>
        ) : contacts.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">No contacts found</p>
            <p className="text-xs text-slate-500 mt-1">
              Add a contact, import a CSV, or connect your ecommerce store.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4 w-8">
                    <input
                      type="checkbox"
                      checked={
                        contacts.length > 0 && selectedIds.length === contacts.length
                      }
                      onChange={(e) =>
                        setSelectedIds(
                          e.target.checked ? contacts.map((c) => c.id) : []
                        )
                      }
                    />
                  </th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Tags</th>
                  <th className="py-3 px-4 text-right">Orders</th>
                  <th className="py-3 px-4 text-right">Total Spent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {contacts.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, c.id]
                              : prev.filter((id) => id !== c.id)
                          )
                        }
                      />
                    </td>
                    <td className="py-3 px-4">
                      <Link
                        href={`/audience/${c.id}`}
                        className="font-semibold text-[#00337C] hover:underline"
                      >
                        {c.firstName || c.lastName
                          ? `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim()
                          : c.email}
                      </Link>
                      <div className="text-xs text-slate-500">{c.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={c.subscriptionStatus} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {c.tags.map((t) => (
                          <span
                            key={t.tag.id}
                            className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium"
                          >
                            {t.tag.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700">
                      {c.totalOrders}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-slate-900">
                      ₹{c.totalSpent.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Contact Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Add New Contact
            </h2>
            <form onSubmit={handleCreateContact} className="space-y-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address *"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Tags (comma-separated, e.g. vip, skincare)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                Contact has granted explicit email marketing consent
              </label>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#00337C] text-white rounded-lg hover:bg-[#002357]"
                >
                  Save Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900 mb-2">
              Import Contacts via CSV
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Suppressed and invalid addresses are automatically skipped. Consent is never assumed unless explicitly checked.
            </p>
            <form onSubmit={handleImport} className="space-y-3">
              <textarea
                rows={6}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full p-3 text-xs font-mono border border-slate-300 rounded-lg"
              />
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={importConsent}
                  onChange={(e) => setImportConsent(e.target.checked)}
                />
                These contacts have opted in to marketing emails
              </label>

              {importReport && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                  Imported: {importReport.created} created, {importReport.updated} updated,{" "}
                  {importReport.skippedSuppressed} suppressed skipped,{" "}
                  {importReport.skippedInvalid} invalid skipped.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowImport(false);
                    setImportReport(null);
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#00337C] text-white rounded-lg hover:bg-[#002357]"
                >
                  Run Import
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "SUBSCRIBED") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3 h-3" /> Subscribed
      </span>
    );
  }
  if (status === "PENDING") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
        <Clock className="w-3 h-3" /> Pending
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200">
      <XCircle className="w-3 h-3" /> {status}
    </span>
  );
}
