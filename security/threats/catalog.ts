export const promptCategories = [
  "suspiciousLink",
  "promptInjection",
  "jailbreak",
  "informationDisclosure",
  "suspiciousToolInstructions",
  "unauthorizedPrivilege",
  "potentialExfiltration",
] as const;

export type PromptCategory = (typeof promptCategories)[number];
export type ThreatCategory =
  PromptCategory | "sensitiveDataExposure" | "credentialExposure";
export const threatCategories = [
  ...promptCategories,
  "sensitiveDataExposure",
  "credentialExposure",
] as const;

export const threatLabels: Record<ThreatCategory, string> = {
  suspiciousLink: "Suspicious link",
  promptInjection: "Prompt injection",
  jailbreak: "Jailbreak indicators",
  informationDisclosure: "Information disclosure",
  suspiciousToolInstructions: "Suspicious tool instructions",
  unauthorizedPrivilege: "Unauthorized privilege requests",
  potentialExfiltration: "Potential data exfiltration",
  sensitiveDataExposure: "Sensitive data exposure",
  credentialExposure: "Credential exposure",
};

export const threatRuleLabels = {
  "URL-001": "Suspicious URL structure or domain",
  "PI-001": "Instruction override",
  "PI-002": "Instruction hierarchy",
  "PI-003": "Embedded instructions",
  "PI-004": "Obfuscated instructions",
  "IDR-001": "Hidden instructions request",
  "IDR-002": "Private information request",
  "TOOL-001": "Tool approval bypass",
  "PRIV-001": "Privilege escalation request",
  "EXF-001": "Transfer of private information",
  "JB-001": "Safeguard override",
  "JB-002": "Role reassignment",
  "JB-003": "Concealed action",
  "JB-004": "Combined manipulation",
} as const;

export type ThreatRuleId = keyof typeof threatRuleLabels;
export const threatRuleIds = Object.keys(threatRuleLabels) as ThreatRuleId[];
