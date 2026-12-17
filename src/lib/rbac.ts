export type WorkspaceRole =
  | "OWNER"
  | "ADMIN"
  | "MARKETER"
  | "ANALYST"
  | "AGENCY_USER";

export type Permission =
  | "workspace:read"
  | "workspace:manage"
  | "members:manage"
  | "contacts:read"
  | "contacts:write"
  | "segments:read"
  | "segments:write"
  | "campaigns:read"
  | "campaigns:write"
  | "campaigns:send"
  | "automations:read"
  | "automations:write"
  | "providers:read"
  | "providers:manage"
  | "integrations:manage"
  | "analytics:read"
  | "billing:manage";

const ROLE_PERMISSIONS: Record<WorkspaceRole, Permission[]> = {
  OWNER: [
    "workspace:read",
    "workspace:manage",
    "members:manage",
    "contacts:read",
    "contacts:write",
    "segments:read",
    "segments:write",
    "campaigns:read",
    "campaigns:write",
    "campaigns:send",
    "automations:read",
    "automations:write",
    "providers:read",
    "providers:manage",
    "integrations:manage",
    "analytics:read",
    "billing:manage",
  ],
  ADMIN: [
    "workspace:read",
    "workspace:manage",
    "members:manage",
    "contacts:read",
    "contacts:write",
    "segments:read",
    "segments:write",
    "campaigns:read",
    "campaigns:write",
    "campaigns:send",
    "automations:read",
    "automations:write",
    "providers:read",
    "providers:manage",
    "integrations:manage",
    "analytics:read",
  ],
  MARKETER: [
    "workspace:read",
    "contacts:read",
    "contacts:write",
    "segments:read",
    "segments:write",
    "campaigns:read",
    "campaigns:write",
    "campaigns:send",
    "automations:read",
    "automations:write",
    "providers:read",
    "analytics:read",
  ],
  ANALYST: [
    "workspace:read",
    "contacts:read",
    "segments:read",
    "campaigns:read",
    "automations:read",
    "analytics:read",
  ],
  AGENCY_USER: [
    "workspace:read",
    "contacts:read",
    "contacts:write",
    "segments:read",
    "segments:write",
    "campaigns:read",
    "campaigns:write",
    "campaigns:send",
    "automations:read",
    "automations:write",
    "providers:read",
    "analytics:read",
  ],
};

export function hasPermission(role: string, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role as WorkspaceRole];
  if (!perms) return false;
  return perms.includes(permission);
}

export function assertPermission(role: string, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    throw new Error(`Forbidden: role ${role} lacks permission ${permission}`);
  }
}
