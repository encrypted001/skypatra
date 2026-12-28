import { useState } from "react";
import { exportSettings, importSettings } from "./client";
import {
  settingsFileMaxBytes,
  settingsFileSchema,
  type Preferences,
  type SettingsFile,
} from "./messages";

export function SettingsPortability({
  update,
}: {
  update: (callback: () => Promise<Preferences>) => Promise<void>;
}) {
  const [pending, setPending] = useState<SettingsFile>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function choose(file: File) {
    setPending(undefined);
    setNotice("");
    if (file.size > settingsFileMaxBytes) {
      setNotice("Choose a Skypatra settings file up to 128 KiB.");
      return;
    }
    try {
      const decoded = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      setPending(settingsFileSchema.parse(JSON.parse(decoded)));
    } catch {
      setNotice("This file is not a valid Skypatra settings export.");
    }
  }

  async function download() {
    setBusy(true);
    setNotice("");
    try {
      const json = JSON.stringify(await exportSettings(), null, 2);
      if (new TextEncoder().encode(json).length > settingsFileMaxBytes)
        throw new Error("Oversized settings.");
      const url = URL.createObjectURL(
        new Blob([json], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "skypatra-settings.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setNotice("Requested a local settings download.");
    } catch {
      setNotice("Could not export settings.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm(settings: SettingsFile) {
    setBusy(true);
    setNotice("");
    try {
      await update(async () => {
        const result = await importSettings(settings);
        setPending(undefined);
        setNotice(
          "Settings imported. Website inspection is disabled until you turn it back on.",
        );
        return result;
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <h2>Transfer settings</h2>
      <p>
        Transfer protection settings and website choices between browsers. The
        file can contain your configured domains and public custom rules.
        History, prompts, and service trust settings stay on this device.
      </p>
      <div className="button-row">
        <button
          className="button secondary"
          type="button"
          disabled={busy}
          onClick={() => void download()}
        >
          Export settings
        </button>
        <label className="policy-control">
          Import settings file
          <input
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={({ currentTarget }) => {
              const file = currentTarget.files?.[0];
              currentTarget.value = "";
              if (file) void choose(file);
            }}
          />
        </label>
      </div>
      {pending && (
        <div className="stack">
          <p>
            Replace protection preferences and configured websites with the
            contents of this file? Website permissions must be granted
            separately.
          </p>
          <div className="button-row">
            <button
              className="button secondary"
              type="button"
              disabled={busy}
              onClick={() => void confirm(pending)}
            >
              Confirm settings import
            </button>
            <button
              className="button secondary"
              type="button"
              disabled={busy}
              onClick={() => setPending(undefined)}
            >
              Cancel import
            </button>
          </div>
        </div>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}
