import { NextResponse } from "next/server";
import { handleApiError, requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const ctx = await requireAuth("workspace:read");
    const memberships = await prisma.workspaceMember.findMany({
      where: { userId: ctx.user.id },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true,
            currency: true,
            brandPrimaryHex: true,
            brandAccentHex: true,
            onboardingStep: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      user: ctx.user,
      activeWorkspace: ctx.workspace,
      role: ctx.role,
      workspaces: memberships.map((m) => ({
        ...m.workspace,
        role: m.role,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
