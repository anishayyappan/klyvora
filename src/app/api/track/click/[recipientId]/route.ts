import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ recipientId: string }> }
) {
  const { recipientId } = await params;
  const target = req.nextUrl.searchParams.get("url") || "/";

  // Prevent open redirect / javascript: URI
  let safeUrl = "/";
  try {
    const parsed = new URL(target);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      safeUrl = parsed.toString();
    }
  } catch {
    safeUrl = "/";
  }

  try {
    const recipient = await prisma.campaignRecipient.findUnique({
      where: { id: recipientId },
      include: { campaign: { select: { id: true, workspaceId: true } } },
    });

    if (recipient) {
      const updates: Promise<unknown>[] = [
        prisma.contact.update({
          where: { id: recipient.contactId },
          data: { lastEmailClickAt: new Date() },
        }),
        prisma.customerEvent.create({
          data: {
            workspaceId: recipient.campaign.workspaceId,
            contactId: recipient.contactId,
            eventType: "email_clicked",
            source: "campaign",
            externalRefId: recipient.campaignId,
            idempotencyKey: `click:${recipient.id}:${Date.now()}`,
            propertiesJson: JSON.stringify({ url: safeUrl }),
          },
        }),
      ];

      if (!recipient.clickedAt) {
        updates.push(
          prisma.campaignRecipient.update({
            where: { id: recipient.id },
            data: { clickedAt: new Date() },
          }),
          prisma.campaign.update({
            where: { id: recipient.campaignId },
            data: { clickCount: { increment: 1 } },
          })
        );
      }

      await Promise.all(updates);
    }
  } catch {
    // Still redirect user to destination
  }

  return NextResponse.redirect(safeUrl, 302);
}
