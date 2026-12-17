"use client";

import React, { useEffect, useState } from "react";
import { FileText } from "lucide-react";

interface TemplateItem {
  id: string;
  name: string;
  category: string;
  subject: string | null;
  updatedAt: string;
}

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<TemplateItem[]>([]);

  useEffect(() => {
    fetch("/api/templates")
      .then((r) => r.json())
      .then((d) => setTemplates(d.templates || []));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Email Templates</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Reusable, responsive email layouts for campaigns and automations.
        </p>
      </div>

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
              className="bg-white border border-slate-200 rounded-xl p-5"
            >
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
          ))
        )}
      </div>
    </div>
  );
}
