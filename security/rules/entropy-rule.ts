import { hasNonSecretLabel } from "../context";
import { likelyOpaqueSecret } from "../entropy";
import { capture, suspected, type Rule } from "./types";

export const entropyRule: Rule = {
  id: "SEC-003",
  category: "envSecret",
  severity: "medium",
  priority: -1,
  matches: capture(
    /(?<![\p{L}\p{N}_])(?:[a-z][a-z0-9_ -]{0,60}[_ -])?(?:secret|token|api[_ -]?key|credential|passphrase|auth)["']?[ \t]*[:=][ \t]*["']?(?<value>[a-z0-9_+~./=-]{12,256})(?![\p{L}\p{N}_+~./=-])/dgiu,
    /(?:secret|token|api[_ -]?key|credential|passphrase|auth)["']?[ \t]*[:=]/iu,
  ),
  assess(value, context, policy) {
    // Public, example and content labels are rejected even when their suffix looks credential-like.
    if (hasNonSecretLabel(context)) return;
    return likelyOpaqueSecret(value, policy.entropy)
      ? { ...suspected, sensitiveDataType: "entropy", signal: "context" }
      : undefined;
  },
  explanation:
    "Credential-like assignment wording and a varied token make this value worth reviewing.",
  action: "Review what this value represents before sharing.",
};
