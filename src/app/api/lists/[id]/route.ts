import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("contacts:read");
    const { id } = await params;
    const list = await prisma.contactList.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
      include: {
        members: {
          take: 100,
          include: {
            contact: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                subscriptionStatus: true,
              },
            },
          },
        },
      },
    });
    if (!list) return NextResponse.json({ error: "List not found" }, { status: 404 });
    return NextResponse.json({ list });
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
    const existing = await prisma.contactList.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) return NextResponse.json({ error: "List not found" }, { status: 404 });
    await prisma.contactList.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
