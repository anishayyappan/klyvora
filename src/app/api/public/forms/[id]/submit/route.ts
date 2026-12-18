import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/services/audience";
import { ingestCustomerEvent } from "@/services/events";

const SubmitSchema = z.object({
  email: z.string().email(),
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
});

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const form = await prisma.signupForm.findUnique({ where: { id } });
    if (!form || form.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Form not active" },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    const body = await req.json();
    const parsed = SubmitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid email required" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const emailNormalized = normalizeEmail(parsed.data.email);
    const suppressed = await prisma.suppressionRecord.findUnique({
      where: {
        workspaceId_emailNormalized: {
          workspaceId: form.workspaceId,
          emailNormalized,
        },
      },
    });

    const contact = await prisma.contact.upsert({
      where: {
        workspaceId_emailNormalized: {
          workspaceId: form.workspaceId,
          emailNormalized,
        },
      },
      update: {
        firstName: parsed.data.firstName?.trim() || undefined,
        lastName: parsed.data.lastName?.trim() || undefined,
        ...(suppressed ? {} : { subscriptionStatus: "SUBSCRIBED", consentAt: new Date(), consentSource: `form:${form.id}` }),
      },
      create: {
        workspaceId: form.workspaceId,
        email: parsed.data.email.trim(),
        emailNormalized,
        firstName: parsed.data.firstName?.trim() || null,
        lastName: parsed.data.lastName?.trim() || null,
        source: `form:${form.name}`,
        subscriptionStatus: suppressed ? "SUPPRESSED" : "SUBSCRIBED",
        consentAt: suppressed ? null : new Date(),
        consentSource: suppressed ? null : `form:${form.id}`,
      },
    });

    if (!suppressed) {
      await prisma.consentRecord.create({
        data: {
          workspaceId: form.workspaceId,
          contactId: contact.id,
          status: "OPT_IN",
          source: `form:${form.name}`,
        },
      });
    }

    if (form.listId) {
      await prisma.contactListMember.upsert({
        where: { listId_contactId: { listId: form.listId, contactId: contact.id } },
        update: {},
        create: { listId: form.listId, contactId: contact.id },
      });
    }

    await prisma.signupForm.update({
      where: { id: form.id },
      data: { submissions: { increment: 1 } },
    });

    await ingestCustomerEvent({
      workspaceId: form.workspaceId,
      contactId: contact.id,
      eventType: "new_subscriber",
      source: "signup_form",
      externalRefId: form.id,
      idempotencyKey: `form:${form.id}:${contact.id}:${Date.now()}`,
      properties: { formName: form.name },
    });

    return NextResponse.json(
      { ok: true, message: form.successMessage },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Submission failed" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
