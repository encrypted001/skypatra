import { z } from "zod";
import { signedUpdateSchema } from "../../../security/intelligence";
import { backendEndpointSchema, backendStatusSchema } from "./contracts";

const healthSchema = z.strictObject({ status: z.literal("ok") });
const rulesSchema = z.strictObject({
  version: backendStatusSchema.shape.ruleset,
});
const maxBytes = 4096;
const serviceStarting = new Set([502, 503, 504]);
const wakeTimeout = 85000;

function waitToRetry(delay: number, signal: AbortSignal) {
  signal.throwIfAborted();
  return new Promise<void>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, delay);
    signal.addEventListener("abort", stop, { once: true });
  });
}

async function getMetadata(
  endpoint: string,
  path:
    | "/health"
    | "/api/v1/rules/version"
    | "/api/v1/status"
    | "/api/v1/reputation"
    | "/api/v1/threats"
    | "/api/v1/rules/signed",
  signal: AbortSignal,
) {
  const limit =
    path === "/api/v1/rules/signed" ||
    path === "/api/v1/threats" ||
    path === "/api/v1/reputation"
      ? 65536
      : maxBytes;
  const request = (attempt: AbortSignal) =>
    fetch(endpoint + path, {
      method: "GET",
      signal: attempt,
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    });
  // Keep each fetch shorter than the Chromium worker's fetch lifetime.
  // Only a pending response or a startup page gets the longer wake budget.
  const canWake = path === "/health" || limit !== maxBytes;
  let response: Response;
  for (let delay = 250; ; delay = Math.min(delay * 2, 8000)) {
    signal.throwIfAborted();
    const attempt = canWake ? AbortSignal.timeout(20000) : signal;
    try {
      response = await request(AbortSignal.any([signal, attempt]));
    } catch (error) {
      signal.throwIfAborted();
      if (!attempt.aborted && (delay > 1000 || !(error instanceof TypeError)))
        throw error;
      await waitToRetry(delay, signal);
      continue;
    }
    const starting =
      serviceStarting.has(response.status) ||
      (response.ok &&
        response.headers.get("content-type")?.startsWith("text/html"));
    if (!starting || (!canWake && delay > 1000)) break;
    await response.body?.cancel();
    await waitToRetry(delay, signal);
  }
  if (path === "/api/v1/reputation" && response.status === 404) {
    await response.body?.cancel();
    return getMetadata(endpoint, "/api/v1/threats", signal);
  }
  if (
    !response.ok ||
    response.headers
      .get("content-type")
      ?.split(";")[0]
      ?.trim()
      .toLowerCase() !== "application/json" ||
    !response.body
  ) {
    await response.body?.cancel();
    throw new Error("Unavailable metadata response.");
  }
  const reader = response.body.getReader();
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    let text = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode()) as unknown;
      size += value.byteLength;
      if (size > limit) throw new Error("Metadata response too large.");
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function fetchThreats(input: string) {
  return getMetadata(
    backendEndpointSchema.parse(input),
    "/api/v1/reputation",
    AbortSignal.timeout(wakeTimeout),
  );
}

export async function checkMetadata(input: string) {
  const endpoint = backendEndpointSchema.parse(input);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), wakeTimeout);
  try {
    healthSchema.parse(
      await getMetadata(endpoint, "/health", controller.signal),
    );
    const [rules, status] = await Promise.all([
      getMetadata(endpoint, "/api/v1/rules/version", controller.signal),
      getMetadata(endpoint, "/api/v1/status", controller.signal),
    ]);
    z.strictObject({
      service: z.literal("aegrix-ai"),
      name: z.enum(["Skypatra.ai", "SkyPatra AI"]),
      version: backendStatusSchema.shape.ruleset,
      mode: z.literal("metadata-only"),
    }).parse(status);
    return { checkedAt: Date.now(), ruleset: rulesSchema.parse(rules).version };
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}

export async function fetchSignedRules(input: string) {
  const endpoint = backendEndpointSchema.parse(input);
  return signedUpdateSchema.parse(
    await getMetadata(
      endpoint,
      "/api/v1/rules/signed",
      AbortSignal.timeout(wakeTimeout),
    ),
  );
}
