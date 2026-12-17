import { prisma } from "@/lib/prisma";

export type SegmentOperator =
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "contains"
  | "in_last_days"
  | "not_in_last_days"
  | "is_true"
  | "is_false";

export interface SegmentCondition {
  kind: "condition";
  field:
    | "subscriptionStatus"
    | "totalOrders"
    | "totalSpent"
    | "averageOrderValue"
    | "lastPurchaseAt"
    | "createdAt"
    | "tag"
    | "event"
    | "purchased_product";
  operator: SegmentOperator;
  value?: string | number | boolean;
}

export interface SegmentGroup {
  kind: "group";
  combinator: "AND" | "OR";
  rules: Array<SegmentCondition | SegmentGroup>;
}

export type SegmentDefinition = SegmentGroup;

interface EvalContact {
  id: string;
  subscriptionStatus: string;
  totalOrders: number;
  totalSpent: number;
  averageOrderValue: number;
  lastPurchaseAt: Date | null;
  createdAt: Date;
  tags: Array<{ tag: { name: string } }>;
  customerEvents: Array<{ eventType: string; occurredAt: Date; propertiesJson: string }>;
  ecommerceOrders: Array<{
    orderedAt: Date;
    items: Array<{ title: string; sku: string | null }>;
  }>;
}

function daysAgoDate(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function evaluateCondition(contact: EvalContact, cond: SegmentCondition): boolean {
  switch (cond.field) {
    case "subscriptionStatus": {
      const val = String(cond.value ?? "");
      return cond.operator === "neq"
        ? contact.subscriptionStatus !== val
        : contact.subscriptionStatus === val;
    }
    case "totalOrders": {
      const num = Number(cond.value ?? 0);
      if (cond.operator === "gt") return contact.totalOrders > num;
      if (cond.operator === "gte") return contact.totalOrders >= num;
      if (cond.operator === "lt") return contact.totalOrders < num;
      if (cond.operator === "lte") return contact.totalOrders <= num;
      if (cond.operator === "neq") return contact.totalOrders !== num;
      return contact.totalOrders === num;
    }
    case "totalSpent": {
      const num = Number(cond.value ?? 0);
      if (cond.operator === "gt") return contact.totalSpent > num;
      if (cond.operator === "gte") return contact.totalSpent >= num;
      if (cond.operator === "lt") return contact.totalSpent < num;
      if (cond.operator === "lte") return contact.totalSpent <= num;
      return contact.totalSpent === num;
    }
    case "averageOrderValue": {
      const num = Number(cond.value ?? 0);
      if (cond.operator === "gt") return contact.averageOrderValue > num;
      if (cond.operator === "gte") return contact.averageOrderValue >= num;
      if (cond.operator === "lt") return contact.averageOrderValue < num;
      return contact.averageOrderValue === num;
    }
    case "lastPurchaseAt": {
      const days = Number(cond.value ?? 30);
      const cutoff = daysAgoDate(days);
      if (cond.operator === "in_last_days") {
        return contact.lastPurchaseAt !== null && contact.lastPurchaseAt >= cutoff;
      }
      if (cond.operator === "not_in_last_days") {
        return contact.lastPurchaseAt === null || contact.lastPurchaseAt < cutoff;
      }
      return false;
    }
    case "createdAt": {
      const days = Number(cond.value ?? 30);
      const cutoff = daysAgoDate(days);
      if (cond.operator === "in_last_days") return contact.createdAt >= cutoff;
      if (cond.operator === "not_in_last_days") return contact.createdAt < cutoff;
      return false;
    }
    case "tag": {
      const tagName = String(cond.value ?? "").toLowerCase();
      const hasTag = contact.tags.some(
        (t) => t.tag.name.toLowerCase() === tagName
      );
      return cond.operator === "neq" ? !hasTag : hasTag;
    }
    case "event": {
      const evType = String(cond.value ?? "");
      const hasEv = contact.customerEvents.some((e) => e.eventType === evType);
      return cond.operator === "neq" ? !hasEv : hasEv;
    }
    case "purchased_product": {
      const q = String(cond.value ?? "").toLowerCase();
      const bought = contact.ecommerceOrders.some((o) =>
        o.items.some(
          (i) =>
            i.title.toLowerCase().includes(q) ||
            (i.sku && i.sku.toLowerCase() === q)
        )
      );
      return cond.operator === "neq" ? !bought : bought;
    }
    default:
      return false;
  }
}

export function evaluateSegmentNode(
  contact: EvalContact,
  node: SegmentCondition | SegmentGroup
): boolean {
  if (node.kind === "condition") {
    return evaluateCondition(contact, node);
  }
  if (!node.rules || node.rules.length === 0) return true;
  if (node.combinator === "OR") {
    return node.rules.some((r) => evaluateSegmentNode(contact, r));
  }
  return node.rules.every((r) => evaluateSegmentNode(contact, r));
}

export async function evaluateWorkspaceSegment(
  workspaceId: string,
  definition: SegmentDefinition
): Promise<{ contactIds: string[]; count: number }> {
  const contacts = await prisma.contact.findMany({
    where: { workspaceId, deletedAt: null },
    select: {
      id: true,
      subscriptionStatus: true,
      totalOrders: true,
      totalSpent: true,
      averageOrderValue: true,
      lastPurchaseAt: true,
      createdAt: true,
      tags: { select: { tag: { select: { name: true } } } },
      customerEvents: {
        select: { eventType: true, occurredAt: true, propertiesJson: true },
        orderBy: { occurredAt: "desc" },
        take: 100,
      },
      ecommerceOrders: {
        select: {
          orderedAt: true,
          items: { select: { title: true, sku: true } },
        },
      },
    },
  });

  const matched = contacts.filter((c) => evaluateSegmentNode(c, definition));
  return {
    contactIds: matched.map((c) => c.id),
    count: matched.length,
  };
}
