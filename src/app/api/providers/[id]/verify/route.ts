import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildEmailProvider } from "@/services/email-providers";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("providers:manage");
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const testRecipient = body.testEmail ? String(body.testEmail).trim() : null;

    const config = await prisma.providerConfiguration.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!config) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    const provider = buildEmailProvider(
      config.providerType,
      config.encryptedCredentials
    );
    const status = await provider.getProviderStatus();

    await prisma.providerConfiguration.update({
      where: { id: config.id },
      data: {
        verificationStatus: status.verified ? "VERIFIED" : "FAILED",
        productionAccess: status.productionAccess,
        dailyQuota: status.dailyQuota ?? null,
        lastVerifiedAt: new Date(),
        lastError: status.error ?? null,
      },
    });

    let testSendResult = null;
    if (testRecipient && status.verified) {
      testSendResult = await provider.sendEmail({
        from: `${config.senderName} <${config.senderEmail}>`,
        to: testRecipient,
        replyTo: config.replyToEmail ?? undefined,
        subject: "klyvora — Test Email Delivery Verification",
        html: `<p>Your <strong>klyvora</strong> email provider (<code>${config.name}</code>) is configured and working.</p>`,
        text: `Your klyvora email provider (${config.name}) is configured and working.`,
      });

      await prisma.emailDeliveryLog.create({
        data: {
          workspaceId: ctx.workspaceId,
          recipientEmail: testRecipient,
          messageType: "TEST",
          providerType: config.providerType,
          providerMessageId: testSendResult.providerMessageId ?? null,
          status: testSendResult.success ? "ACCEPTED" : "FAILED",
          errorMessage: testSendResult.error ?? null,
        },
      });
    }

    return NextResponse.json({ status, testSendResult });
  } catch (err) {
    return handleApiError(err);
  }
}
