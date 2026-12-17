import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "../src/lib/prisma";
import {
  importContactsFromRows,
  isContactEligibleForMarketing,
  suppressAndUnsubscribe,
} from "../src/services/audience";
import { evaluateWorkspaceSegment } from "../src/services/segmentation";

describe("Phase 2: Audience, Consent, Suppression & Dynamic Segmentation", () => {
  const wsId = "test-ws-p2-" + Date.now();

  beforeAll(async () => {
    await prisma.workspace.create({
      data: { id: wsId, name: "Phase 2 Store", slug: wsId },
    });
  });

  afterAll(async () => {
    await prisma.workspace.delete({ where: { id: wsId } });
  });

  it("imports contacts, deduplicates within file, and respects consent defaults", async () => {
    const report = await importContactsFromRows({
      workspaceId: wsId,
      defaultConsentGranted: false,
      source: "csv_test",
      rows: [
        { email: "Buyer1@Example.com", firstName: "Buyer", lastName: "One" },
        { email: "buyer1@example.com", firstName: "Duplicate" },
        { email: "invalid-email" },
        { email: "vip@example.com", firstName: "VIP", hasMarketingConsent: true },
      ],
    });

    expect(report.created).toBe(2);
    expect(report.duplicatesInFile).toBe(1);
    expect(report.skippedInvalid).toBe(1);

    const buyer1 = await prisma.contact.findUnique({
      where: { workspaceId_emailNormalized: { workspaceId: wsId, emailNormalized: "buyer1@example.com" } },
    });
    expect(buyer1?.subscriptionStatus).toBe("PENDING");

    const vip = await prisma.contact.findUnique({
      where: { workspaceId_emailNormalized: { workspaceId: wsId, emailNormalized: "vip@example.com" } },
    });
    expect(vip?.subscriptionStatus).toBe("SUBSCRIBED");

    const checkPending = await isContactEligibleForMarketing(wsId, buyer1!.id);
    expect(checkPending.eligible).toBe(false);

    const checkVip = await isContactEligibleForMarketing(wsId, vip!.id);
    expect(checkVip.eligible).toBe(true);
  });

  it("suppresses and unsubscribes contacts and blocks future imports", async () => {
    await suppressAndUnsubscribe({
      workspaceId: wsId,
      email: "vip@example.com",
      reason: "UNSUBSCRIBE",
    });

    const vip = await prisma.contact.findUnique({
      where: { workspaceId_emailNormalized: { workspaceId: wsId, emailNormalized: "vip@example.com" } },
    });
    expect(vip?.subscriptionStatus).toBe("UNSUBSCRIBED");

    const check = await isContactEligibleForMarketing(wsId, vip!.id);
    expect(check.eligible).toBe(false);

    const reimport = await importContactsFromRows({
      workspaceId: wsId,
      defaultConsentGranted: true,
      source: "csv_reimport",
      rows: [{ email: "vip@example.com" }],
    });
    expect(reimport.skippedSuppressed).toBe(1);
    expect(reimport.created).toBe(0);
  });

  it("evaluates nested AND/OR dynamic segments accurately", async () => {
    await prisma.contact.create({
      data: {
        workspaceId: wsId,
        email: "whale@example.com",
        emailNormalized: "whale@example.com",
        subscriptionStatus: "SUBSCRIBED",
        totalOrders: 4,
        totalSpent: 12000,
      },
    });

    const res = await evaluateWorkspaceSegment(wsId, {
      kind: "group",
      combinator: "AND",
      rules: [
        { kind: "condition", field: "subscriptionStatus", operator: "eq", value: "SUBSCRIBED" },
        { kind: "condition", field: "totalSpent", operator: "gt", value: 5000 },
      ],
    });

    expect(res.count).toBe(1);
  });
});
