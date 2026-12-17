import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { generateSecureToken, hashToken } from "./crypto";
import { assertPermission, type Permission } from "./rbac";

const SESSION_COOKIE = "klyvora_session";
const SESSION_TTL_DAYS = 14;

export interface AuthContext {
  user: {
    id: string;
    email: string;
    name: string;
    isPlatformAdmin: boolean;
  };
  sessionId: string;
  workspaceId: string;
  workspace: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    timezone: string;
    brandPrimaryHex: string;
    brandAccentHex: string;
    onboardingStep: number;
    isSuspended: boolean;
  };
  role: string;
}

export async function createSession(userId: string, activeWorkspaceId?: string | null) {
  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  const session = await prisma.session.create({
    data: {
      userId,
      tokenHash,
      activeWorkspaceId: activeWorkspaceId ?? null,
      expiresAt,
    },
  });

  return { rawToken, session };
}

export async function setSessionCookie(res: NextResponse, rawToken: string) {
  res.cookies.set(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          isPlatformAdmin: true,
        },
      },
    },
  });

  if (!session || session.expiresAt < new Date()) {
    return null;
  }

  return session;
}

export async function requireAuth(permission?: Permission): Promise<AuthContext> {
  const session = await getSessionUser();
  if (!session) {
    throw new AuthError("Unauthorized", 401);
  }

  // Resolve active workspace
  let membership = session.activeWorkspaceId
    ? await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: session.activeWorkspaceId,
            userId: session.userId,
          },
        },
        include: { workspace: true },
      })
    : null;

  if (!membership) {
    membership = await prisma.workspaceMember.findFirst({
      where: { userId: session.userId },
      include: { workspace: true },
      orderBy: { createdAt: "asc" },
    });
  }

  // Also check active agency access if no direct membership
  if (!membership && session.activeWorkspaceId) {
    const agencyClient = await prisma.agencyClient.findFirst({
      where: {
        workspaceId: session.activeWorkspaceId,
        revokedAt: null,
        agency: { ownerUserId: session.userId },
      },
      include: { workspace: true },
    });
    if (agencyClient) {
      const ctx: AuthContext = {
        user: session.user,
        sessionId: session.id,
        workspaceId: agencyClient.workspaceId,
        workspace: agencyClient.workspace,
        role: "AGENCY_USER",
      };
      if (permission) {
        try {
          assertPermission(ctx.role, permission);
        } catch {
          throw new AuthError("Forbidden", 403);
        }
      }
      return ctx;
    }
  }

  if (!membership) {
    throw new AuthError("No workspace found for user", 403);
  }

  if (membership.workspace.isSuspended) {
    throw new AuthError("Workspace is suspended", 403);
  }

  if (permission) {
    try {
      assertPermission(membership.role, permission);
    } catch {
      throw new AuthError("Forbidden", 403);
    }
  }

  return {
    user: session.user,
    sessionId: session.id,
    workspaceId: membership.workspaceId,
    workspace: membership.workspace,
    role: membership.role,
  };
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error("[API Error]", err);
  return NextResponse.json(
    { error: err instanceof Error ? err.message : "Internal server error" },
    { status: 500 }
  );
}
