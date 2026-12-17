import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, requireAuth } from "@/lib/auth";
import { importContactsFromRows } from "@/services/audience";
import { recordAuditLog } from "@/lib/audit";

const ImportSchema = z.object({
  csvText: z.string().min(1),
  consentGranted: z.boolean().default(false),
  source: z.string().default("csv_import"),
});

function parseCsv(csvText: string) {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const emailIdx = headers.findIndex((h) => h === "email" || h === "email_address");
  const firstIdx = headers.findIndex((h) => h === "first_name" || h === "firstname" || h === "first");
  const lastIdx = headers.findIndex((h) => h === "last_name" || h === "lastname" || h === "last");
  const phoneIdx = headers.findIndex((h) => h === "phone" || h === "phone_number");

  if (emailIdx === -1) return [];

  return lines.slice(1).map((line) => {
    const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    return {
      email: cols[emailIdx] || "",
      firstName: firstIdx >= 0 ? cols[firstIdx] : undefined,
      lastName: lastIdx >= 0 ? cols[lastIdx] : undefined,
      phone: phoneIdx >= 0 ? cols[phoneIdx] : undefined,
    };
  });
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth("contacts:write");
    const body = await req.json();
    const parsed = ImportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const rows = parseCsv(parsed.data.csvText);
    if (rows.length === 0) {
      return NextResponse.json(
        { error: "No valid CSV rows found. Ensure an 'email' header column exists." },
        { status: 400 }
      );
    }

    const report = await importContactsFromRows({
      workspaceId: ctx.workspaceId,
      rows,
      defaultConsentGranted: parsed.data.consentGranted,
      source: parsed.data.source,
    });

    await recordAuditLog({
      workspaceId: ctx.workspaceId,
      userId: ctx.user.id,
      action: "contacts.imported",
      entityType: "Contact",
      details: report,
    });

    return NextResponse.json({ report });
  } catch (err) {
    return handleApiError(err);
  }
}
