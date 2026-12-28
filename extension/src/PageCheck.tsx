import { useEffect, useRef, useState } from "react";
import { evidence, inspectPage, type PageReport } from "./pageSignals";
import { webext } from "./webext";
import {
  canonicalHostname,
  scoreSite,
  shouldWarnSite,
  suggestUrlReview,
  urlSignals,
} from "../../security/siteRisk";
import { activeEntries } from "./siteDatabase";
import { siteCommand } from "./client";

export function PageCheck() {
  const [report, setReport] = useState<
    PageReport & {
      risk: ReturnType<typeof scoreSite>;
      warning: boolean;
      review: boolean;
      match?: string;
      source?: string;
    }
  >();
  const [feedback, setFeedback] = useState("");
  const [blocked, setBlocked] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const activeTab = useRef<number | undefined>(undefined);

  useEffect(() => {
    function reset() {
      revision.current++;
      activeTab.current = undefined;
      setReport(undefined);
      setBlocked("");
      setFailed(false);
      setBusy(false);
    }
    function changed(id: number, change: { url?: string; status?: string }) {
      if (
        id === activeTab.current &&
        (change.url || change.status === "loading")
      )
        reset();
    }
    webext.tabs.onActivated.addListener(reset);
    webext.tabs.onUpdated.addListener(changed);
    webext.tabs.onRemoved.addListener(reset);
    void webext.tabs
      .query({ active: true, currentWindow: true })
      .then(([tab]) => {
        if (tab?.id !== undefined)
          return webext.action.getBadgeText({ tabId: tab.id }).then((value) => {
            if (/^\d+$/.test(value)) setBlocked(value);
          });
      })
      .catch(() => {});
    return () => {
      revision.current++;
      webext.tabs.onActivated.removeListener(reset);
      webext.tabs.onUpdated.removeListener(changed);
      webext.tabs.onRemoved.removeListener(reset);
    };
  }, []);

  async function check() {
    const current = ++revision.current;
    setBusy(true);
    setFeedback("");
    setReport(undefined);
    setFailed(false);
    try {
      const [tab] = await webext.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (current !== revision.current) return;
      if (tab?.id === undefined || !/^https?:\/\//u.test(tab.url ?? ""))
        throw new Error("Unavailable tab");
      activeTab.current = tab.id;
      const [frame] = await webext.scripting.executeScript({
        target: { tabId: tab.id, frameIds: [0] },
        world: "ISOLATED",
        func: inspectPage,
      });
      const result = frame?.result;
      if (
        !result ||
        typeof result.limited !== "boolean" ||
        !Array.isArray(result.signals) ||
        result.signals.length > Object.keys(evidence).length ||
        !result.signals.every((key) => Object.hasOwn(evidence, key))
      )
        throw new Error("Invalid page report");
      const state = await siteCommand({ type: "site.status" });
      if (current !== revision.current) return;
      const url = new URL(tab.url!);
      const host = canonicalHostname(url);
      const match = activeEntries(state).get(host);
      const signals = [...result.signals, ...urlSignals(url)];
      if (match) signals.push("listed");
      const trusted = state.trusted.includes(host);
      const risk = scoreSite(signals, trusted);
      const warning = shouldWarnSite(risk, state.threshold);
      setReport({
        ...result,
        signals: risk.points.map((p) => p.key),
        risk,
        warning,
        review: !trusted && !warning && suggestUrlReview(signals),
        match,
        source: state.current?.source,
      });
      if (signals.length)
        void siteCommand({
          type: "site.record",
          signals,
          score: risk.score,
          feedback: false,
        }).catch(() => {});
    } catch {
      if (current === revision.current) setFailed(true);
    } finally {
      if (current === revision.current) setBusy(false);
    }
  }

  return (
    <section className="card stack" aria-label="Page security">
      <button className="button secondary" disabled={busy} onClick={check}>
        {busy ? "Checking page…" : "Check current page"}
      </button>
      <p>
        Check links, forms and scripts locally. Field values stay on the page.
      </p>
      {blocked && <p>Blocked navigations in this tab {blocked}</p>}
      <a href="./index.html#sites" target="_blank" rel="noopener noreferrer">
        Website intelligence
      </a>
      {failed && (
        <p role="alert">
          Open the toolbar popup on a regular web page and try again.
        </p>
      )}
      {report && (
        <div role="status">
          <h2>
            {report.risk.score}/100 · {report.risk.level}
          </h2>
          <p>{report.risk.confidence}</p>
          {report.review && (
            <p>
              Review the address carefully. A local model flagged a possible
              brand lookalike.
            </p>
          )}
          {report.match && (
            <p>
              Listed as {report.match} by {report.source}. Verify the source
              before proceeding.
            </p>
          )}
          {report.warning && (
            <p role="alert">
              Pause before signing in, paying or downloading. Verify the
              destination independently.
            </p>
          )}
          <strong>
            {report.signals.length
              ? "Suspicious indicators"
              : "No indicators found"}
          </strong>
          {report.signals.length > 0 && (
            <ul>
              {report.risk.points.map(({ key, points }) => (
                <li key={key}>
                  +{points} · {evidence[key]}
                </li>
              ))}
            </ul>
          )}
          {report.limited && <p>Only part of this page was checked.</p>}
          <p>These checks cannot confirm whether a site is safe.</p>
          {report.signals.length > 0 && (
            <button
              className="button secondary"
              disabled={!!feedback}
              onClick={() => {
                setFeedback("Saving locally");
                void siteCommand({
                  type: "site.record",
                  signals: report.signals,
                  score: report.risk.score,
                  feedback: true,
                }).then(
                  () => setFeedback("Saved locally"),
                  () => setFeedback("Could not save"),
                );
              }}
            >
              Report false positive locally
            </button>
          )}
          {feedback && <p>{feedback}</p>}
        </div>
      )}
    </section>
  );
}
