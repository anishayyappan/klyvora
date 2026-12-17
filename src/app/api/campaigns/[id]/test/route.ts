import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveWorkspaceProvider } from "@/services/email-providers";
import { interpolateVariables } from "@/services/email-builder";

const TestSendSchema = z.object({
  toEmail: z.string().email(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("campaigns:send");
    const { id } = await params;
    const body = await req.json();
    const parsed = TestSendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid recipient email required" }, { status: 400 });
    }

    const campaign = await prisma.campaign.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const activeProvider = await getActiveWorkspaceProvider(ctx.workspaceId);
    if (!activeProvider) {
      return NextResponse.json(
        { error: "Configure an active email provider in Settings first." },
        { status: 400 }
      );
    }

    const vars = {
      first_name: ctx.user.name.split(" ")[0] || "there",
      last_name: "",
      email: parsed.data.toEmail,
      unsubscribe_url: `${process.env.APP_URL || "http://localhost:3000"}/api/contacts/unsubscribe?w=${ctx.workspaceId}&c=test`,
    };

    const res = await activeProvider.provider.sendEmail({
      from: `${campaign.senderName} <${campaign.senderEmail}>`,
      to: parsed.data.toEmail,
      replyTo: campaign.replyToEmail ?? undefined,
      subject: `[TEST] ${interpolateVariables(campaign.subject, vars)}`,
      html: interpolateVariables(campaign.htmlContent, vars),
      text: interpolateVariables(campaign.textContent, vars),
    });

    await prisma.emailDeliveryLog.create({
      data: {
        workspaceId: ctx.workspaceId,
        campaignId: campaign.id,
        recipientEmail: parsed.data.toEmail,
        messageType: "TEST",
        providerType: activeProvider.config.providerType,
        providerMessageId: res.providerMessageId ?? null,
        status: res.success ? "ACCEPTED" : "FAILED",
        errorMessage: res.error ?? null,
      },
    });

    if (!res.success) {
      return NextResponse.json({ error: res.error || "Test send failed" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, providerMessageId: res.providerMessageId });
  } catch (err) {
    return handleApiError(err);
  }
}
