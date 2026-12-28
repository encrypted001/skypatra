import { useState } from "react";
import {
  categories,
  categoryDetails,
  domainLabels,
  domains,
  ruleIds,
  ruleLabels,
  type RuleId,
} from "../../security/categories";
import {
  severities,
  type Policy,
  type Severity,
} from "../../security/contracts";
import { excludeRule, setCategory, setInputLimit, setSeverity } from "./client";
import { ThreatSettings } from "./ThreatSettings";
import { RedactionSettings } from "./RedactionSettings";
import type { Preferences } from "./messages";

export function PolicyPanel({
  policy,
  saving,
  update,
}: {
  policy: Policy;
  saving: boolean;
  update: (task: () => Promise<Preferences>) => Promise<void>;
}) {
  const [selected, setSelected] = useState<RuleId | "">("");
  const limits = [
    ...new Set([1_024, 4_096, 8_192, 16_384, 32_768, policy.maxInputLength]),
  ].sort((a, b) => a - b);

  return (
    <div className="links-panel">
      <div className="section-top">
        <p>
          Choose which data types Skypatra.ai inspects and how each type is
          rated.
        </p>
        <span className="chip">Ruleset {policy.ruleset.version}</span>
      </div>
      <label className="policy-control">
        Maximum input size
        <select
          value={policy.maxInputLength}
          disabled={saving}
          onChange={(event) => {
            const value = Number(event.target.value);
            void update(() => setInputLimit(value));
          }}
        >
          {limits.map((limit) => (
            <option key={limit} value={limit}>
              {limit.toLocaleString()} characters
            </option>
          ))}
        </select>
      </label>
      <ThreatSettings policy={policy} saving={saving} update={update} />
      <RedactionSettings policy={policy} disabled={saving} update={update} />
      {domains.map((domain) => (
        <fieldset key={domain} className="policy-fieldset">
          <legend>{domainLabels[domain]}</legend>
          {categories
            .filter((category) => categoryDetails[category][0] === domain)
            .map((category) => {
              const [, title, detail] = categoryDetails[category];
              return (
                <div key={category} className="policy-row">
                  <label className="policy-checkbox">
                    <input
                      type="checkbox"
                      aria-label={title}
                      disabled={saving}
                      checked={policy.enabledCategories.includes(category)}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        void update(() => setCategory(category, checked));
                      }}
                    />
                    <span>
                      <strong>{title}</strong>
                      <small>{detail}</small>
                    </span>
                  </label>
                  <select
                    aria-label={`Severity for ${title}`}
                    value={policy.severityOverrides[category] ?? "default"}
                    disabled={saving}
                    onChange={(event) => {
                      const value = event.target.value as Severity | "default";
                      void update(() => setSeverity(category, value));
                    }}
                  >
                    <option value="default">Rule default</option>
                    {severities.map((severity) => (
                      <option key={severity} value={severity}>
                        {severity}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
        </fieldset>
      ))}
      <fieldset className="policy-fieldset">
        <legend>Rule exclusions</legend>
        <p>
          Excluded rules do not produce findings or redact values. Other enabled
          rules can still match them.
        </p>
        <form
          className="button-row"
          onSubmit={(event) => {
            event.preventDefault();
            if (selected && !saving) {
              const rule = selected;
              void update(() => excludeRule(rule, true));
              setSelected("");
            }
          }}
        >
          <select
            aria-label="Select a rule to exclude"
            value={selected}
            disabled={saving}
            onChange={(event) => setSelected(event.target.value as RuleId | "")}
          >
            <option value="">Choose a rule</option>
            {ruleIds
              .filter((id) => !policy.excludedRules.includes(id))
              .map((id) => (
                <option key={id} value={id}>
                  {ruleLabels[id]}
                </option>
              ))}
          </select>
          <button
            className="button secondary"
            type="submit"
            disabled={!selected || saving}
          >
            Exclude rule
          </button>
        </form>
        <ul className="stack">
          {policy.excludedRules.map((id) => (
            <li className="section-top controls" key={id}>
              <span>{ruleLabels[id]}</span>
              <button
                className="button secondary"
                type="button"
                disabled={saving}
                aria-label={`Restore ${ruleLabels[id]}`}
                onClick={() => void update(() => excludeRule(id, false))}
              >
                Restore rule
              </button>
            </li>
          ))}
        </ul>
      </fieldset>
    </div>
  );
}
