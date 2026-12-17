"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Mail, ShoppingBag, ShieldAlert } from "lucide-react";

interface ContactDetail {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  source: string;
  subscriptionStatus: string;
  consentAt: string | null;
  consentSource: string | null;
  totalOrders: number;
  totalSpent: number;
  averageOrderValue: number;
  lifetimeValue: number;
  lastPurchaseAt: string | null;
  createdAt: string;
  tags: Array<{ tag: { id: string; name: string } }>;
  customerEvents: Array<{
    id: string;
    eventType: string;
    source: string;
    occurredAt: string;
  }>;
  ecommerceOrders: Array<{
    id: string;
    orderNumber: string;
    totalAmount: number;
    status: string;
    orderedAt: string;
  }>;
  campaignRecipients: Array<{
    id: string;
    status: string;
    campaign: { id: string; name: string; subject: string };
  }>;
}

export default function ContactDetailPage() {
  const params = useParams<{ id: string }>();
  const [contact, setContact] = useState<ContactDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/contacts/${params.id}`)
      .then((res) => res.json())
      .then((data) => setContact(data.contact || null))
      .finally(() => setLoading(false));
  }, [params.id]);

  async function handleUnsubscribe() {
    if (!contact) return;
    await fetch(`/api/contacts/${contact.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscriptionStatus: "UNSUBSCRIBED" }),
    });
    setContact({ ...contact, subscriptionStatus: "UNSUBSCRIBED" });
  }

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading profile...</div>;
  }
  if (!contact) {
    return <div className="p-8 text-sm text-red-600">Contact not found.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/audience"
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {contact.firstName || contact.lastName
                ? `${contact.firstName ?? ""} ${contact.lastName ?? ""}`.trim()
                : contact.email}
            </h1>
            <p className="text-xs text-slate-500">{contact.email}</p>
          </div>
        </div>
        {contact.subscriptionStatus === "SUBSCRIBED" && (
          <button
            type="button"
            onClick={handleUnsubscribe}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Unsubscribe Contact
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <StatBox label="Status" value={contact.subscriptionStatus} />
        <StatBox label="Total Orders" value={String(contact.totalOrders)} />
        <StatBox
          label="Total Spent"
          value={`₹${contact.totalSpent.toLocaleString("en-IN")}`}
        />
        <StatBox
          label="Avg Order Value"
          value={`₹${contact.averageOrderValue.toLocaleString("en-IN")}`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#00337C]" />
            Recent Orders & Activity
          </h2>
          {contact.ecommerceOrders.length === 0 ? (
            <p className="text-xs text-slate-500">No orders recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {contact.ecommerceOrders.map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                >
                  <span className="font-semibold">#{o.orderNumber}</span>
                  <span>₹{o.totalAmount.toLocaleString("en-IN")}</span>
                  <span className="px-2 py-0.5 rounded bg-white border text-slate-600">
                    {o.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
            <Mail className="w-4 h-4 text-[#00337C]" />
            Campaign History & Events
          </h2>
          {contact.customerEvents.length === 0 &&
          contact.campaignRecipients.length === 0 ? (
            <p className="text-xs text-slate-500">No activity recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {contact.customerEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100"
                >
                  <span className="font-medium text-slate-800">{ev.eventType}</span>
                  <span className="text-slate-400">
                    {new Date(ev.occurredAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-lg font-bold text-slate-900 mt-1">{value}</div>
    </div>
  );
}
