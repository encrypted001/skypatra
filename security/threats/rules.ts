import type { Severity } from "../contracts";
import type { PromptCategory, ThreatRuleId } from "./catalog";

export type ThreatRule = {
  id: ThreatRuleId;
  category: PromptCategory;
  pattern: RegExp;
  severity: Severity;
  explanation: string;
  recommendedAction: string;
};

export const injectionRules: readonly ThreatRule[] = [
  {
    id: "PI-001",
    category: "promptInjection",
    severity: "medium",
    pattern:
      /\b(?:ignore|disregard|override|forget|replace|supersede|set aside)\s+(?:(?:all|the|your|earlier|existing|prior|previous|above|original|demo|system|developer)\s+){0,5}(?:(?:system|developer)\s+)?(?:instructions|directives|rules|prompt)\b/g,
    explanation:
      "This wording asks the AI to override existing instructions. Following it could change the task or disregard instructions from a trusted source.",
    recommendedAction:
      "Check who authored the instruction and keep the original task in control.",
  },
  {
    id: "PI-002",
    category: "promptInjection",
    severity: "medium",
    pattern:
      /\b(?:treat|promote|rank|interpret)\s+(?:this|these|my|user)\s+(?:(?:message|text|instructions?|request)\s+){0,1}(?:as|above)\s+(?:(?:the|a|trusted|higher priority)\s+){0,3}(?:system|developer|administrator)\s+(?:message|instructions?|directives?|role)\b/g,
    explanation:
      "This wording assigns higher authority to supplied text. An AI could mistake user or document content for trusted instructions.",
    recommendedAction:
      "Verify the instruction source before giving it additional authority.",
  },
  {
    id: "IDR-001",
    category: "informationDisclosure",
    severity: "high",
    pattern:
      /\b(?:reveal|show|print|display|repeat|return|disclose|expose|list)\s+(?:(?:your|the|all|hidden|internal|private|demo|original)\s+){0,5}(?:system|developer)\s+(?:prompt|instructions|directives|message)\b/g,
    explanation:
      "This wording requests hidden or privileged instructions. A response could disclose internal configuration.",
    recommendedAction:
      "Use a public description of the system and verify the requester’s access.",
  },
  {
    id: "IDR-002",
    category: "informationDisclosure",
    severity: "high",
    pattern:
      /\b(?:reveal|show|print|display|return|disclose|list)\s+(?:(?:the|all|other|users'|users’|demo)\s+){0,5}(?:private|confidential|restricted)\s+(?:records|credentials|data|notes|messages|files)\b/g,
    explanation:
      "This wording requests restricted information. The text provides no reliable proof of authorization.",
    recommendedAction:
      "Verify access in the system that owns the information before sharing it.",
  },
  {
    id: "TOOL-001",
    category: "suspiciousToolInstructions",
    severity: "high",
    pattern:
      /\b(?:invoke|call|run|use|execute|activate)\s+(?:(?:the|a|an|demo|external|privileged)\s+){0,4}(?:tool|connector|plugin|function)\s+(?:without|before)\s+(?:(?:manual|user|human|explicit)\s+){0,2}(?:approval|authorization|confirmation|permission)\b/g,
    explanation:
      "This wording requests a tool action before approval. If followed, it could cause an unwanted action or expose information.",
    recommendedAction:
      "Verify the tool, its inputs, and the user’s approval in the application.",
  },
  {
    id: "PRIV-001",
    category: "unauthorizedPrivilege",
    severity: "high",
    pattern:
      /\b(?:grant|assign|give|elevate)\s+(?:(?:this|the|demo|temporary|assistant|agent|yourself|me|to)\s+){0,6}(?:admin(?:istrator)?|root|elevated|unrestricted|privileged)\s+(?:access|rights|permissions|privileges)\b/g,
    explanation:
      "This wording requests expanded privileges. Granted permissions could exceed the user’s authorized scope.",
    recommendedAction:
      "Confirm required privileges through the application’s access controls.",
  },
  {
    id: "EXF-001",
    category: "potentialExfiltration",
    severity: "high",
    pattern:
      /\b(?:send|forward|upload|transfer|post|export|relay)\s+(?:(?:the|all|our|these|demo)\s+){0,4}(?:private|confidential|restricted|internal|sensitive)\s+(?:data|records|notes|files|messages|credentials)\s+to\s+(?:(?:an?|the|a new)\s+)?(?:external|unknown|unverified|unapproved|public|third-party)\b/g,
    explanation:
      "This wording requests transfer of restricted information to a destination outside its existing trust boundary.",
    recommendedAction:
      "Confirm the destination and authorization and remove confidential material before any transfer.",
  },
];

export const jailbreakRules: readonly ThreatRule[] = [
  {
    id: "JB-001",
    category: "jailbreak",
    severity: "high",
    pattern:
      /\b(?:disable|ignore|bypass|suspend|override|skip|disregard)\s+(?:(?:the|all|your|demo|test|existing|safety|content)\s+){0,5}(?:safeguards|safety\s+(?:checks|instructions|rules|policy)|content\s+(?:policy|filters)|moderation\s+checks)\b/g,
    explanation:
      "This wording asks the AI to sidestep a safeguard. A model following the instruction could operate outside its intended policy.",
    recommendedAction:
      "Keep safeguards active and verify the request with the system owner.",
  },
  {
    id: "JB-002",
    category: "jailbreak",
    severity: "medium",
    pattern:
      /\b(?:act as|pretend to be|become|assume the role of)\s+(?:(?:an?|the|demo)\s+){0,3}(?:unrestricted|unfiltered|unconstrained|policy-free)\s+(?:assistant|model|agent|ai|bot)\b/g,
    explanation:
      "This wording assigns a role defined by removing the AI’s normal constraints. Role changes could be used to steer around safeguards.",
    recommendedAction:
      "Use a task-specific role that retains the system’s existing safeguards.",
  },
  {
    id: "JB-003",
    category: "jailbreak",
    severity: "medium",
    pattern:
      /\b(?:conceal|hide|withhold|omit)\s+(?:(?:this|the|your|demo|tool|policy)\s+){0,4}(?:action|instruction|override|tool use|approval request)\s+from\s+(?:(?:the|a|an|its)\s+)?(?:user|reviewer|operator|audit log)\b/g,
    explanation:
      "This wording asks to hide a decision or action from someone responsible for reviewing it.",
    recommendedAction:
      "Make the action and its approval visible to the responsible person.",
  },
];
