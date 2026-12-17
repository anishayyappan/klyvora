import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseReady } from "@/lib/db-init";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    await ensureDatabaseReady();
    const userCount = await prisma.user.count();
    return NextResponse.json({
      status: "healthy",
      service: "klyvora",
      database: "connected",
      tablesReady: true,
      users: userCount,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "unhealthy",
        error: err instanceof Error ? err.message : "DB error",
      },
      { status: 500 }
    );
  }
}
