import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/crypto";
import { createSession, setSessionCookie } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { ensureDatabaseReady } from "@/lib/db-init";

const RegisterSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  workspaceName: z.string().min(2).max(100).optional(),
});

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base || "workspace"}-${Math.random().toString(36).slice(2, 7)}`;
}

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({
      where: { emailNormalized },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const wsName = parsed.data.workspaceName?.trim() || `${parsed.data.name}'s Store`;
    const passwordHash = hashPassword(parsed.data.password);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: parsed.data.name.trim(),
          email: parsed.data.email.trim(),
          emailNormalized,
          passwordHash,
        },
      });

      const workspace = await tx.workspace.create({
        data: {
          name: wsName,
          slug: slugify(wsName),
          onboardingStep: 2,
        },
      });

      await tx.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId: user.id,
          role: "OWNER",
        },
      });

      await tx.subscription.create({
        data: {
          workspaceId: workspace.id,
          planCode: "FREE_TRIAL",
          status: "ACTIVE",
          maxActiveContacts: 1000,
          monthlyEmailQuota: 5000,
          maxUsers: 3,
          maxAutomations: 5,
          currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      });

      return { user, workspace };
    });

    const { rawToken } = await createSession(result.user.id, result.workspace.id);

    await recordAuditLog({
      workspaceId: result.workspace.id,
      userId: result.user.id,
      action: "user.registered",
      entityType: "User",
      entityId: result.user.id,
    });

    const res = NextResponse.json(
      {
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
        },
        workspace: result.workspace,
      },
      { status: 201 }
    );
    await setSessionCookie(res, rawToken);
    return res;
  } catch (err: unknown) {
    console.error("[Register Error]", err);
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (code === "P2021") {
      return NextResponse.json(
        { error: "Database tables are not initialized yet. Run prisma db push." },
        { status: 500 }
      );
    }
    if (code === "P1001" || code === "P1000") {
      return NextResponse.json(
        { error: "Cannot connect to database. Check DATABASE_URL." },
        { status: 500 }
      );
    }
    const rawMsg =
      err instanceof Error ? err.message : "Registration failed";
    const safeMsg = rawMsg.replace(/mysql:\/\/[^\s"']+/gi, "mysql://***");
    return NextResponse.json({ error: safeMsg }, { status: 500 });
  }
}
