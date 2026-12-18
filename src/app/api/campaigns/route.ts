import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { compileEmailDesign, type EmailDesign } from "@/services/email-builder";

const CreateCampaignSchema = z.object({
  name: z.string().min(2).max(150),
  description: z.string().max(400).optional(),
  campaignType: z.string().default("REGULAR"),
  senderName: z.string().min(1).max(100),
  senderEmail: z.string().email(),
  replyToEmail: z.string().email().optional().or(z.literal("")),
  subject: z.string().min(1).max(200),
  previewText: z.string().max(200).optional(),
  segmentId: z.string().optional().nullable(),
  listId: z.string().optional().nullable(),
  smartSendingHours: z.number().int().min(1).max(168).optional().nullable(),
  scheduledAt: z.string().optional().nullable(),
  design: z.object({
    backgroundColor: z.string().optional(),
    contentWidth: z.number().optional(),
    blocks: z.array(z.any()),
  }),
});

export async function GET() {
  try {
    const ctx = await requireAuth("campaigns:read");
    const campaigns = await prisma.campaign.findMany({
      where: { workspaceId: ctx.workspaceId },
      include: { segment: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ campaigns });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("campaigns:write");
    const body = await req.json();
    const parsed = CreateCampaignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const compiled = compileEmailDesign(parsed.data.design as EmailDesign);

    const campaign = await prisma.campaign.create({
      data: {
        workspaceId: ctx.workspaceId,
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
        campaignType: parsed.data.campaignType,
        senderName: parsed.data.senderName.trim(),
        senderEmail: parsed.data.senderEmail.trim(),
        replyToEmail: parsed.data.replyToEmail || null,
        subject: parsed.data.subject.trim(),
        previewText: parsed.data.previewText?.trim() || null,
        segmentId: parsed.data.segmentId || null,
        listId: parsed.data.listId || null,
        smartSendingHours: parsed.data.smartSendingHours ?? null,
        scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : null,
        designJson: JSON.stringify(parsed.data.design),
        htmlContent: compiled.html,
        textContent: compiled.text,
        status: parsed.data.scheduledAt ? "SCHEDULED" : "DRAFT",
      },
    });

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
