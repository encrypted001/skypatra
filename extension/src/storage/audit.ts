import {
  auditEventSchema,
  auditSummarySchema,
  type AuditEvent,
  type AuditSummary,
} from "../messages";

export const AUDIT_LIMIT = 200;
const storeName = "events";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("aegrix-audit", 1);
    let blocked = false;
    request.onupgradeneeded = () =>
      request.result.createObjectStore(storeName, {
        keyPath: "id",
        autoIncrement: true,
      });
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) {
        database.close();
        return;
      }
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Audit database blocked."));
    };
    request.onerror = () => reject(new Error("Audit database unavailable."));
  });
}

async function transaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore, setResult: (value: T) => void) => void,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = database.transaction(storeName, mode);
      let result: T;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(new Error("Audit transaction failed."));
      try {
        run(tx.objectStore(storeName), (value) => {
          result = value;
        });
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally {
    database.close();
  }
}

function prune(store: IDBObjectStore, days: number) {
  const cutoff = days ? Date.now() - days * 86400000 : 0;
  const request = store.openCursor();
  request.onsuccess = () => {
    const cursor = request.result;
    if (!cursor) return;
    const row = auditEventSchema.safeParse(cursor.value);
    if (!row.success || row.data.timestamp < cutoff) cursor.delete();
    cursor.continue();
  };
}

export async function recordAudit(summary: AuditSummary, days: number) {
  const event = {
    timestamp: Date.now(),
    summary: auditSummarySchema.parse(summary),
  };
  return transaction<number>("readwrite", (store, setResult) => {
    prune(store, days);
    const added = store.add(event);
    added.onsuccess = () => setResult(Number(added.result));
    const count = store.count();
    count.onsuccess = () => {
      let excess = count.result - AUDIT_LIMIT;
      if (excess <= 0) return;
      const request = store.openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor || excess <= 0) return;
        cursor.delete();
        excess -= 1;
        cursor.continue();
      };
    };
  });
}

export function markAuditOutcome(
  id: number,
  provider: NonNullable<AuditSummary["browser"]>["provider"],
  count: number,
  credentialRedactions: number,
  canceled: boolean,
) {
  return transaction<void>("readwrite", (store) => {
    const request = store.get(id);
    request.onsuccess = () => {
      const parsed = auditEventSchema.safeParse(request.result);
      if (!parsed.success) return;
      const event = parsed.data;
      if (
        event.summary.browser?.provider !== provider ||
        (!canceled && event.summary.browser.redactedCount) ||
        count > event.summary.matchCount ||
        Date.now() - event.timestamp > 120_000
      )
        return;
      store.put({
        ...event,
        summary: {
          ...event.summary,
          browser: {
            ...event.summary.browser,
            ...(canceled
              ? { userCanceled: true }
              : { redactedCount: count, credentialRedactions }),
          },
        },
      });
    };
  });
}

export function listAudit(days: number): Promise<AuditEvent[]> {
  return transaction("readwrite", (store, setResult) => {
    prune(store, days);
    const request = store.getAll(undefined, AUDIT_LIMIT);
    request.onsuccess = () => {
      const results: AuditEvent[] = [];
      for (const row of request.result) {
        const parsed = auditEventSchema.safeParse(row);
        if (
          parsed.success &&
          (!days || parsed.data.timestamp >= Date.now() - days * 86400000)
        )
          results.push(parsed.data);
      }
      setResult(results.reverse());
    };
  });
}

export function clearAudit() {
  return transaction<void>("readwrite", (store) => {
    store.clear();
  });
}
