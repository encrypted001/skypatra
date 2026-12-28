import { useState, type FormEvent } from "react";
import { severities, type Policy } from "../../security/contracts";
import { confidences, MAX_POLICY_RULES } from "../../security/policy";
import {
  promptCategories,
  threatLabels,
  threatRuleIds,
  threatRuleLabels,
} from "../../security/threats/catalog";
import {
  promptPolicyActions,
  threatConditionSchema,
} from "../../security/threats/policy";
import { changeProtection } from "./client";
import type { Preferences } from "./messages";

const fields = [
  {
    name: "category",
    label: "Threat category",
    values: promptCategories.map(
      (value) => [value, threatLabels[value]] as const,
    ),
  },
  {
    name: "severity",
    label: "Threat severity",
    values: severities.map((value) => [value, value] as const),
  },
  {
    name: "confidence",
    label: "Threat rule confidence",
    values: confidences.map((value) => [value, value] as const),
  },
  {
    name: "ruleId",
    label: "Threat rule",
    values: threatRuleIds.map(
      (value) => [value, `${value} · ${threatRuleLabels[value]}`] as const,
    ),
  },
] as const;

export function ThreatSettings({
  policy,
  saving,
  update,
}: {
  policy: Policy;
  saving: boolean;
  update: (task: () => Promise<Preferences>) => Promise<void>;
}) {
  const [notice, setNotice] = useState("");

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || policy.threatRules.length >= MAX_POLICY_RULES) return;
    const data = new FormData(event.currentTarget);
    const rule = threatConditionSchema.safeParse({
      action: data.get("action"),
      ...Object.fromEntries(
        fields.flatMap(({ name }) => {
          const value = data.get(name);
          return value ? [[name, value]] : [];
        }),
      ),
    });
    if (!rule.success) {
      setNotice("Choose a selector. Allow requires a specific threat rule.");
      return;
    }
    setNotice("");
    void update(() =>
      changeProtection({ kind: "threat-add", value: rule.data }),
    );
  }

  return (
    <fieldset className="policy-fieldset">
      <legend>AI Threat Protection</legend>
      <p>
        Check the categories to inspect. High and critical findings require
        review. When rules overlap, the strongest matching action applies.
      </p>
      <div className="policy-settings-grid">
        {promptCategories.map((category) => (
          <label className="policy-checkbox" key={category}>
            <input
              type="checkbox"
              checked={policy.enabledThreatCategories.includes(category)}
              disabled={saving}
              onChange={({ target }) => {
                const enabled = target.checked;
                void update(() =>
                  changeProtection({
                    kind: "threat-category",
                    category,
                    enabled,
                  }),
                );
              }}
            />
            {threatLabels[category]}
          </label>
        ))}
      </div>
      <form className="links-panel" onSubmit={add}>
        <div className="policy-settings-grid">
          <label className="policy-control">
            Threat action
            <select name="action" defaultValue="WARN" disabled={saving}>
              {promptPolicyActions.map((action) => (
                <option key={action} value={action}>
                  {action.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
          {fields.map(({ name, label, values }) => (
            <label className="policy-control" key={name}>
              {label}
              <select name={name} aria-label={label} disabled={saving}>
                <option value="">Any</option>
                {values.map(([value, title]) => (
                  <option value={value} key={value}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <button
          className="button secondary"
          type="submit"
          disabled={saving || policy.threatRules.length >= MAX_POLICY_RULES}
        >
          Add threat policy
        </button>
        {notice && <p role="alert">{notice}</p>}
      </form>
      {policy.threatRules.length > 0 && (
        <ul className="stack">
          {policy.threatRules.map((rule, index) => (
            <li className="section-top controls" key={index}>
              <span>
                <strong>{rule.action.replaceAll("_", " ")}</strong>{" "}
                {fields
                  .flatMap(({ name, values }) => {
                    const value = rule[name];
                    return value
                      ? [values.find(([key]) => key === value)?.[1] ?? value]
                      : [];
                  })
                  .join(" · ")}
              </span>
              <button
                type="button"
                className="button secondary"
                disabled={saving}
                onClick={() =>
                  void update(() =>
                    changeProtection({
                      kind: "threat-remove",
                      index,
                      expected: rule,
                    }),
                  )
                }
              >
                Remove threat policy
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
