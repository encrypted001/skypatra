import { z } from "zod";
import { providerFor } from "./catalog";

const hostname =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])$/;

export const customOrigin = z
  .string()
  .max(261)
  .refine((value) => {
    if (!value.startsWith("https://") || providerFor(value)) return false;
    const host = value.slice(8);
    return (
      hostname.test(host) &&
      !/(?:^|\.)(?:local|localhost|internal|onrender\.com)$/.test(host)
    );
  }, "Enter an exact HTTPS hostname for an AI website.");

export function normalizeCustomOrigin(input: string) {
  const value = input.trim().toLowerCase().replace(/\/$/, "");
  return customOrigin.parse(value.includes("://") ? value : "https://" + value);
}
