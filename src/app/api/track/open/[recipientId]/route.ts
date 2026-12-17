import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const TRANSPARENT_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ recipientId: string }> }
) {
  const { recipientId } = await params;

  try {
    const recipient = await prisma.campaignRecipient.findUnique({
      where: { id: recipientId },
      include: { campaign: { select: { id: true, workspaceId: true } } },
    });

    if (recipient && !recipient.openedAt) {
      await prisma.$transaction([
        prisma.campaignRecipient.update({
          where: { id: recipient.id },
          data: { openedAt: new Date() },
        }),
        prisma.campaign.update({
          where: { id: recipient.campaignId },
          data: { openCount: { increment: 1 } },
        }),
        prisma.contact.update({
          where: { id: recipient.contactId },
          data: { lastEmailOpenAt: new Date() },
        }),
      ]);
    }
  } catch {
    // Never fail tracking pixel response
  }

  return new NextResponse(TRANSPARENT_GIF, {
    status: 200,
    headers: {
      "Content-Type": "image/gif",
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    },
  });
}
