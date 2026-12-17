import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { encryptJson, decryptJson, hashPassword, verifyPassword } from "../src/lib/crypto";
import { hasPermission } from "../src/lib/rbac";
import { prisma } from "../src/lib/prisma";

describe("Phase 1: Security, Crypto, RBAC & Multi-Tenant Isolation", () => {
  const wsAId = "test-ws-a-" + Date.now();
  const wsBId = "test-ws-b-" + Date.now();

  beforeAll(async () => {
    await prisma.workspace.create({
      data: { id: wsAId, name: "Store A", slug: wsAId },
    });
    await prisma.workspace.create({
      data: { id: wsBId, name: "Store B", slug: wsBId },
    });
    await prisma.contact.create({
      data: {
        workspaceId: wsAId,
        email: "alice@store-a.com",
        emailNormalized: "alice@store-a.com",
        subscriptionStatus: "SUBSCRIBED",
      },
    });
  });

  afterAll(async () => {
    await prisma.workspace.deleteMany({ where: { id: { in: [wsAId, wsBId] } } });
  });

  it("hashes and verifies passwords securely", () => {
    const hash = hashPassword("SuperSecret123!");
    expect(hash).toContain(":");
    expect(verifyPassword("SuperSecret123!", hash)).toBe(true);
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("encrypts and decrypts provider credentials with AES-256-GCM", () => {
    const secret = { accessKeyId: "AKIA123", secretAccessKey: "xyz789" };
    const cipher = encryptJson(secret);
    expect(cipher).not.toContain("AKIA123");
    expect(cipher).not.toContain("xyz789");
    const plain = decryptJson<typeof secret>(cipher);
    expect(plain).toEqual(secret);
  });

  it("enforces RBAC role permissions", () => {
    expect(hasPermission("OWNER", "billing:manage")).toBe(true);
    expect(hasPermission("ADMIN", "providers:manage")).toBe(true);
    expect(hasPermission("ADMIN", "billing:manage")).toBe(false);
    expect(hasPermission("MARKETER", "campaigns:send")).toBe(true);
    expect(hasPermission("MARKETER", "providers:manage")).toBe(false);
    expect(hasPermission("ANALYST", "analytics:read")).toBe(true);
    expect(hasPermission("ANALYST", "campaigns:write")).toBe(false);
  });

  it("isolates tenant contacts by workspaceId", async () => {
    const contactsInA = await prisma.contact.findMany({ where: { workspaceId: wsAId } });
    const contactsInB = await prisma.contact.findMany({ where: { workspaceId: wsBId } });
    expect(contactsInA).toHaveLength(1);
    expect(contactsInB).toHaveLength(0);
  });
});
