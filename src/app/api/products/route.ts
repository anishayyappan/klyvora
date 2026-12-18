import { NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const ctx = await requireAuth("workspace:read");
    const products = await prisma.ecommerceProduct.findMany({
      where: { workspaceId: ctx.workspaceId },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ products });
  } catch (err) {
    return handleApiError(err);
  }
}
