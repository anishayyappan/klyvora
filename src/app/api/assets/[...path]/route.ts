import { NextRequest, NextResponse } from "next/server";
import { readWorkspaceAsset } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: segments } = await params;
    const relPath = segments.join("/");
    const buffer = await readWorkspaceAsset(relPath);
    if (!buffer) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const ext = relPath.split(".").pop()?.toLowerCase() || "";
    const mime =
      ext === "png"
        ? "image/png"
        : ext === "jpg" || ext === "jpeg"
        ? "image/jpeg"
        : ext === "webp"
        ? "image/webp"
        : ext === "svg"
        ? "image/svg+xml"
        : "application/octet-stream";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Invalid asset path" }, { status: 400 });
  }
}
