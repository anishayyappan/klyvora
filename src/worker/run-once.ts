import { processBatch } from "./process-jobs";
import { prisma } from "../lib/prisma";

async function main() {
  const res = await processBatch(50);
  console.log("[klyvora-worker:once]", JSON.stringify(res));
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error("[klyvora-worker:once] fatal:", err);
  process.exit(1);
});
