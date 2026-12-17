import { prisma } from "@/lib/prisma";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export async function isContactEligibleForMarketing(
  workspaceId: string,
  contactId: string
): Promise<{ eligible: boolean; reason?: string }> {
  const contact = await prisma.contact.findFirst({
    where: { id: contactId, workspaceId, deletedAt: null },
  });

  if (!contact) {
    return { eligible: false, reason: "CONTACT_NOT_FOUND" };
  }

  if (contact.subscriptionStatus !== "SUBSCRIBED") {
    return {
      eligible: false,
      reason: `STATUS_${contact.subscriptionStatus}`,
    };
  }

  const suppressed = await prisma.suppressionRecord.findUnique({
    where: {
      workspaceId_emailNormalized: {
        workspaceId,
        emailNormalized: contact.emailNormalized,
      },
    },
  });

  if (suppressed) {
    return {
      eligible: false,
      reason: `SUPPRESSED_${suppressed.reason}`,
    };
  }

  return { eligible: true };
}

export async function suppressAndUnsubscribe(params: {
  workspaceId: string;
  email: string;
  reason: "HARD_BOUNCE" | "COMPLAINT" | "UNSUBSCRIBE" | "MANUAL";
  details?: string;
}) {
  const emailNormalized = normalizeEmail(params.email);

  await prisma.$transaction(async (tx) => {
    await tx.suppressionRecord.upsert({
      where: {
        workspaceId_emailNormalized: {
          workspaceId: params.workspaceId,
          emailNormalized,
        },
      },
      update: {
        reason: params.reason,
        details: params.details ?? null,
      },
      create: {
        workspaceId: params.workspaceId,
        emailNormalized,
        reason: params.reason,
        details: params.details ?? null,
      },
    });

    const contact = await tx.contact.findUnique({
      where: {
        workspaceId_emailNormalized: {
          workspaceId: params.workspaceId,
          emailNormalized,
        },
      },
    });

    if (contact) {
      const nextStatus =
        params.reason === "UNSUBSCRIBE" ? "UNSUBSCRIBED" : "SUPPRESSED";
      await tx.contact.update({
        where: { id: contact.id },
        data: { subscriptionStatus: nextStatus },
      });

      await tx.consentRecord.create({
        data: {
          workspaceId: params.workspaceId,
          contactId: contact.id,
          status: "OPT_OUT",
          source: params.reason.toLowerCase(),
        },
      });
    }
  });
}

export interface CsvImportRow {
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  tags?: string[];
  hasMarketingConsent?: boolean;
}

export async function importContactsFromRows(params: {
  workspaceId: string;
  rows: CsvImportRow[];
  defaultConsentGranted: boolean;
  source: string;
}) {
  let created = 0;
  let updated = 0;
  let skippedInvalid = 0;
  let skippedSuppressed = 0;
  const seenEmails = new Set<string>();
  let duplicatesInFile = 0;

  const suppressions = await prisma.suppressionRecord.findMany({
    where: { workspaceId: params.workspaceId },
    select: { emailNormalized: true },
  });
  const suppressedSet = new Set(suppressions.map((s) => s.emailNormalized));

  for (const row of params.rows) {
    if (!row.email || !isValidEmail(row.email)) {
      skippedInvalid++;
      continue;
    }

    const emailNormalized = normalizeEmail(row.email);
    if (seenEmails.has(emailNormalized)) {
      duplicatesInFile++;
      continue;
    }
    seenEmails.add(emailNormalized);

    if (suppressedSet.has(emailNormalized)) {
      skippedSuppressed++;
      continue;
    }

    const consentGranted = row.hasMarketingConsent ?? params.defaultConsentGranted;
    const subscriptionStatus = consentGranted ? "SUBSCRIBED" : "PENDING";

    const existing = await prisma.contact.findUnique({
      where: {
        workspaceId_emailNormalized: {
          workspaceId: params.workspaceId,
          emailNormalized,
        },
      },
    });

    if (existing) {
      await prisma.contact.update({
        where: { id: existing.id },
        data: {
          firstName: row.firstName ?? existing.firstName,
          lastName: row.lastName ?? existing.lastName,
          phone: row.phone ?? existing.phone,
          deletedAt: null,
        },
      });
      updated++;
    } else {
      const contact = await prisma.contact.create({
        data: {
          workspaceId: params.workspaceId,
          email: row.email.trim(),
          emailNormalized,
          firstName: row.firstName?.trim() || null,
          lastName: row.lastName?.trim() || null,
          phone: row.phone?.trim() || null,
          source: params.source,
          subscriptionStatus,
          consentAt: consentGranted ? new Date() : null,
          consentSource: consentGranted ? params.source : null,
        },
      });

      if (consentGranted) {
        await prisma.consentRecord.create({
          data: {
            workspaceId: params.workspaceId,
            contactId: contact.id,
            status: "OPT_IN",
            source: params.source,
          },
        });
      }
      created++;
    }
  }

  return {
    totalRows: params.rows.length,
    created,
    updated,
    duplicatesInFile,
    skippedInvalid,
    skippedSuppressed,
  };
}
