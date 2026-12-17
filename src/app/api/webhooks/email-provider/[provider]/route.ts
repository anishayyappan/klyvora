import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  processNormalizedFeedbackEvents,
} from "@/services/email-providers";
import { SesApiProvider } from "@/services/email-providers/ses-api";
import { SmtpProvider } from "@/services/email-providers/smtp";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider } = await params;
    const { searchParams } = new URL(req.url);
    const workspaceId = searchParams.get("workspaceId") || "";
    if (!workspaceId) {
      return NextResponse.json({ error: "workspaceId required" }, { status: 400 });
    }

    const rawBody = await req.json();

    // Handle AWS SNS envelope if present
    let eventBody = rawBody;
    if (rawBody.Type === "Notification" && typeof rawBody.Message === "string") {
      eventBody = JSON.parse(rawBody.Message);
    }

    const providerKey = provider.toUpperCase();
    let events;
    if (providerKey === "SES" || providerKey === "SES_API") {
      const ses = new SesApiProvider({
        region: "ap-south-1",
        accessKeyId: "noop",
        secretAccessKey: "noop",
      });
      events = ses.processFeedbackEvent(eventBody);
    } else {
      const smtp = new SmtpProvider({
        host: "localhost",
        port: 587,
        username: "",
        password: "",
      });
      events = smtp.processFeedbackEvent(eventBody);
    }

    const result = await processNormalizedFeedbackEvents({
      workspaceId,
      providerType: providerKey,
      events,
    });

    // Verify workspace exists (no-op if none)
    await prisma.workspace.findUnique({ where: { id: workspaceId }, select: { id: true } });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[Provider Webhook Error]", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
