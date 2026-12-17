import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST() {
  const session = await getSessionUser();
  if (session) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
  }
  const res = NextResponse.json({ ok: true });
  await clearSessionCookie(res);
  return res;
}
