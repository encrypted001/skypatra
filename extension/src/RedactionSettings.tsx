import { useState, type FormEvent } from "react";
import {
  categories,
  categoryDetails,
  dataTypeLabel,
  dataTypes,
  ruleIds,
  ruleLabels,
} from "../../security/categories";
import type { Policy } from "../../security/contracts";
import {
  actions,
  conditionSchema,
  confidences,
  MAX_POLICY_RULES,
  policySeverities,
  selectors,
  type Strategy,
} from "../../security/policy";
import { changeProtection } from "./client";
import type { Preferences } from "./messages";

export const strategyLabels: Record<Strategy, string> = {
  full: "Full redaction",
  partial: "Partial masking",
  category: "Category placeholders",
  consistent: "Consistent placeholders",
};

const fields = [
  {
    field: "category",
    title: "Detection category",
    options: categories.map(
      (value) => [value, categoryDetails[value][1]] as const,
    ),
  },
  {
    field: "sensitiveDataType",
    title: "Secret or data type",
    options: dataTypes.map((value) => [value, dataTypeLabel(value)] as const),
  },
  {
    field: "severity",
    title: "Severity",
    options: policySeverities.map((value) => [value, value] as const),
  },
  {
    field: "confidence",
    title: "Rule confidence",
    options: confidences.map((value) => [value, value] as const),
  },
  {
    field: "ruleId",
    title: "Detection rule",
    options: ruleIds.map((value) => [value, ruleLabels[value]] as const),
  },
] as const;

export function RedactionSettings({
  policy,
  disabled,
  update,
}: {
  policy: Policy;
  disabled: boolean;
  update: (task: () => Promise<Preferences>) => Promise<void>;
}) {
  const [notice, setNotice] = useState("");

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const input = {
      action: values.get("action"),
      ...Object.fromEntries(
        selectors.flatMap((key) => {
          const value = values.get(key);
          return value ? [[key, value]] : [];
        }),
      ),
    };
    const parsed = conditionSchema.safeParse(input);
    if (!parsed.success) {
      setNotice(
        "Choose at least one filter. Allow requires both a detection rule and a data type.",
      );
      return;
    }
    setNotice("");
    void update(() => changeProtection({ kind: "add", value: parsed.data }));
  }

  return (
    <div className="links-panel">
      <fieldset className="policy-fieldset">
        <legend>Redaction settings</legend>
        <label className="policy-control">
          Default redaction strategy
          <select
            disabled={disabled}
            value={policy.strategy}
            onChange={(event) => {
              const value = event.target.value as Strategy;
              void update(() => changeProtection({ kind: "strategy", value }));
            }}
          >
            {Object.entries(strategyLabels).map(([value, title]) => (
              <option key={value} value={value}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <p>
          Partial masking can retain four payment-card digits or a common email
          suffix. Technical credentials are fully masked.
        </p>
        <label className="policy-checkbox">
          <input
            type="checkbox"
            checked={policy.entropy.enabled}
            disabled={disabled}
            onChange={(event) => {
              const enabled = event.target.checked;
              void update(() =>
                changeProtection({ kind: "entropy", value: { enabled } }),
              );
            }}
          />{" "}
          Contextual entropy
        </label>
        <div className="policy-settings-grid">
          {(
            [
              ["minLength", "Shortest token", [12, 16, 20, 24, 32, 48, 64]],
              ["maxLength", "Longest token", [64, 96, 128, 192, 256]],
              [
                "minBits",
                "Minimum bits per character",
                [2.5, 3, 3.5, 3.7, 4, 4.5, 5, 5.5, 6],
              ],
            ] as const
          ).map(([field, label, options]) => (
            <label className="policy-control" key={field}>
              {label}
              <select
                value={policy.entropy[field]}
                disabled={disabled || !policy.entropy.enabled}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  void update(() =>
                    changeProtection({
                      kind: "entropy",
                      value: { [field]: value },
                    }),
                  );
                }}
              >
                {[...new Set([...options, policy.entropy[field]])]
                  .sort((a, b) => a - b)
                  .map((value) => (
                    <option key={value}>{value}</option>
                  ))}
              </select>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="policy-fieldset">
        <legend>Policy actions</legend>
        <p>
          The most specific matching rule applies. The first saved rule wins
          ties. Warn leaves text visible and blocks copy. Review required masks
          the value and asks for confirmation before copy.
        </p>
        <form className="links-panel" onSubmit={add}>
          <div className="policy-settings-grid">
            <label className="policy-control">
              Policy action
              <select name="action" defaultValue="REDACT" disabled={disabled}>
                {actions.map((action) => (
                  <option key={action} value={action}>
                    {action.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            {fields.map(({ field, title, options }) => (
              <label className="policy-control" key={field}>
                {title}
                <select name={field} disabled={disabled}>
                  <option value="">Any</option>
                  {options.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <button
            className="button secondary"
            type="submit"
            disabled={disabled || policy.actionRules.length >= MAX_POLICY_RULES}
          >
            Add policy rule
          </button>
          {notice && <p role="alert">{notice}</p>}
        </form>
        <ul className="stack">
          {policy.actionRules.map((rule, index) => (
            <li className="section-top controls" key={index}>
              <span>
                <strong>{rule.action.replaceAll("_", " ")}</strong>{" "}
                {fields
                  .map(
                    ({ field, options }) =>
                      options.find(([value]) => value === rule[field])?.[1],
                  )
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <button
                className="button secondary"
                type="button"
                aria-label={`Remove policy rule ${index + 1}`}
                disabled={disabled}
                onClick={() =>
                  void update(() =>
                    changeProtection({ kind: "remove", index, expected: rule }),
                  )
                }
              >
                Remove rule
              </button>
            </li>
          ))}
        </ul>
      </fieldset>
    </div>
  );
}
