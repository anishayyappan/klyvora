import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { suppressAndUnsubscribe } from "@/services/audience";

const BulkSchema = z.object({
  contactIds: z.array(z.string()).min(1),
  action: z.enum(["ADD_TAG", "ADD_TO_LIST", "UNSUBSCRIBE", "DELETE"]),
  value: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("contacts:write");
    const body = await req.json();
    const parsed = BulkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid bulk request" }, { status: 400 });
    }

    const contacts = await prisma.contact.findMany({
      where: {
        id: { in: parsed.data.contactIds },
        workspaceId: ctx.workspaceId,
        deletedAt: null,
      },
    });

    let affected = 0;

    if (parsed.data.action === "ADD_TAG" && parsed.data.value?.trim()) {
      const tag = await prisma.tag.upsert({
        where: {
          workspaceId_name: {
            workspaceId: ctx.workspaceId,
            name: parsed.data.value.trim(),
          },
        },
        update: {},
        create: {
          workspaceId: ctx.workspaceId,
          name: parsed.data.value.trim(),
        },
      });
      for (const c of contacts) {
        await prisma.contactTag.upsert({
          where: { contactId_tagId: { contactId: c.id, tagId: tag.id } },
          update: {},
          create: { contactId: c.id, tagId: tag.id },
        });
        affected++;
      }
    } else if (parsed.data.action === "ADD_TO_LIST" && parsed.data.value) {
      const list = await prisma.contactList.findFirst({
        where: { id: parsed.data.value, workspaceId: ctx.workspaceId },
      });
      if (!list) return NextResponse.json({ error: "List not found" }, { status: 404 });
      for (const c of contacts) {
        await prisma.contactListMember.upsert({
          where: { listId_contactId: { listId: list.id, contactId: c.id } },
          update: {},
          create: { listId: list.id, contactId: c.id },
        });
        affected++;
      }
    } else if (parsed.data.action === "UNSUBSCRIBE") {
      for (const c of contacts) {
        await suppressAndUnsubscribe({
          workspaceId: ctx.workspaceId,
          email: c.email,
          reason: "UNSUBSCRIBE",
          details: "Bulk action",
        });
        affected++;
      }
    } else if (parsed.data.action === "DELETE") {
      const res = await prisma.contact.updateMany({
        where: { id: { in: contacts.map((c) => c.id) }, workspaceId: ctx.workspaceId },
        data: { deletedAt: new Date() },
      });
      affected = res.count;
    }

    return NextResponse.json({ ok: true, affected });
  } catch (err) {
    return handleApiError(err);
  }
}
