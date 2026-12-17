import { NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const ctx = await requireAuth("contacts:read");
    const contacts = await prisma.contact.findMany({
      where: { workspaceId: ctx.workspaceId, deletedAt: null },
      orderBy: { createdAt: "desc" },
    });

    const header =
      "email,first_name,last_name,phone,subscription_status,total_orders,total_spent,created_at";
    const rows = contacts.map((c) =>
      [
        c.email,
        c.firstName ?? "",
        c.lastName ?? "",
        c.phone ?? "",
        c.subscriptionStatus,
        c.totalOrders,
        c.totalSpent,
        c.createdAt.toISOString(),
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );

    const csv = [header, ...rows].join("\n");
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="klyvora-contacts-${ctx.workspace.slug}.csv"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
