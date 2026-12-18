import { NextRequest, NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuth("contacts:write");
    const { id } = await params;
    const body = await req.json();
    const existing = await prisma.signupForm.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) return NextResponse.json({ error: "Form not found" }, { status: 404 });

    const updated = await prisma.signupForm.update({
      where: { id: existing.id },
      data: {
        ...(body.status ? { status: String(body.status) } : {}),
      },
    });
    return NextResponse.json({ form: updated });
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
    const existing = await prisma.signupForm.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });
    if (!existing) return NextResponse.json({ error: "Form not found" }, { status: 404 });
    await prisma.signupForm.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
