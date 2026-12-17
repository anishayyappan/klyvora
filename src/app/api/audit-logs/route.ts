import { NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const ctx = await requireAuth("workspace:read");
    const logs = await prisma.auditLog.findMany({
      where: { workspaceId: ctx.workspaceId },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}
