import { useEffect, useState } from "react";
import { loadAudit } from "./client";
import type { AuditEvent } from "./messages";

export function useAuditHistory(refresh: number) {
  const [events, setEvents] = useState<AuditEvent[]>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    let sequence = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    function attempt(current: number, retry: boolean) {
      void loadAudit().then(
        (rows) => {
          if (active && current === sequence) {
            setEvents(rows);
            setError(false);
          }
        },
        () => {
          if (!active || current !== sequence) return;
          if (retry) {
            retryTimer = setTimeout(() => attempt(current, false), 250);
          } else {
            setError(true);
          }
        },
      );
    }
    function read() {
      clearTimeout(retryTimer);
      setError(false);
      attempt(++sequence, true);
    }
    read();
    window.addEventListener("focus", read);
    return () => {
      active = false;
      clearTimeout(retryTimer);
      window.removeEventListener("focus", read);
    };
  }, [refresh]);
  return { events, error };
}
