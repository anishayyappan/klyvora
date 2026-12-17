import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

function getStorageRoot(): string {
  const configured = process.env.STORAGE_DIR || "./storage";
  return path.resolve(process.cwd(), configured);
}

export async function saveWorkspaceAsset(params: {
  workspaceId: string;
  fileName: string;
  buffer: Buffer;
  subDir?: string;
}): Promise<{ storagePath: string; publicUrl: string }> {
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const uniqueName = `${crypto.randomBytes(6).toString("hex")}-${safeName}`;
  const relDir = path.join(params.workspaceId, params.subDir ?? "assets");
  const absDir = path.join(getStorageRoot(), relDir);

  await fs.mkdir(absDir, { recursive: true });
  const absPath = path.join(absDir, uniqueName);
  await fs.writeFile(absPath, params.buffer);

  const relPath = path.join(relDir, uniqueName).replace(/\\/g, "/");
  return {
    storagePath: relPath,
    publicUrl: `/api/assets/${relPath}`,
  };
}

export async function readWorkspaceAsset(relativePath: string): Promise<Buffer | null> {
  const root = getStorageRoot();
  const resolved = path.resolve(root, relativePath);
  if (!resolved.startsWith(root)) {
    throw new Error("Path traversal detected");
  }
  try {
    return await fs.readFile(resolved);
  } catch {
    return null;
  }
}
