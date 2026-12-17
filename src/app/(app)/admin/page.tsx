import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function PlatformAdminPage() {
  const session = await getSessionUser();
  if (!session || !session.user.isPlatformAdmin) {
    redirect("/dashboard");
  }

  const [workspaces, usersCount, jobsCount, deadJobs] = await Promise.all([
    prisma.workspace.findMany({
      include: {
        subscription: true,
        _count: { select: { contacts: true, campaigns: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.user.count(),
    prisma.queuedJob.count({ where: { status: "PENDING" } }),
    prisma.queuedJob.count({ where: { status: "DEAD_LETTER" } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Platform Administration
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Global workspace health, quotas, and background job queue status.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Workspaces</div>
          <div className="text-2xl font-bold mt-1">{workspaces.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Users</div>
          <div className="text-2xl font-bold mt-1">{usersCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Pending Jobs</div>
          <div className="text-2xl font-bold mt-1">{jobsCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Dead-Letter Jobs</div>
          <div className="text-2xl font-bold text-red-600 mt-1">{deadJobs}</div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
              <th className="py-3 px-4">Workspace</th>
              <th className="py-3 px-4">Plan</th>
              <th className="py-3 px-4 text-right">Contacts</th>
              <th className="py-3 px-4 text-right">Campaigns</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {workspaces.map((w) => (
              <tr key={w.id}>
                <td className="py-3 px-4 font-semibold text-slate-900">
                  {w.name}
                </td>
                <td className="py-3 px-4 text-xs text-slate-600">
                  {w.subscription?.planCode || "FREE_TRIAL"}
                </td>
                <td className="py-3 px-4 text-right">{w._count.contacts}</td>
                <td className="py-3 px-4 text-right">{w._count.campaigns}</td>
                <td className="py-3 px-4 text-xs">
                  {w.isSuspended ? "SUSPENDED" : "ACTIVE"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
