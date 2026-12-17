import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/services/audience";
import { recordAuditLog } from "@/lib/audit";

const CreateContactSchema = z.object({
  email: z.string().email(),
  firstName: z.string().max(100).optional(),
  lastName: z.string().max(100).optional(),
  phone: z.string().max(30).optional(),
  subscriptionStatus: z.enum(["SUBSCRIBED", "PENDING", "UNSUBSCRIBED"]).default("SUBSCRIBED"),
  consentSource: z.string().max(100).default("manual_entry"),
  tags: z.array(z.string()).optional(),
  customProperties: z.record(z.string(), z.unknown()).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth("contacts:read");
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";
    const status = searchParams.get("status") || "";
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || 25)));

    const where = {
      workspaceId: ctx.workspaceId,
      deletedAt: null,
      ...(status ? { subscriptionStatus: status } : {}),
      ...(q
        ? {
            OR: [
              { email: { contains: q } },
              { firstName: { contains: q } },
              { lastName: { contains: q } },
            ],
          }
        : {}),
    };

    const [contacts, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        include: { tags: { include: { tag: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.contact.count({ where }),
    ]);

    return NextResponse.json({
      contacts,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("contacts:write");
    const body = await req.json();
    const parsed = CreateContactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const emailNormalized = normalizeEmail(parsed.data.email);

    const existing = await prisma.contact.findUnique({
      where: {
        workspaceId_emailNormalized: {
          workspaceId: ctx.workspaceId,
          emailNormalized,
        },
      },
    });

    if (existing && !existing.deletedAt) {
      return NextResponse.json(
        { error: "Contact with this email already exists in workspace" },
        { status: 409 }
      );
    }

    const contact = await prisma.$transaction(async (tx) => {
      const c = await tx.contact.create({
        data: {
          workspaceId: ctx.workspaceId,
          email: parsed.data.email.trim(),
          emailNormalized,
          firstName: parsed.data.firstName?.trim() || null,
          lastName: parsed.data.lastName?.trim() || null,
          phone: parsed.data.phone?.trim() || null,
          source: "manual",
          subscriptionStatus: parsed.data.subscriptionStatus,
          consentAt: parsed.data.subscriptionStatus === "SUBSCRIBED" ? new Date() : null,
          consentSource:
            parsed.data.subscriptionStatus === "SUBSCRIBED"
              ? parsed.data.consentSource
              : null,
          customProperties: JSON.stringify(parsed.data.customProperties ?? {}),
        },
      });

      if (parsed.data.subscriptionStatus === "SUBSCRIBED") {
        await tx.consentRecord.create({
          data: {
            workspaceId: ctx.workspaceId,
            contactId: c.id,
            status: "OPT_IN",
            source: parsed.data.consentSource,
          },
        });
      }

      if (parsed.data.tags && parsed.data.tags.length > 0) {
        for (const tagName of parsed.data.tags) {
          const clean = tagName.trim();
          if (!clean) continue;
          const tag = await tx.tag.upsert({
            where: {
              workspaceId_name: { workspaceId: ctx.workspaceId, name: clean },
            },
            update: {},
            create: { workspaceId: ctx.workspaceId, name: clean },
          });
          await tx.contactTag.create({
            data: { contactId: c.id, tagId: tag.id },
          });
        }
      }

      return c;
    });

    await recordAuditLog({
      workspaceId: ctx.workspaceId,
      userId: ctx.user.id,
      action: "contact.created",
      entityType: "Contact",
      entityId: contact.id,
    });

    return NextResponse.json({ contact }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
