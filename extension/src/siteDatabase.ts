import { z } from "zod";
import { publicKeySchema } from "../../security/intelligence";
import { backendEndpointSchema } from "./backend/contracts";
import {
  defaultSiteThreshold,
  hostname,
  normalizeHost,
  type Signal,
  weights,
} from "../../security/siteRisk";

const category = z.enum(["phishing", "malware", "scam"]);
const entry = z.strictObject({ host: hostname, category });
const timestamp = z.number().int().nonnegative().max(8640000000000000);
export const day = 86400000;
const feed = z
  .strictObject({
    version: z.literal(1),
    updated: timestamp,
    expires: timestamp,
    entries: z.array(entry).max(500),
  })
  .refine(
    (value) =>
      value.expires > value.updated && value.expires <= value.updated + 7 * day,
  );
const snapshot = feed.safeExtend({
  source: z.enum(["Local import", "Render operator", "Signed Render snapshot"]),
  received: timestamp,
});
const signal = z.enum(Object.keys(weights) as [Signal, ...Signal[]]);
const event = z.strictObject({
  time: timestamp,
  score: z.number().int().min(0).max(100),
  signals: z.array(signal).max(Object.keys(weights).length),
  feedback: z.boolean(),
});
export const database = z.strictObject({
  signing: z
    .strictObject({
      endpoint: backendEndpointSchema,
      key: publicKeySchema,
    })
    .optional(),
  current: snapshot.optional(),
  previous: snapshot.optional(),
  trusted: z.array(hostname).max(100),
  threshold: z.number().int().min(21).max(100),
  automatic: z.boolean(),
  blocking: z.boolean(),
  pauseUntil: timestamp,
  lastAttempt: timestamp,
  history: z.array(event).max(50),
});
export type Database = z.infer<typeof database>;
export const emptyDatabase: Database = {
  trusted: [],
  threshold: defaultSiteThreshold,
  automatic: false,
  blocking: false,
  pauseUntil: 0,
  lastAttempt: 0,
  history: [],
};
export function restoreDatabase(raw: unknown) {
  const result = database.safeParse(raw);
  if (result.success) {
    const state = result.data;
    if (state.current?.source === "Render operator")
      state.current =
        state.previous?.source === "Local import" ? state.previous : undefined;
    if (state.previous?.source === "Render operator")
      state.previous = undefined;
    if (!state.signing) state.automatic = false;
    return state;
  }
  const previous = snapshot.safeParse((raw as Database | undefined)?.previous);
  return previous.success && previous.data.source === "Local import"
    ? { ...emptyDatabase, current: previous.data }
    : emptyDatabase;
}
export function updateDatabase(
  state: Database,
  raw: unknown,
  source: "Signed Render snapshot" | "Local import",
  now = Date.now(),
) {
  const input = feed
    .safeExtend({
      entries: z
        .array(
          z.strictObject({
            host: z
              .string()
              .max(254)
              .transform((value, ctx) => {
                try {
                  return normalizeHost(value);
                } catch {
                  ctx.addIssue({ code: "custom", message: "Invalid hostname" });
                  return z.NEVER;
                }
              }),
            category,
          }),
        )
        .max(500),
    })
    .parse(raw);
  if (
    (source === "Local import" && input.entries.length === 0) ||
    input.updated > now ||
    input.expires <= now ||
    (state.current && input.updated <= state.current.updated)
  )
    throw Error("Stale or replayed feed");
  const entries = new Map<string, z.infer<typeof entry>>();
  for (const item of input.entries) {
    if (
      entries.has(item.host) &&
      entries.get(item.host)?.category !== item.category
    )
      throw Error("Conflicting categories");
    entries.set(item.host, item);
  }
  return database.parse({
    ...state,
    previous: state.current,
    current: {
      ...input,
      entries: [...entries.values()],
      received: now,
      source,
    },
  });
}
export function activeEntries(state: Database, now = Date.now()) {
  if (
    !state.current ||
    state.current.expires <= now ||
    state.current.updated > now
  )
    return new Map<string, Category>();
  return new Map(
    state.current.entries.map((item) => [item.host, item.category]),
  );
}
type Category = z.infer<typeof category>;

export const siteMessage = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("site.status") }),
  z.strictObject({
    type: z.literal("site.import"),
    json: z.string().max(65536),
  }),
  z.strictObject({ type: z.literal("site.sync") }),
  z.strictObject({
    type: z.literal("site.signing"),
    key: publicKeySchema.nullable(),
  }),
  z.strictObject({
    type: z.literal("site.settings"),
    threshold: database.shape.threshold,
    blocking: z.boolean(),
    automatic: z.boolean(),
    trusted: database.shape.trusted,
  }),
  z.strictObject({ type: z.literal("site.pause"), paused: z.boolean() }),
  z.strictObject({
    type: z.literal("site.record"),
    signals: event.shape.signals,
    score: event.shape.score,
    feedback: z.boolean(),
  }),
  z.strictObject({ type: z.literal("site.clear") }),
]);
export type SiteMessage = z.infer<typeof siteMessage>;
