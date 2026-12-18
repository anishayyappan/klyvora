import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ListSchema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(300).optional(),
});

export async function GET() {
  try {
    const ctx = await requireAuth("contacts:read");
    const lists = await prisma.contactList.findMany({
      where: { workspaceId: ctx.workspaceId },
      include: { _count: { select: { members: true } } },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ lists });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("contacts:write");
    const body = await req.json();
    const parsed = ListSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const list = await prisma.contactList.create({
      data: {
        workspaceId: ctx.workspaceId,
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
      },
    });
    return NextResponse.json({ list }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
