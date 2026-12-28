import { z } from "zod";
import bundled from "./ruleset.json";

const domain = z
  .string()
  .max(253)
  .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/);
export const indicatorsSchema = z
  .array(domain)
  .max(64)
  .refine((list) => new Set(list).size === list.length);
export const rulesetSchema = z.strictObject({
  version: z.string().regex(/^(?:0|[1-9]\d{0,5})(?:\.(?:0|[1-9]\d{0,5})){2}$/),
  domains: indicatorsSchema,
  redirectHosts: indicatorsSchema,
  credentialLabels: z.array(z.string().regex(/^[A-Z][A-Z0-9_]{6,63}$/)).max(32),
  instructionPhrases: z.array(z.string().regex(/^[a-z][a-z ]{10,79}$/)).max(32),
});
export const packaged = rulesetSchema.parse(bundled);
export type Ruleset = z.infer<typeof rulesetSchema>;
export const digestSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const publicKeySchema = z.string().regex(/^04[0-9a-f]{128}$/);
const signatureSchema = z.string().regex(/^[0-9a-f]{128}$/);
export const signedUpdateSchema = z.strictObject({
  data: z.string().max(32768),
  digest: digestSchema,
  signature: signatureSchema,
});
export const localUpdateSchema = z.strictObject({
  data: z.string().max(32768),
  digest: digestSchema,
});
export const updateSchema = z.union([signedUpdateSchema, localUpdateSchema]);

const decodeHex = (hex: string) =>
  Uint8Array.from(hex.match(/../g)!, (part) => parseInt(part, 16));

export function importSigningKey(value: unknown) {
  return crypto.subtle.importKey(
    "raw",
    decodeHex(publicKeySchema.parse(value)),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
}

export async function verifyUpdateData(input: unknown, signingKey?: string) {
  const parsed = signingKey
    ? signedUpdateSchema.parse(input)
    : updateSchema.parse(input);
  const { data, digest } = parsed;
  const bytes = new TextEncoder().encode(data);
  if (bytes.length > 32768)
    throw new Error("Signed data exceeds the byte limit.");
  if ("signature" in parsed) {
    const key = await importSigningKey(signingKey);
    const verified = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      decodeHex(signatureSchema.parse(parsed.signature)),
      bytes,
    );
    if (!verified) throw new Error("Untrusted update signature.");
  }
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const actual = Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  if (actual !== digest) throw new Error("Update checksum mismatch.");
  return JSON.parse(data) as unknown;
}

export async function verifyUpdate(
  input: z.infer<typeof updateSchema>,
  current: Ruleset,
  signingKey?: string,
) {
  const next = rulesetSchema.parse(await verifyUpdateData(input, signingKey));
  const before = current.version.split(".").map(Number);
  const difference = next.version
    .split(".")
    .map((part, index) => Number(part) - before[index]!)
    .find((value) => value !== 0);
  if (!difference || difference < 0)
    throw new Error("Expected a newer ruleset.");
  return next;
}
