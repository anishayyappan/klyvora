import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { suppressAndUnsubscribe } from "@/services/audience";

async function processUnsubscribe(workspaceId: string, contactId: string) {
  const contact = await prisma.contact.findFirst({
    where: { id: contactId, workspaceId },
  });
  if (!contact) return false;

  await suppressAndUnsubscribe({
    workspaceId,
    email: contact.email,
    reason: "UNSUBSCRIBE",
    details: "One-click unsubscribe link",
  });
  return true;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const w = searchParams.get("w") || "";
  const c = searchParams.get("c") || "";
  if (!w || !c) {
    return new NextResponse("Invalid unsubscribe link.", { status: 400 });
  }
  await processUnsubscribe(w, c);
  return new NextResponse(
    `<!DOCTYPE html><html><body style="font-family:sans-serif;text-align:center;padding:60px"><h2>You have been unsubscribed</h2><p>You will no longer receive marketing emails from this sender.</p></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

export async function POST(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const w = searchParams.get("w") || "";
  const c = searchParams.get("c") || "";
  if (!w || !c) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
  }
  const ok = await processUnsubscribe(w, c);
  return NextResponse.json({ unsubscribed: ok });
}
