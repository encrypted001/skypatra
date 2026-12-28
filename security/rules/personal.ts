import { verhoeff } from "../checksums";
import { digitsOnly, ipv4, ipv6 } from "../formats";
import { capture, checksum, format, suspected, type Rule } from "./types";

export const personalRules: readonly Rule[] = [
  {
    id: "PII-001",
    category: "email",
    severity: "medium",
    matches: capture(
      /(?<![\p{L}\p{N}_%.+-])(?<value>[\p{L}\p{N}_%.+-]{1,64}@[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?(?:\.[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?){0,8}\.[\p{L}]{2,63})(?![\p{L}\p{N}_-]|\.[\p{L}\p{N}_-])/dgiu,
    ),
    assess: (value) =>
      value.length <= 254 &&
      !value.includes("..") &&
      !value.startsWith(".") &&
      !value.includes(".@")
        ? format
        : undefined,
    explanation: "The address has supported email syntax.",
    action: "Remove the address if you lack consent or it is unnecessary.",
  },
  {
    id: "TEL-001",
    category: "phone",
    severity: "medium",
    matches: capture(
      /(?<![\p{L}\p{N}+])(?<value>(?:\d{5}[ -]\d{5}|(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4}))(?![\p{L}\p{N}]|[ .-]\d)/dgu,
    ),
    assess: (value, ctx) =>
      ctx.precededBy(
        /\b(?:phone|mobile|cell|tel|telephone|call|text me)(?:[ _-]+(?:number|no\.?))?[ \t:#=]*$/i,
      ) && !/^(\d)\1+$/.test(digitsOnly(value))
        ? suspected
        : undefined,
    explanation:
      "Nearby phone wording makes this ten-digit number a phone candidate.",
    action: "Remove the number unless it is needed and authorized for sharing.",
  },
  {
    id: "TEL-002",
    category: "internationalPhone",
    severity: "medium",
    priority: 2,
    matches: capture(
      /(?<![\p{L}\p{N}+])(?<value>\+[1-9]\d{0,2}(?:[ -]?\(\d{2,5}\))?(?:[ .-]?\d){4,14})(?![\p{L}\p{N}]|[ .-]\d)/dgu,
    ),
    assess: (value) => {
      const digits = digitsOnly(value);
      return digits.length >= 8 &&
        digits.length <= 15 &&
        !/^(\d)\1+$/.test(digits)
        ? suspected
        : undefined;
    },
    explanation:
      "The plus prefix and digit count resemble an international phone number.",
    action: "Review the number before sharing. Strip it if it is not needed.",
  },
  {
    id: "ID-001",
    category: "aadhaar",
    severity: "high",
    matches: capture(
      /(?<![\p{L}\p{N}+])(?<value>[2-9](?:\d{11}|\d{3}[ -]\d{4}[ -]\d{4}))(?![\p{L}\p{N}]|[ -]\d)/dgu,
    ),
    assess: (value, ctx) => {
      const digits = digitsOnly(value);
      // A UUID's final group can coincidentally pass the Aadhaar checksum.
      if (
        /^\d{12}$/.test(value) &&
        ctx.precededBy(/\b[\da-f]{8}(?:-[\da-f]{4}){3}-$/i)
      )
        return;
      if (!verhoeff(digits) || /^(\d)\1+$/.test(digits)) return;
      return ctx.precededBy(
        /\b(?:aadhaar|aadhar|uid)(?:[ _-]+(?:number|no\.?))?[ \t:#=]*$/i,
      )
        ? checksum
        : { ...checksum, confidence: "moderate" };
    },
    explanation:
      "The candidate passes the Aadhaar length, leading digit and Verhoeff checks.",
    action:
      "Remove it before sharing, or use an official masked copy where appropriate.",
  },
  {
    id: "ID-002",
    category: "pan",
    severity: "high",
    matches: capture(
      /(?<![\p{L}\p{N}_])(?<value>[A-Z]{3}[ABCFGHLJPT][A-Z][0-9]{4}[A-Z])(?![\p{L}\p{N}_])/dgu,
    ),
    assess: () => format,
    explanation:
      "The candidate matches the Indian PAN character order and holder-type position.",
    action: "Remove tax identifiers from text shared with AI tools.",
  },
  {
    id: "ID-003",
    category: "passport",
    severity: "high",
    priority: 2,
    matches: capture(
      /\bpassport\b(?:[ _-]*(?:number|no\.?|id))?[ \t:#=]*["']?(?<value>[A-Z0-9]{6,12})(?![\p{L}\p{N}_-])/dgiu,
    ),
    assess: (value) =>
      !/\d/.test(value)
        ? undefined
        : /^[A-Z][0-9]{7}$/i.test(value)
          ? format
          : suspected,
    explanation: "A label and identifier shape suggest a passport number.",
    action:
      "Remove the identifier or share it only through an approved secure channel.",
  },
  {
    id: "ID-004",
    category: "drivingLicence",
    severity: "high",
    priority: 2,
    matches: capture(
      /\b(?:driv(?:ing|er(?:['’]s|s)?)?[- _]+licen[cs]e\b|dl[ \t]+(?:number|no\.?))(?:[ _-]*(?:number|no\.?|id))?[ \t:#=]*["']?(?<value>[A-Z]{2}[ -]?\d{2}[ -]?\d{4}[ -]?\d{7}|[A-Z0-9][A-Z0-9-]{5,19})(?![\p{L}\p{N}_-])/dgiu,
    ),
    assess: (value) =>
      !/\d/.test(value)
        ? undefined
        : /^[A-Z]{2}[ -]?\d{2}[ -]?\d{4}[ -]?\d{7}$/i.test(value)
          ? format
          : suspected,
    explanation: "A driving licence label and identifier structure match.",
    action:
      "Remove the identifier from content shared outside authorized channels.",
  },
  {
    id: "ID-005",
    category: "ssn",
    severity: "high",
    matches: capture(
      /(?<![\p{L}\p{N}_-])(?<value>[0-9]{3}-[0-9]{2}-[0-9]{4}|[0-9]{9})(?![\p{L}\p{N}_-])/dgu,
    ),
    assess: (value, ctx) => {
      if (
        !value.includes("-") &&
        !ctx.precededBy(/\b(?:ssn|social security(?: number)?)[ \t:#=]*$/i)
      )
        return;
      const digits = digitsOnly(value);
      const area = Number(digits.slice(0, 3));
      if (
        area === 0 ||
        area === 666 ||
        area >= 900 ||
        digits.slice(3, 5) === "00" ||
        digits.slice(5) === "0000"
      )
        return;
      return { ...format, confidence: "moderate" };
    },
    explanation:
      "The candidate has a supported SSN layout and avoids reserved digit ranges.",
    action:
      "Remove it before sharing. Review whether the recipient needs this identifier.",
  },
  {
    id: "NET-001",
    category: "ip",
    severity: "low",
    matches: capture(
      /(?<![\p{L}\p{N}_.])(?<value>[0-9]{1,3}(?:\.[0-9]{1,3}){3})(?![\p{L}\p{N}_]|\.[0-9])/dgu,
    ),
    assess: (value, ctx) =>
      ipv4(value) &&
      !ctx.precededBy(/\b(?:version|release|build|rev)[ \t:#=]+$/i)
        ? format
        : undefined,
    explanation: "The address matches IPv4 numeric ranges.",
    action: "Review whether this address exposes internal infrastructure.",
  },
  {
    id: "NET-002",
    category: "ip",
    severity: "low",
    matches: capture(
      /(?<![\p{L}\p{N}:])(?=[a-f0-9]{0,4}:)(?<value>[a-f0-9:.]{1,44}[a-f0-9:])(?![\p{L}\p{N}:]|\.[0-9])/dgiu,
    ),
    assess: (value) => (ipv6(value) ? format : undefined),
    explanation: "The address matches a supported IPv6 representation.",
    action: "Review whether this address exposes internal infrastructure.",
  },
];
