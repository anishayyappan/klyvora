import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { queueCampaignSend } from "@/services/campaigns";
import { recordAuditLog } from "@/lib/audit";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("campaigns:send");
    const { id } = await params;

    const result = await queueCampaignSend({
      workspaceId: ctx.workspaceId,
      campaignId: id,
    });

    await recordAuditLog({
      workspaceId: ctx.workspaceId,
      userId: ctx.user.id,
      action: "campaign.launched",
      entityType: "Campaign",
      entityId: id,
      details: result,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
