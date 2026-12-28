import {
  severities,
  type Finding,
  type Policy,
  type Risk,
  type Severity,
} from "./contracts";

export function rank(risk: Risk) {
  return risk === "none" ? -1 : severities.indexOf(risk);
}

export function maxRisk(current: Risk, next: Severity): Severity {
  return current !== "none" && rank(current) > rank(next) ? current : next;
}

export function classify(
  policy: Policy,
  category: Finding["category"],
  inferred: Severity,
) {
  return policy.severityOverrides[category] ?? inferred;
}

export function overallRisk(findings: readonly Finding[]): Risk {
  let risk: Risk = "none";
  let identityEnd = -Infinity;
  let financeEnd = -Infinity;

  for (const finding of findings) {
    risk = maxRisk(risk, finding.severity);
    if (rank(finding.severity) < rank("high")) continue;
    if (
      finding.category === "aadhaar" ||
      finding.category === "ssn" ||
      finding.category === "passport" ||
      finding.category === "pan" ||
      finding.category === "drivingLicence"
    ) {
      if (finding.position.start - financeEnd <= 160) return "critical";
      identityEnd = finding.position.end;
    } else if (finding.domain === "financial") {
      if (finding.position.start - identityEnd <= 160) return "critical";
      financeEnd = finding.position.end;
    }
  }
  return risk;
}

export function riskBand(
  score: number,
): "low" | "moderate" | "elevated" | "high" | "critical" {
  if (score <= 20) return "low";
  if (score <= 40) return "moderate";
  if (score <= 60) return "elevated";
  if (score <= 80) return "high";
  return "critical";
}

export function assessRisk(
  risk: Risk,
  findings: readonly Finding[],
  threats: readonly import("./threats/inspect").ThreatFinding[],
) {
  if (risk === "none")
    return {
      score: 0,
      band: riskBand(0),
      explanation: "No enabled rules matched.",
    };
  const sources = new Set<string>();
  let strongest = 0;
  let confidence = "low";
  let impact = "";
  let highest = -1;
  let strongestSeverity = 0;
  for (const item of [...findings, ...threats]) {
    const data = "domain" in item;
    sources.add(data ? item.sensitiveDataType : item.category);
    const severity = rank(item.severity);
    highest = Math.max(highest, severity);
    const certainty = { low: 0, moderate: 5, high: 10 }[item.confidence];
    const sensitivity = data
      ? item.threatCategory === "credentialExposure" ||
        item.domain === "financial" ||
        item.category === "confidential" ||
        item.category === "sourceCode"
        ? 5
        : 2
      : item.category === "potentialExfiltration" ||
          item.category === "informationDisclosure"
        ? 5
        : 1;
    const base = [1, 21, 61, 81][severity]!;
    const validated = severity === 1 && item.confidence === "high" ? 20 : 0;
    const weight = base + certainty + sensitivity + validated;
    if (weight > strongest) {
      strongest = weight;
      strongestSeverity = severity;
      confidence = item.confidence;
      impact = data
        ? item.threatCategory === "credentialExposure"
          ? "credential exposure"
          : "sensitive data exposure"
        : "suspicious instructions";
    }
  }
  const combined = rank(risk) > highest;
  const transfer =
    findings.length > 0 &&
    threats.some((t) => t.category === "potentialExfiltration");
  const extra = Math.min(12, (sources.size - 1) * 4);
  const score = Math.min(
    100,
    strongest + extra + (combined ? 20 : 0) + (transfer ? 10 : 0),
  );
  const explanation = [
    "Strongest signal is " +
      impact +
      " with " +
      confidence +
      " confidence and " +
      severities[strongestSeverity] +
      " severity (" +
      strongest +
      " points).",
    sources.size > 1
      ? sources.size + " distinct finding types add " + extra + " points."
      : "",
    combined ? "Nearby identity and payment data add 20 points." : "",
    transfer
      ? "A transfer request alongside sensitive data adds 10 points."
      : "",
    score === 100 ? "Score capped at 100." : "",
  ]
    .filter(Boolean)
    .join(" ");
  return { score, band: riskBand(score), explanation };
}
