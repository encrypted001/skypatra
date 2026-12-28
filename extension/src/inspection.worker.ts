import { inspect } from "../../security";
import { inspectMessageSchema } from "./messages";
import type { Inspection } from "../../security/contracts";

export type WorkerResult =
  { ok: true; result: Inspection; elapsedMs: number } | { ok: false };

self.addEventListener("message", (event: MessageEvent<unknown>) => {
  const parsed = inspectMessageSchema.safeParse(event.data);
  let response: WorkerResult = { ok: false };
  if (parsed.success) {
    try {
      const started = performance.now();
      const result = inspect(
        parsed.data.text,
        parsed.data.policy,
        parsed.data.reviewedOccurrences,
      );
      response = { ok: true, result, elapsedMs: performance.now() - started };
    } catch {
      // Inspection errors must never echo untrusted text.
    }
  }
  self.postMessage(response);
});
