import { z } from "zod";

// Render endpoints are explicit origins. Paths, credentials, parameters and ports
// are excluded so the bundled worker controls every HTTP request it makes.
export const backendEndpointSchema = z
  .string()
  .trim()
  .max(180)
  .regex(/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.onrender\.com\/?$/)
  .transform((endpoint) => endpoint.replace(/\/$/, ""));

export const backendStatusSchema = z.strictObject({
  checkedAt: z.number().int().nonnegative(),
  ruleset: z
    .string()
    .max(32)
    .regex(/^\d{1,6}\.\d{1,6}\.\d{1,6}$/),
});

export const backendReplySchema = z.discriminatedUnion("state", [
  z.strictObject({
    state: z.literal("available"),
    status: backendStatusSchema,
  }),
  z.strictObject({
    state: z.enum(["unavailable", "permission", "unconfigured", "cooldown"]),
  }),
]);
