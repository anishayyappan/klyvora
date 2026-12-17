import { processBatch } from "./process-jobs";

const POLL_MS = 3000;

async function loop() {
  console.log("[klyvora-worker] started durable job runner");
  while (true) {
    try {
      const res = await processBatch(25);
      if (res.claimed > 0) {
        console.log("[klyvora-worker]", JSON.stringify(res));
      }
    } catch (err) {
      console.error("[klyvora-worker] error:", err);
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

loop();
