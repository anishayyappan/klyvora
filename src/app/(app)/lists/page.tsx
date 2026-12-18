"use client";

import React, { useEffect, useState } from "react";
import { ListChecks, Plus, Trash2, Users } from "lucide-react";

interface ListItem {
  id: string;
  name: string;
  description: string | null;
  updatedAt: string;
  _count?: { members: number };
}

export default function ListsPage() {
  const [lists, setLists] = useState<ListItem[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [showNew, setShowNew] = useState(false);

  async function loadLists() {
    const res = await fetch("/api/lists");
    const data = await res.json();
    if (res.ok) setLists(data.lists || []);
  }

  useEffect(() => {
    loadLists();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/lists", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    });
    if (res.ok) {
      setShowNew(false);
      setName("");
      setDescription("");
      loadLists();
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/lists/${id}`, { method: "DELETE" });
    loadLists();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Lists</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Static subscriber lists populated by signup forms, CSV imports, and bulk actions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357]"
        >
          <Plus className="w-4 h-4" /> Create List
        </button>
      </div>

      {showNew && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="List name (e.g. Newsletter Subscribers)"
            className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#00337C] text-white text-xs font-semibold"
          >
            Save List
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {lists.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-xl p-10 text-center">
            <ListChecks className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">No lists yet</p>
          </div>
        ) : (
          lists.map((l) => (
            <div
              key={l.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{l.name}</h3>
                {l.description && (
                  <p className="text-xs text-slate-500 mt-1">{l.description}</p>
                )}
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-[#00337C]">
                  <Users className="w-3.5 h-3.5" />
                  {l._count?.members ?? 0} members
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(l.id)}
                  className="p-1 text-red-500 hover:bg-red-50 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
