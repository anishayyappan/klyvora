import { execFile } from "child_process";
import path from "path";
import { promisify } from "util";
import { prisma } from "./prisma";

const execFileAsync = promisify(execFile);

let tablesVerified = false;
let initPromise: Promise<void> | null = null;

export async function ensureDatabaseReady(): Promise<void> {
  if (tablesVerified) return;

  try {
    await prisma.user.count();
    tablesVerified = true;
    return;
  } catch {
    // Table likely does not exist yet — run prisma db push once
  }

  if (!initPromise) {
    initPromise = (async () => {
      const prismaCli = path.resolve(
        process.cwd(),
        "node_modules",
        "prisma",
        "build",
        "index.js"
      );
      try {
        await execFileAsync(
          process.execPath,
          [prismaCli, "db", "push", "--skip-generate"],
          { env: process.env, timeout: 60000 }
        );
      } catch (err: unknown) {
        const stderr =
          typeof err === "object" && err !== null && "stderr" in err
            ? String((err as { stderr?: unknown }).stderr || "")
            : "";
        const msg = err instanceof Error ? err.message : "prisma db push failed";
        const combined = `${msg} ${stderr}`.replace(/mysql:\/\/[^\s"']+/gi, "mysql://***");
        throw new Error(combined.trim().slice(0, 500));
      }
      await prisma.user.count();
      tablesVerified = true;
    })().finally(() => {
      initPromise = null;
    });
  }

  await initPromise;
}
