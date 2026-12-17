import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptJson } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

const CreateProviderSchema = z.object({
  providerType: z.enum(["SES_API", "SES_SMTP", "GENERIC_SMTP"]),
  name: z.string().min(2).max(100),
  senderEmail: z.string().email(),
  senderName: z.string().min(1).max(100),
  replyToEmail: z.string().email().optional().or(z.literal("")),
  sendingDomain: z.string().optional(),
  configurationSet: z.string().optional(),
  isDefault: z.boolean().default(true),
  credentials: z.record(z.string(), z.unknown()),
});

export async function GET() {
  try {
    const ctx = await requireAuth("providers:read");
    const configs = await prisma.providerConfiguration.findMany({
      where: { workspaceId: ctx.workspaceId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        providerType: true,
        name: true,
        isActive: true,
        isDefault: true,
        senderEmail: true,
        senderName: true,
        replyToEmail: true,
        sendingDomain: true,
        configurationSet: true,
        verificationStatus: true,
        productionAccess: true,
        dailyQuota: true,
        lastVerifiedAt: true,
        lastError: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ providers: configs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("providers:manage");
    const body = await req.json();
    const parsed = CreateProviderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const encryptedCredentials = encryptJson(parsed.data.credentials);

    if (parsed.data.isDefault) {
      await prisma.providerConfiguration.updateMany({
        where: { workspaceId: ctx.workspaceId },
        data: { isDefault: false },
      });
    }

    const provider = await prisma.providerConfiguration.create({
      data: {
        workspaceId: ctx.workspaceId,
        providerType: parsed.data.providerType,
        name: parsed.data.name.trim(),
        senderEmail: parsed.data.senderEmail.trim(),
        senderName: parsed.data.senderName.trim(),
        replyToEmail: parsed.data.replyToEmail || null,
        sendingDomain:
          parsed.data.sendingDomain ||
          parsed.data.senderEmail.split("@")[1] ||
          null,
        configurationSet: parsed.data.configurationSet || null,
        isDefault: parsed.data.isDefault,
        encryptedCredentials,
      },
      select: {
        id: true,
        providerType: true,
        name: true,
        senderEmail: true,
        senderName: true,
        verificationStatus: true,
      },
    });

    await recordAuditLog({
      workspaceId: ctx.workspaceId,
      userId: ctx.user.id,
      action: "provider.configured",
      entityType: "ProviderConfiguration",
      entityId: provider.id,
      details: { providerType: provider.providerType, name: provider.name },
    });

    return NextResponse.json({ provider }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
