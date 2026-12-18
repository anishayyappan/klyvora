"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Filter,
  Mail,
  Workflow,
  FileText,
  ShoppingBag,
  BarChart3,
  Settings,
  ShieldCheck,
  ListChecks,
  Sparkles,
  ChevronDown,
  LogOut,
  Search,
  Bell,
  Menu,
  X,
  Plus,
} from "lucide-react";
import { KlyvoraLogo } from "./KlyvoraLogo";

interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  role: string;
  currency: string;
  onboardingStep: number;
}

interface AuthMeResponse {
  user: {
    id: string;
    name: string;
    email: string;
    isPlatformAdmin: boolean;
  };
  activeWorkspace: WorkspaceSummary;
  role: string;
  workspaces: WorkspaceSummary[];
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/audience", label: "Audience", icon: Users },
  { href: "/lists", label: "Lists", icon: ListChecks },
  { href: "/segments", label: "Segments", icon: Filter },
  { href: "/forms", label: "Signup Forms", icon: Sparkles },
  { href: "/campaigns", label: "Campaigns", icon: Mail },
  { href: "/automations", label: "Automations", icon: Workflow },
  { href: "/templates", label: "Templates", icon: FileText },
  { href: "/integrations", label: "Ecommerce", icon: ShoppingBag },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<AuthMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (active && data && data.user) {
          setMe(data);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSwitchWorkspace(workspaceId: string) {
    setWsDropdownOpen(false);
    const res = await fetch("/api/workspaces/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId }),
    });
    if (res.ok) {
      window.location.reload();
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3">
          <KlyvoraLogo size="lg" />
          <p className="text-sm text-slate-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!me) {
    return null;
  }

  const navList = me.user.isPlatformAdmin
    ? [...NAV_ITEMS, { href: "/admin", label: "Platform Admin", icon: ShieldCheck }]
    : NAV_ITEMS;

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#0F172A]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
          <Link href="/dashboard">
            <KlyvoraLogo size="md" />
          </Link>
          <button
            type="button"
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workspace Switcher */}
        <div className="px-3 py-3 border-b border-slate-100 relative">
          <button
            type="button"
            onClick={() => setWsDropdownOpen((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 transition text-left"
          >
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                Workspace
              </div>
              <div className="text-sm font-semibold text-slate-900 truncate">
                {me.activeWorkspace.name}
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          </button>

          {wsDropdownOpen && (
            <div className="absolute left-3 right-3 top-full mt-1 z-50 bg-white border border-slate-200 rounded-lg shadow-lg py-1">
              {me.workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => handleSwitchWorkspace(ws.id)}
                  className={`w-full px-3 py-2 text-left text-sm flex items-center justify-between hover:bg-slate-50 ${
                    ws.id === me.activeWorkspace.id
                      ? "font-semibold text-[#00337C] bg-blue-50/50"
                      : "text-slate-700"
                  }`}
                >
                  <span className="truncate">{ws.name}</span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    {ws.role}
                  </span>
                </button>
              ))}
              <div className="border-t border-slate-100 mt-1 pt-1 px-2">
                <Link
                  href="/settings?tab=workspace"
                  onClick={() => setWsDropdownOpen(false)}
                  className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-[#00337C] hover:bg-slate-50 rounded"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create workspace
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navList.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  active
                    ? "bg-[#00337C] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${
                    active ? "text-[#FFC400]" : "text-slate-400"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/70">
          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {me.user.name}
              </div>
              <div className="text-xs text-slate-500 truncate">{me.user.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              className="lg:hidden p-2 rounded-md text-slate-600 hover:bg-slate-100"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchQuery.trim()) {
                    router.push(
                      `/audience?q=${encodeURIComponent(searchQuery.trim())}`
                    );
                  }
                }}
                placeholder="Search contacts, campaigns, segments..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00337C]/20 focus:border-[#00337C]"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FFC400]" />
              {me.role}
            </span>
            <Link
              href="/campaigns/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium bg-[#00337C] text-white hover:bg-[#002357] transition"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New Campaign</span>
            </Link>
            <Link
              href="/settings?tab=audit"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 relative"
              title="Activity & Notifications"
            >
              <Bell className="w-4 h-4" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
