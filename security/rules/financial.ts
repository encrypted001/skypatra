import { ibanMod97, luhn } from "../checksums";
import { digitsOnly } from "../formats";
import { capture, checksum, format, suspected, type Rule } from "./types";

const bankLabel =
  /\b(?:bank[ _-]+account|(?:beneficiary|savings|current)[ _-]+account|a\/c|account[ _-]*(?:number|no\.?))(?:[ _-]*(?:number|no\.?))?[ \t:#="']*$/i;
const cardLabel =
  /\b(?:(credit|debit)[ _-]+card|payment[ _-]+card|card)(?:[ _-]+(?:number|no\.?))?[ \t:#="']*$/i;
const ibanFormats: Readonly<Record<string, readonly [number, RegExp]>> = {
  AE: [23, /^\d{19}$/],
  BE: [16, /^\d{12}$/],
  CH: [21, /^\d{5}[A-Z0-9]{12}$/],
  DE: [22, /^\d{18}$/],
  ES: [24, /^\d{20}$/],
  FR: [27, /^\d{10}[A-Z0-9]{11}\d{2}$/],
  GB: [22, /^[A-Z]{4}\d{14}$/],
  IT: [27, /^[A-Z]\d{10}[A-Z0-9]{12}$/],
  NL: [18, /^[A-Z]{4}\d{10}$/],
};

const upiHandles = new Set([
  "upi",
  "ybl",
  "ibl",
  "axl",
  "paytm",
  "okaxis",
  "okhdfcbank",
  "okicici",
  "oksbi",
  "apl",
  "sbi",
  "icici",
]);
const ibanPrefix = /(?<![\p{L}\p{N}_])([A-Z]{2})[0-9]{2}/giu;

function* ibans(text: string) {
  for (const prefix of text.matchAll(ibanPrefix)) {
    const country = prefix[1]?.toUpperCase() ?? "";
    const entry = ibanFormats[country];
    if (!entry) continue;
    const [length, formatBban] = entry;
    const start = prefix.index;
    let end = start + 4;
    let compact = prefix[0].toUpperCase();
    while (compact.length < length) {
      if (compact.length % 4 === 0 && text[end] === " ") end++;
      const char = text[end];
      if (!char || !/^[A-Z0-9]$/i.test(char)) break;
      compact += char.toUpperCase();
      end++;
    }
    if (
      compact.length === length &&
      !/^[\p{L}\p{N}_]/u.test(text.slice(end, end + 2)) &&
      formatBban.test(compact.slice(4)) &&
      ibanMod97(compact)
    )
      yield { start, end };
  }
}

export const financialRules: readonly Rule[] = [
  {
    id: "FIN-001",
    category: "card",
    severity: "high",
    matches: capture(
      /(?<![\p{L}\p{N}_+])(?<!\d[ -])(?<value>\d(?:[ -]?\d){12,18})(?![\p{L}\p{N}_]|[ -]\d)/dgu,
    ),
    assess: (value, ctx) => {
      const digits = digitsOnly(value);
      const labeled = ctx.precededBy(cardLabel);
      const recognized =
        /^(?:4|5[1-5]|3[47]|6(?:011|5|2)|35|30[0-5]|3[68])/.test(digits) ||
        (Number(digits.slice(0, 4)) >= 2221 &&
          Number(digits.slice(0, 4)) <= 2720);
      if (
        ctx.precededBy(bankLabel) ||
        (!labeled &&
          (!recognized || ![13, 14, 15, 16, 19].includes(digits.length))) ||
        /^(\d)\1+$/.test(digits) ||
        !luhn(digits)
      )
        return;
      if (
        ctx.precededBy(
          /\bcredit[ _-]+card(?:[ _-]+(?:number|no\.?))?[ \t:#="']*$/i,
        )
      )
        return { ...checksum, sensitiveDataType: "creditCard" };
      if (
        ctx.precededBy(
          /\bdebit[ _-]+card(?:[ _-]+(?:number|no\.?))?[ \t:#="']*$/i,
        )
      )
        return { ...checksum, sensitiveDataType: "debitCard" };
      return checksum;
    },
    explanation:
      "The candidate passes a Luhn checksum and the length and context checks.",
    action: "Remove the payment card digits from shared text.",
  },
  {
    id: "FIN-002",
    category: "bankAccount",
    severity: "high",
    priority: 2,
    matches: capture(
      /(?<![\p{L}\p{N}_+])(?<!\d[ -])(?<value>\d(?:[ -]?\d){8,17})(?![\p{L}\p{N}_]|[ -]\d)/dgu,
    ),
    assess: (value, ctx) =>
      ctx.precededBy(bankLabel) && !/^(\d)\1+$/.test(digitsOnly(value))
        ? suspected
        : undefined,
    explanation:
      "A bank-account label accompanies a number of plausible Indian account length.",
    action:
      "Remove the account number. Share it only over approved banking channels.",
  },
  {
    id: "FIN-003",
    category: "ifsc",
    severity: "medium",
    matches: capture(
      /(?<![\p{L}\p{N}_])(?<value>[A-Z]{4}0[A-Z0-9]{6})(?![\p{L}\p{N}_])/dgiu,
    ),
    assess: (value, ctx) =>
      value === value.toUpperCase() ||
      ctx.precededBy(/\bifsc(?:[ _-]+code)?[ \t:#=]*$/i)
        ? format
        : undefined,
    explanation:
      "The candidate matches the 11-character Indian bank branch code structure.",
    action: "Review whether branch details belong in the shared content.",
  },
  {
    id: "FIN-004",
    category: "upi",
    severity: "high",
    matches: capture(
      /(?<![\p{L}\p{N}_.+-])(?<value>[a-z0-9][a-z0-9._-]{1,63}@[a-z][a-z0-9]{1,29})(?![\p{L}\p{N}_-]|\.[\p{L}\p{N}_-])/dgiu,
    ),
    assess: (value, ctx) =>
      upiHandles.has(value.split("@")[1]?.toLowerCase() ?? "") ||
      ctx.precededBy(
        /\b(?:upi(?:[ _-]+id)?|vpa|payment[ _-]+address)[ \t:#="']*$/i,
      )
        ? format
        : undefined,
    explanation:
      "The handle structure and payment context or common suffix suggest a UPI address.",
    action: "Remove personal payment addresses from shared text.",
  },
  {
    id: "FIN-005",
    category: "iban",
    severity: "high",
    priority: 3,
    matches: ibans,
    assess: () => checksum,
    explanation:
      "The candidate passes a supported country structure and the IBAN MOD-97 checksum.",
    action: "Remove the IBAN before sharing outside approved payment channels.",
  },
  {
    id: "FIN-006",
    category: "bic",
    severity: "medium",
    matches: capture(
      /\b(?:swift(?:[ /_-]+bic)?|bic)(?:[ _-]+code)?[ \t:#=]*["']?(?<value>[A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)(?![\p{L}\p{N}_-])/dgiu,
    ),
    assess: () => format,
    explanation:
      "A BIC or SWIFT label precedes a value with the expected length and characters.",
    action: "Review whether bank routing details belong in the shared content.",
  },
];
