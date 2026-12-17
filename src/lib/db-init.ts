import { prisma } from "./prisma";
import { MYSQL_DDL_STATEMENTS } from "./mysql-ddl";

let tablesVerified = false;
let initPromise: Promise<void> | null = null;

export async function ensureDatabaseReady(): Promise<void> {
  if (tablesVerified) return;

  try {
    await prisma.user.count();
    tablesVerified = true;
    return;
  } catch {
    // Tables do not exist yet — create them directly via Prisma Client
  }

  if (!initPromise) {
    initPromise = (async () => {
      for (const stmt of MYSQL_DDL_STATEMENTS) {
        try {
          await prisma.$executeRawUnsafe(stmt);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          // Ignore idempotent "already exists" / duplicate constraint errors
          if (
            msg.includes("already exists") ||
            msg.includes("Duplicate key name") ||
            msg.includes("Duplicate foreign key")
          ) {
            continue;
          }
          throw err;
        }
      }
      await prisma.user.count();
      tablesVerified = true;
    })().finally(() => {
      initPromise = null;
    });
  }

  await initPromise;
}
