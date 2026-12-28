import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Clipboard, ScanLine, ShieldCheck, Trash2 } from "lucide-react";
import {
  INSPECTION_TIMEOUT_MS,
  MAX_ALLOWLIST,
  MAX_INPUT_LENGTH,
  type Finding,
  type Policy,
  type ReviewedOccurrence,
} from "../../security/contracts";
import {
  dataTypeLabel,
  domainLabels,
  domains,
} from "../../security/categories";
import { auditInspection } from "./client";
import type { WorkerResult } from "./inspection.worker";
import {
  promptCategories,
  threatLabels,
  threatRuleLabels,
} from "../../security/threats/catalog";
import { RiskBadge } from "./ui";

const validationLabels = {
  suspected: "Suspected match",
  "format-validated": "Format checked",
  "checksum-validated": "Checksum checked",
};

const signalLabels = {
  format: "Format matched",
  context: "Contextually likely secret",
  unverified: "Unverified sensitive value",
};

export default function InspectionPanel({
  policy,
  auditEnabled,
  compact = false,
  onAuditSaved,
}: {
  policy: Policy;
  auditEnabled: boolean;
  compact?: boolean;
  onAuditSaved?: () => void;
}) {
  const [filter, setFilter] = useState("");
  const [text, setText] = useState("");
  const [scan, setScan] = useState<
    Extract<WorkerResult, { ok: true }> & {
      policyKey: string;
      sequence: number;
    }
  >();
  const [reviewed, setReviewed] = useState<ReviewedOccurrence[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const activeWorker = useRef<Worker | undefined>(undefined);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const operation = useRef(0);

  const [acknowledgedScan, setAcknowledgedScan] = useState<number>();
  const policyKey = JSON.stringify(policy);
  const result = scan?.policyKey === policyKey ? scan.result : undefined;
  const review = result?.exportReview;
  const threatReview = result?.threatReview;
  const enabled = !!(
    policy.enabledCategories.length || policy.enabledThreatCategories.length
  );
  const requiresConfirmation = !!(
    review?.retained ||
    review?.required ||
    review?.partial ||
    threatReview?.warned ||
    threatReview?.required ||
    threatReview?.limited
  );
  const copyBlocked =
    !!review?.warned ||
    (requiresConfirmation && acknowledgedScan !== scan?.sequence);
  const tooLong = text.length > policy.maxInputLength;

  function stopWorker() {
    activeWorker.current?.terminate();
    activeWorker.current = undefined;
    clearTimeout(timeout.current);
  }
  useEffect(
    () => () => {
      ++operation.current;
      stopWorker();
    },
    [],
  );

  async function readAttachment(file: File) {
    if (busy || text) return;
    const sequence = ++operation.current;
    setNotice("");
    try {
      if (
        !/\.(?:txt|md|csv|json|log|ts|tsx|js|py|java|c|cpp|rs|go|sql)$/i.test(
          file.name,
        ) ||
        file.size > 32768
      )
        throw new Error();
      const value = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      if (
        !value.trim() ||
        value.length > policy.maxInputLength ||
        value.includes("\0")
      )
        throw new Error();
      if (sequence === operation.current) {
        setText(value);
        setReviewed([]);
        setScan(undefined);
        setNotice("File loaded locally. Select Inspect text to review it.");
      }
    } catch {
      if (sequence === operation.current)
        setNotice(
          "Choose a supported UTF-8 text file within the size and character limits.",
        );
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setFilter("");
    if (!text.trim() || tooLong || busy || !enabled) return;
    const sequence = ++operation.current;
    setBusy(true);
    setScan(undefined);
    setNotice("");
    setCopyStatus("idle");

    const fail = () => {
      stopWorker();
      setBusy(false);
      setNotice("Inspection did not complete. Try again with a smaller input.");
    };

    try {
      const worker = new Worker(
        new URL("./inspection.worker.ts", import.meta.url),
        { type: "module" },
      );
      activeWorker.current = worker;
      timeout.current = setTimeout(fail, INSPECTION_TIMEOUT_MS);
      worker.onmessage = ({ data }: MessageEvent<WorkerResult>) => {
        if (activeWorker.current !== worker) return;
        stopWorker();
        setBusy(false);
        if (!data.ok) return fail();
        setScan({ ...data, policyKey, sequence });
        if (auditEnabled) {
          void auditInspection({
            risk: data.result.risk,
            ruleset: policy.ruleset.version,
            score: data.result.assessment.score,
            matchCount: data.result.matchCount,
            durationMs: Math.round(data.elapsedMs),
            finding: data.result.eventFinding,
            categoryCounts: data.result.categoryCounts,
          })
            .then(onAuditSaved)
            .catch(() => {
              if (operation.current === sequence)
                setNotice(
                  "Inspection completed. The local audit entry could not be saved.",
                );
            });
        }
      };
      worker.onerror = fail;
      worker.onmessageerror = fail;
      worker.postMessage({ text, policy, reviewedOccurrences: reviewed });
    } catch {
      fail();
    }
  }

  function clear() {
    ++operation.current;
    stopWorker();
    setBusy(false);
    setText("");
    setScan(undefined);
    setReviewed([]);
    setNotice("");
    setCopyStatus("idle");
  }

  function allow(finding: Finding) {
    setReviewed((previous) => [
      ...previous.slice(0, MAX_ALLOWLIST - 1),
      {
        category: finding.category,
        position: finding.position,
        ruleId: finding.ruleId,
      },
    ]);
    setScan(undefined);
    setNotice(
      "Allowance added for this text. Run the inspection again to apply it.",
    );
    setCopyStatus("idle");
  }

  async function copy() {
    if (!result || copyBlocked) return;
    const sequence = operation.current;
    try {
      await navigator.clipboard.writeText(result.redactedText);
      if (operation.current === sequence) setCopyStatus("copied");
    } catch {
      if (operation.current === sequence) setCopyStatus("failed");
    }
  }

  return (
    <div
      className={
        compact ? "stack compact-inspection" : "stack inspection-layout"
      }
    >
      <form className="card inspection-form" onSubmit={submit}>
        <div className="section-top">
          <div>
            <label className="panel-heading" htmlFor="inspection-text">
              Text to inspect
            </label>
            <p id="inspection-hint">
              Paste text you want to check before sharing with an AI tool.
            </p>
          </div>
          <span className="chip">
            <ShieldCheck size={15} /> Local processing
          </span>
        </div>
        <textarea
          id="inspection-text"
          placeholder="Paste text here..."
          value={text}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          aria-describedby="inspection-hint"
          aria-invalid={tooLong || undefined}
          disabled={busy}
          onChange={(event) => {
            ++operation.current;
            const value = event.target.value;
            setText(value.length <= MAX_INPUT_LENGTH ? value : "");
            setScan(undefined);
            setReviewed([]);
            setNotice(
              value.length <= MAX_INPUT_LENGTH
                ? ""
                : "Input was rejected because it exceeded the maximum inspection size.",
            );
            setCopyStatus("idle");
          }}
        />
        {!compact && (
          <label className="policy-control">
            Load a UTF-8 text or source file (up to 32 KiB)
            <input
              type="file"
              accept=".txt,.md,.csv,.json,.log,.ts,.tsx,.js,.py,.java,.c,.cpp,.rs,.go,.sql"
              disabled={busy || !!text}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void readAttachment(file);
              }}
            />
          </label>
        )}
        <div className="section-top controls">
          <span className="muted">
            {text.length.toLocaleString()} /{" "}
            {policy.maxInputLength.toLocaleString()} characters
          </span>
          <div className="button-row">
            <button
              className="button secondary"
              type="button"
              disabled={!text && !result && !notice}
              onClick={clear}
            >
              <Trash2 size={16} /> Clear
            </button>
            <button
              className="button primary"
              type="submit"
              disabled={busy || tooLong || !text.trim() || !enabled}
            >
              <ScanLine size={18} /> {busy ? "Inspecting..." : "Inspect text"}
            </button>
          </div>
        </div>
        {tooLong && (
          <p className="notice" role="alert">
            Shorten the text or raise the input limit in Security Policies.
          </p>
        )}
        {!enabled && (
          <p className="notice">
            Enable a detection category in Security Policies to inspect text.
          </p>
        )}
        {reviewed.length > 0 && (
          <div className="section-top controls">
            <span className="muted">
              {reviewed.length} reviewed{" "}
              {reviewed.length === 1 ? "allowance" : "allowances"} for this text
            </span>
            <button
              className="button secondary"
              type="button"
              disabled={busy}
              onClick={() => {
                setReviewed([]);
                setScan(undefined);
                setNotice("");
              }}
            >
              Remove allowances
            </button>
          </div>
        )}
      </form>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <div role="status" className="sr-only">
        {busy
          ? "Inspection running."
          : result
            ? `Inspection complete. ${result.matchCount} detected items.`
            : ""}
      </div>
      {scan && result && (
        <section className="card stack">
          <div className="section-top">
            <div>
              <h2>
                {result.matchCount
                  ? `${result.matchCount.toLocaleString()} detected ${result.matchCount === 1 ? "item" : "items"}`
                  : "No rule matches"}
              </h2>
              <p>
                {result.matchCount
                  ? "Review potential exposure and suspicious instructions."
                  : "Review before sharing. Local rules can miss sensitive data and unsafe instructions."}
              </p>
              <p>
                <strong>
                  {result.assessment.score}/100 · {result.assessment.band} risk
                </strong>{" "}
                {result.assessment.explanation}
              </p>
              <p className="muted">
                Engine time {scan.elapsedMs.toFixed(1)} ms
              </p>
            </div>
            <span>
              Rule severity <RiskBadge risk={result.risk} />
            </span>
          </div>
          {(!!result.matchCount ||
            review?.retained ||
            threatReview?.limited) && (
            <>
              <div className="section-top">
                <div>
                  <label className="panel-heading" htmlFor="redaction">
                    Redacted output
                  </label>
                  <p>
                    Review the output for sensitive data the rules may have
                    missed.
                  </p>
                </div>
                <button
                  className="button secondary"
                  type="button"
                  disabled={copyBlocked}
                  onClick={() => void copy()}
                >
                  {copyStatus === "copied" ? (
                    <Check size={16} />
                  ) : (
                    <Clipboard size={16} />
                  )}
                  {copyStatus === "copied" ? "Copied" : "Copy output"}
                </button>
              </div>
              {(review || requiresConfirmation) && (
                <div className="notice stack" role="status">
                  <span>
                    {review?.warned
                      ? "Warn-only values remain in this preview. Change their policy to redact or review before using Copy output."
                      : threatReview?.warned ||
                          threatReview?.required ||
                          threatReview?.limited
                        ? "Review the instructions before copying. The preview preserves them."
                        : "Review this output before copying. Your policy may retain values or show limited fragments."}
                  </span>
                  {threatReview?.limited && (
                    <p>
                      The normalization limit was reached. Inspect a shorter
                      section for broader coverage.
                    </p>
                  )}
                  {!review?.warned && requiresConfirmation && (
                    <label className="policy-checkbox">
                      <input
                        type="checkbox"
                        checked={acknowledgedScan === scan.sequence}
                        onChange={(event) =>
                          setAcknowledgedScan(
                            event.target.checked ? scan.sequence : undefined,
                          )
                        }
                      />
                      I reviewed this output for copying
                    </label>
                  )}
                </div>
              )}
              <textarea
                id="redaction"
                value={result.redactedText}
                readOnly
                spellCheck={false}
              />
              {!compact && (
                <details className="policy-disclosure">
                  <summary>Compare original input</summary>
                  <textarea
                    aria-label="Original inspection input"
                    value={text}
                    readOnly
                    spellCheck={false}
                  />
                </details>
              )}
              {copyStatus === "failed" && (
                <p className="notice" role="alert">
                  Clipboard access failed. Select and copy the output manually.
                </p>
              )}
              {!!result.findings.length && (
                <p className="muted">
                  Allowing a reviewed value skips identical matches of that type
                  until you edit or clear this text. Other rules may still
                  redact it.
                </p>
              )}
              <label className="policy-control">
                Filter findings
                <select
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                >
                  <option value="">All categories</option>
                  {promptCategories
                    .filter((category) =>
                      result.threatFindings.some(
                        (f) => f.category === category,
                      ),
                    )
                    .map((category) => (
                      <option key={category} value={category}>
                        {threatLabels[category]}
                      </option>
                    ))}
                  {domains
                    .filter((domain) => result.totals[domain])
                    .map((domain) => (
                      <option key={domain} value={domain}>
                        {domain}
                      </option>
                    ))}
                </select>
              </label>
              {promptCategories
                .filter((category) => !filter || category === filter)
                .map((category) => {
                  const findings = result.threatFindings.filter(
                    (finding) => finding.category === category,
                  );
                  if (!findings.length) return null;
                  return (
                    <section className="stack" key={category}>
                      <h3>{threatLabels[category]}</h3>
                      <ul className="findings">
                        {findings.map((finding) => (
                          <li key={finding.id}>
                            <div className="section-top">
                              <strong>
                                {threatRuleLabels[finding.ruleId]}
                              </strong>
                              <RiskBadge risk={finding.severity} />
                            </div>
                            <p>{finding.explanation}</p>
                            <p>{finding.recommendedAction}</p>
                            <div className="finding-detail">
                              <code>{finding.ruleId}</code>
                              <span>{finding.evidence}</span>
                              <span>{finding.confidence} rule confidence</span>
                              <span>
                                Text positions {finding.position.start + 1}–
                                {finding.position.end}
                              </span>
                              <span>
                                {finding.manualReview
                                  ? "Manual review required"
                                  : finding.policyAction}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              {domains
                .filter(
                  (domain) =>
                    result.totals[domain] && (!filter || domain === filter),
                )
                .map((domain) => (
                  <section className="stack" key={domain}>
                    <h3>
                      {domainLabels[domain]}{" "}
                      <span className="chip">{result.totals[domain]}</span>
                    </h3>
                    <ul className="findings">
                      {result.findings
                        .filter((finding) => finding.domain === domain)
                        .map((finding) => (
                          <li key={finding.id}>
                            <div className="section-top">
                              <strong>
                                {dataTypeLabel(finding.sensitiveDataType)}
                              </strong>
                              <RiskBadge risk={finding.severity} />
                            </div>
                            <p>
                              {finding.explanation} {finding.recommendedAction}
                            </p>
                            <div className="finding-detail">
                              <code>{finding.maskedEvidence}</code>
                              <span>
                                {finding.ruleId}
                                {finding.ruleVersion
                                  ? ` v${finding.ruleVersion}`
                                  : ""}
                              </span>
                              <span>{signalLabels[finding.signal]}</span>
                              <span>
                                {finding.policyAction.replaceAll("_", " ")}
                              </span>
                              <span>{finding.confidence} rule confidence</span>
                              <span>
                                {validationLabels[finding.validationStatus]}
                              </span>
                            </div>
                            <button
                              className="button secondary allow-action"
                              type="button"
                              disabled={reviewed.length >= MAX_ALLOWLIST}
                              onClick={() => allow(finding)}
                            >
                              Allow this value
                            </button>
                          </li>
                        ))}
                    </ul>
                  </section>
                ))}
              {result.matchCount >
                result.findings.length + result.threatFindings.length && (
                <p>
                  Showing{" "}
                  {result.findings.length + result.threatFindings.length} items.
                  Policy actions apply to all detected items.
                </p>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
