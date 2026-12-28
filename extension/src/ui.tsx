import { type Risk } from "../../security/contracts";

export function RiskBadge({ risk }: { risk: Risk }) {
  return (
    <span className={`risk-badge ${risk}`}>
      {risk === "none" ? "No matches" : `${risk} risk`}
    </span>
  );
}
