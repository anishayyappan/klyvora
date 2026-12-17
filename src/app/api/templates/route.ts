import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { compileEmailDesign, type EmailDesign } from "@/services/email-builder";

const TemplateSchema = z.object({
  name: z.string().min(2).max(120),
  category: z.string().default("general"),
  subject: z.string().max(200).optional(),
  previewText: z.string().max(200).optional(),
  design: z.object({
    backgroundColor: z.string().optional(),
    contentWidth: z.number().optional(),
    blocks: z.array(z.any()),
  }),
});

export async function GET() {
  try {
    const ctx = await requireAuth("campaigns:read");
    const templates = await prisma.emailTemplate.findMany({
      where: { workspaceId: ctx.workspaceId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ templates });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("campaigns:write");
    const body = await req.json();
    const parsed = TemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const compiled = compileEmailDesign(parsed.data.design as EmailDesign);
    const template = await prisma.emailTemplate.create({
      data: {
        workspaceId: ctx.workspaceId,
        name: parsed.data.name.trim(),
        category: parsed.data.category,
        subject: parsed.data.subject || null,
        previewText: parsed.data.previewText || null,
        designJson: JSON.stringify(parsed.data.design),
        htmlContent: compiled.html,
        textContent: compiled.text,
      },
    });

    return NextResponse.json({ template }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
