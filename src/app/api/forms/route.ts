import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const FormSchema = z.object({
  name: z.string().min(2).max(120),
  formType: z.enum(["POPUP", "FLYOUT", "EMBEDDED"]).default("POPUP"),
  listId: z.string().optional().nullable(),
  headline: z.string().min(2).max(200),
  subheadline: z.string().max(300).optional(),
  buttonText: z.string().min(1).max(60).default("Subscribe"),
  successMessage: z.string().min(2).max(200).default("Thanks for subscribing!"),
  accentColor: z.string().default("#00337C"),
  triggerDelaySec: z.number().int().min(0).max(120).default(5),
});

export async function GET() {
  try {
    const ctx = await requireAuth("contacts:read");
    const forms = await prisma.signupForm.findMany({
      where: { workspaceId: ctx.workspaceId },
      include: { list: { select: { id: true, name: true } } },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ forms, workspaceId: ctx.workspaceId });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("contacts:write");
    const body = await req.json();
    const parsed = FormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const form = await prisma.signupForm.create({
      data: {
        workspaceId: ctx.workspaceId,
        name: parsed.data.name.trim(),
        formType: parsed.data.formType,
        listId: parsed.data.listId || null,
        headline: parsed.data.headline.trim(),
        subheadline: parsed.data.subheadline?.trim() || null,
        buttonText: parsed.data.buttonText.trim(),
        successMessage: parsed.data.successMessage.trim(),
        accentColor: parsed.data.accentColor,
        triggerDelaySec: parsed.data.triggerDelaySec,
      },
    });
    return NextResponse.json({ form }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
