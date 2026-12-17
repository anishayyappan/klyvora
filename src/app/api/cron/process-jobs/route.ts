import { NextRequest, NextResponse } from "next/server";
import { processBatch } from "@/worker/process-jobs";

export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization") || "";
  if (secret && authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const res = await processBatch(50);
  return NextResponse.json({ ok: true, ...res });
}
