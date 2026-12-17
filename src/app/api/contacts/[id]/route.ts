import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { suppressAndUnsubscribe } from "@/services/audience";

const UpdateContactSchema = z.object({
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  phone: z.string().max(30).optional(),
  subscriptionStatus: z.enum(["SUBSCRIBED", "UNSUBSCRIBED", "PENDING"]).optional(),
  customProperties: z.record(z.string(), z.unknown()).optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("contacts:read");
    const { id } = await params;

    const contact = await prisma.contact.findFirst({
      where: { id, workspaceId: ctx.workspaceId, deletedAt: null },
      include: {
        tags: { include: { tag: true } },
        consentRecords: { orderBy: { recordedAt: "desc" }, take: 20 },
        customerEvents: { orderBy: { occurredAt: "desc" }, take: 25 },
        ecommerceOrders: {
          orderBy: { orderedAt: "desc" },
          take: 15,
          include: { items: true },
        },
        campaignRecipients: {
          orderBy: { createdAt: "desc" },
          take: 15,
          include: { campaign: { select: { id: true, name: true, subject: true } } },
        },
      },
    });

    if (!contact) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    return NextResponse.json({ contact });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("contacts:write");
    const { id } = await params;
    const body = await req.json();
    const parsed = UpdateContactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.contact.findFirst({
      where: { id, workspaceId: ctx.workspaceId, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    if (parsed.data.subscriptionStatus === "UNSUBSCRIBED") {
      await suppressAndUnsubscribe({
        workspaceId: ctx.workspaceId,
        email: existing.email,
        reason: "UNSUBSCRIBE",
      });
    }

    const updated = await prisma.contact.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.firstName !== undefined && { firstName: parsed.data.firstName }),
        ...(parsed.data.lastName !== undefined && { lastName: parsed.data.lastName }),
        ...(parsed.data.phone !== undefined && { phone: parsed.data.phone }),
        ...(parsed.data.subscriptionStatus !== undefined && {
          subscriptionStatus: parsed.data.subscriptionStatus,
        }),
        ...(parsed.data.customProperties !== undefined && {
          customProperties: JSON.stringify(parsed.data.customProperties),
        }),
      },
    });

    return NextResponse.json({ contact: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("contacts:write");
    const { id } = await params;

    const existing = await prisma.contact.findFirst({
      where: { id, workspaceId: ctx.workspaceId, deletedAt: null },
    });
    if (!existing) {
      return NextResponse.json({ error: "Contact not found" }, { status: 404 });
    }

    await prisma.contact.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
