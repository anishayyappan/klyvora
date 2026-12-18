import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { syncStoreData } from "@/services/ecommerce-sync";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("integrations:manage");
    const { id } = await params;
    const report = await syncStoreData(id, ctx.workspaceId);
    return NextResponse.json({ ok: true, report });
  } catch (err) {
    return handleApiError(err);
  }
}
