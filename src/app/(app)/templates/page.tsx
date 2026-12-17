"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Plus, Trash2, Copy } from "lucide-react";

interface TemplateItem {
  id: string;
  name: string;
  category: string;
  subject: string | null;
  designJson: string;
  updatedAt: string;
}

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("promotional");
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState(
    "Hi {{first_name}},\n\nDiscover what's new in our store today."
  );

  async function loadTemplates() {
    const res = await fetch("/api/templates");
    const data = await res.json();
    if (res.ok) setTemplates(data.templates || []);
  }

  useEffect(() => {
    loadTemplates();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        category,
        subject,
        design: {
          backgroundColor: "#F8FAFC",
          contentWidth: 600,
          blocks: [
            {
              id: "h1",
              type: "header",
              props: { title: "klyvora", backgroundColor: "#00337C", textColor: "#FFFFFF" },
            },
            {
              id: "t1",
              type: "text",
              props: { content: bodyText },
            },
            {
              id: "f1",
              type: "footer",
              props: { company: "Your Store" },
            },
          ],
        },
      }),
    });
    if (res.ok) {
      setShowNew(false);
      setName("");
      setSubject("");
      loadTemplates();
    }
  }

  async function handleDuplicate(t: TemplateItem) {
    await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `${t.name} (Copy)`,
        category: t.category,
        subject: t.subject || "",
        design: JSON.parse(t.designJson || '{"blocks":[]}'),
      }),
    });
    loadTemplates();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/templates/${id}`, { method: "DELETE" });
    loadTemplates();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Email Templates</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Reusable, responsive email layouts for campaigns and automations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
        >
          <Plus className="w-4 h-4" /> Create Template
        </button>
      </div>

      {showNew && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Template name"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="welcome">Welcome</option>
              <option value="promotional">Promotional</option>
              <option value="abandoned_cart">Abandoned Cart</option>
              <option value="post_purchase">Post-Purchase</option>
              <option value="winback">Winback</option>
              <option value="newsletter">Newsletter</option>
            </select>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Default subject line"
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <textarea
            rows={4}
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            className="w-full p-3 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="px-3 py-1.5 text-xs text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
            >
              Save Template
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {templates.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-xl p-10 text-center">
            <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">
              No saved templates yet
            </p>
          </div>
        ) : (
          templates.map((t) => (
            <div
              key={t.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <span className="text-[11px] uppercase font-semibold px-2 py-0.5 rounded bg-blue-50 text-[#00337C]">
                  {t.category}
                </span>
                <h3 className="text-sm font-semibold text-slate-900 mt-2">
                  {t.name}
                </h3>
                {t.subject && (
                  <p className="text-xs text-slate-500 mt-1 truncate">{t.subject}</p>
                )}
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <Link
                  href="/campaigns/new"
                  className="font-semibold text-[#00337C] hover:underline"
                >
                  Use in Campaign
                </Link>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleDuplicate(t)}
                    title="Duplicate"
                    className="p-1.5 text-slate-500 hover:bg-slate-100 rounded"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(t.id)}
                    title="Delete"
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
