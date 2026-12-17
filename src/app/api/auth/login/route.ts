import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/crypto";
import { createSession, setSessionCookie } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { ensureDatabaseReady } from "@/lib/db-init";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();
    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email or password format" }, { status: 400 });
    }

    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { emailNormalized },
      include: {
        memberships: {
          include: { workspace: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const defaultWorkspace = user.memberships[0]?.workspace ?? null;
    const { rawToken } = await createSession(user.id, defaultWorkspace?.id ?? null);

    await recordAuditLog({
      workspaceId: defaultWorkspace?.id ?? null,
      userId: user.id,
      action: "user.login",
      entityType: "User",
      entityId: user.id,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        isPlatformAdmin: user.isPlatformAdmin,
      },
      workspace: defaultWorkspace,
    });
    await setSessionCookie(res, rawToken);
    return res;
  } catch (err) {
    console.error("[Login Error]", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
