"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  Copy,
  Monitor,
  Smartphone,
  Plus,
} from "lucide-react";

interface Block {
  id: string;
  type:
    | "header"
    | "text"
    | "image"
    | "button"
    | "product_card"
    | "divider"
    | "spacer"
    | "footer";
  props: Record<string, string>;
}

const DEFAULT_BLOCKS: Block[] = [
  {
    id: "b1",
    type: "header",
    props: { title: "klyvora", backgroundColor: "#00337C", textColor: "#FFFFFF" },
  },
  {
    id: "b2",
    type: "text",
    props: {
      content: "Hi {{first_name}},\n\nDiscover our latest collection curated for you.",
      align: "left",
      color: "#0F172A",
    },
  },
  {
    id: "b3",
    type: "button",
    props: {
      label: "Shop New Arrivals",
      url: "https://example.com/shop",
      backgroundColor: "#FFC400",
      textColor: "#00337C",
    },
  },
  {
    id: "b4",
    type: "footer",
    props: { company: "Your Store", address: "Bengaluru, India" },
  },
];

export default function NewCampaignPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [previewText, setPreviewText] = useState("");
  const [senderName, setSenderName] = useState("klyvora Store");
  const [senderEmail, setSenderEmail] = useState("hello@example.com");
  const [segmentId, setSegmentId] = useState<string>("");
  const [segments, setSegments] = useState<Array<{ id: string; name: string; estimatedCount: number }>>([]);
  const [blocks, setBlocks] = useState<Block[]>(DEFAULT_BLOCKS);
  const [selectedId, setSelectedId] = useState<string>("b2");
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/segments")
      .then((r) => r.json())
      .then((d) => setSegments(d.segments || []));
  }, []);

  const selectedBlock = blocks.find((b) => b.id === selectedId) || null;

  function addBlock(type: Block["type"]) {
    const id = "b-" + Math.random().toString(36).slice(2, 7);
    const defaults: Record<Block["type"], Record<string, string>> = {
      header: { title: "Store Announcement", backgroundColor: "#00337C", textColor: "#FFFFFF" },
      text: { content: "Write your message here...", align: "left", color: "#0F172A" },
      image: { src: "https://placehold.co/600x240/00337C/FFFFFF?text=klyvora", alt: "Banner" },
      button: { label: "Claim Offer", url: "https://example.com", backgroundColor: "#00337C", textColor: "#FFFFFF" },
      product_card: { title: "Bestseller Serum", price: "₹1,299", url: "https://example.com/product", imageUrl: "" },
      divider: {},
      spacer: { height: "24" },
      footer: { company: senderName, address: "" },
    };
    setBlocks([...blocks, { id, type, props: defaults[type] }]);
    setSelectedId(id);
  }

  function moveBlock(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[idx], next[target]] = [next[target], next[idx]];
    setBlocks(next);
  }

  function duplicateBlock(idx: number) {
    const orig = blocks[idx];
    const copy: Block = {
      id: "b-" + Math.random().toString(36).slice(2, 7),
      type: orig.type,
      props: { ...orig.props },
    };
    const next = [...blocks];
    next.splice(idx + 1, 0, copy);
    setBlocks(next);
  }

  function updateProp(key: string, value: string) {
    setBlocks((prev) =>
      prev.map((b) =>
        b.id === selectedId ? { ...b, props: { ...b.props, [key]: value } } : b
      )
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          subject,
          previewText,
          senderName,
          senderEmail,
          segmentId: segmentId || null,
          design: { backgroundColor: "#F8FAFC", contentWidth: 600, blocks },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save campaign");
      } else {
        router.push("/campaigns");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Campaign & Email Builder
          </h1>
          <p className="text-sm text-slate-500">
            Configure recipients, subject line, and build your responsive email layout.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-[#00337C] text-white text-xs font-semibold hover:bg-[#002357] disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Campaign"}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Campaign Metadata */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Campaign Name *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Weekend VIP Flash Sale"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Email Subject *
          </label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Unlock 20% off today, {{first_name}}"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Target Audience
          </label>
          <select
            value={segmentId}
            onChange={(e) => setSegmentId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Subscribed Contacts</option>
            {segments.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.estimatedCount})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Sender Name *
          </label>
          <input
            type="text"
            required
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Sender Email *
          </label>
          <input
            type="email"
            required
            value={senderEmail}
            onChange={(e) => setSenderEmail(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Preview Text
          </label>
          <input
            type="text"
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            placeholder="Limited time offer..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      {/* Visual Email Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Block Palette */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Add Blocks
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["header", "Header"],
                ["text", "Text"],
                ["image", "Image"],
                ["button", "Button"],
                ["product_card", "Product"],
                ["divider", "Divider"],
                ["spacer", "Spacer"],
                ["footer", "Footer"],
              ] as const
            ).map(([type, label]) => (
              <button
                key={type}
                type="button"
                onClick={() => addBlock(type)}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:border-[#00337C] hover:bg-blue-50/40"
              >
                <Plus className="w-3.5 h-3.5 text-[#00337C]" />
                {label}
              </button>
            ))}
          </div>

          {selectedBlock && (
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-900 uppercase">
                Edit {selectedBlock.type}
              </h3>
              {Object.entries(selectedBlock.props).map(([k, v]) => (
                <div key={k}>
                  <label className="block text-[11px] font-medium text-slate-500 mb-0.5 capitalize">
                    {k}
                  </label>
                  {k === "content" ? (
                    <textarea
                      rows={4}
                      value={v}
                      onChange={(e) => updateProp(k, e.target.value)}
                      className="w-full p-2 text-xs border border-slate-300 rounded-lg"
                    />
                  ) : (
                    <input
                      type="text"
                      value={v}
                      onChange={(e) => updateProp(k, e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Center/Right: Canvas */}
        <div className="lg:col-span-9 bg-slate-100 border border-slate-200 rounded-xl p-4 flex flex-col items-center">
          <div className="flex items-center gap-2 mb-4 bg-white border border-slate-200 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setPreviewMode("desktop")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${
                previewMode === "desktop" ? "bg-[#00337C] text-white" : "text-slate-600"
              }`}
            >
              <Monitor className="w-3.5 h-3.5" /> Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("mobile")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${
                previewMode === "mobile" ? "bg-[#00337C] text-white" : "text-slate-600"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Mobile
            </button>
          </div>

          <div
            className={`bg-white border border-slate-200 rounded-lg shadow-xs overflow-hidden transition-all ${
              previewMode === "mobile" ? "w-[360px]" : "w-full max-w-[600px]"
            }`}
          >
            {blocks.map((block, idx) => (
              <div
                key={block.id}
                onClick={() => setSelectedId(block.id)}
                className={`relative group cursor-pointer border-2 transition ${
                  selectedId === block.id
                    ? "border-[#00337C]"
                    : "border-transparent hover:border-slate-300"
                }`}
              >
                <div className="hidden group-hover:flex items-center gap-1 absolute right-2 top-2 z-10 bg-white border border-slate-200 rounded shadow-xs p-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      moveBlock(idx, -1);
                    }}
                    className="p-1 hover:bg-slate-100 rounded"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      moveBlock(idx, 1);
                    }}
                    className="p-1 hover:bg-slate-100 rounded"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      duplicateBlock(idx);
                    }}
                    className="p-1 hover:bg-slate-100 rounded"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setBlocks(blocks.filter((b) => b.id !== block.id));
                    }}
                    className="p-1 hover:bg-red-50 text-red-600 rounded"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                {block.type === "header" && (
                  <div
                    style={{
                      background: block.props.backgroundColor || "#00337C",
                      color: block.props.textColor || "#FFFFFF",
                    }}
                    className="p-6 text-center text-xl font-bold"
                  >
                    {block.props.title}
                  </div>
                )}
                {block.type === "text" && (
                  <div
                    style={{
                      textAlign: (block.props.align as "left" | "center" | "right") || "left",
                      color: block.props.color || "#0F172A",
                    }}
                    className="px-6 py-4 text-sm whitespace-pre-wrap leading-relaxed"
                  >
                    {block.props.content}
                  </div>
                )}
                {block.type === "image" && (
                  <div className="px-6 py-3">
                    <img
                      src={block.props.src}
                      alt={block.props.alt}
                      className="max-w-full mx-auto rounded"
                    />
                  </div>
                )}
                {block.type === "button" && (
                  <div className="px-6 py-4 text-center">
                    <span
                      style={{
                        background: block.props.backgroundColor || "#00337C",
                        color: block.props.textColor || "#FFFFFF",
                      }}
                      className="inline-block px-6 py-2.5 rounded-md text-sm font-semibold"
                    >
                      {block.props.label}
                    </span>
                  </div>
                )}
                {block.type === "product_card" && (
                  <div className="px-6 py-3">
                    <div className="border border-slate-200 rounded-lg p-4 flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-sm text-slate-900">
                          {block.props.title}
                        </div>
                        <div className="text-sm font-bold text-[#00337C] mt-1">
                          {block.props.price}
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-[#00337C] underline">
                        View Product
                      </span>
                    </div>
                  </div>
                )}
                {block.type === "divider" && (
                  <div className="px-6 py-2">
                    <hr className="border-slate-200" />
                  </div>
                )}
                {block.type === "spacer" && (
                  <div style={{ height: `${block.props.height || 24}px` }} />
                )}
                {block.type === "footer" && (
                  <div className="bg-slate-100 p-5 text-center text-xs text-slate-500">
                    <div>
                      {block.props.company}
                      {block.props.address ? ` · ${block.props.address}` : ""}
                    </div>
                    <div className="mt-1 underline text-[#00337C]">Unsubscribe</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}
