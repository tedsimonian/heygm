import * as m from "@shared/i18n/messages.generated";
import { SECRETS_STUDIO_OFF_WORDS, type SecretsView } from "@shared/secrets";
import { useId } from "react";
import { GroupedPills } from "../design";
import { ruleWords } from "./IntegrationRule";

/**
 * Both answers side by side, the chosen one lit, with the warning only while
 * Always allowed applies (docs/secrets.md, "Always allowed"). A choice that cannot
 * change now stays in place and says why, so nothing moves while a press runs.
 */
export function StudioUseChoice({
  always,
  policyOff = false,
  refusal,
  onChoose,
}: {
  always: boolean;
  /** The administrator's policy holds, so a use asks even where Always allowed is saved. */
  policyOff?: boolean | undefined;
  /** Why the choice cannot change now. */
  refusal: string | undefined;
  onChoose: (always: boolean) => void;
}) {
  const id = useId();
  return (
    <>
      <div className="gm-secrets-row">
        <span>{m.settingsSecretsAlwaysLabel()}</span>
        <GroupedPills
          name={m.settingsSecretsAlwaysLabel()}
          htmlName={`${id}-studio-use`}
          value={always ? "allow" : "ask"}
          options={[
            { value: "ask", label: ruleWords("ask") },
            { value: "allow", label: ruleWords("allow") },
          ]}
          off={refusal !== undefined}
          note={refusal}
          onChange={(rule) => onChoose(rule === "allow")}
        />
      </div>
      {always && !policyOff && (
        <p className="gm-secrets-muted gm-secrets-kept-note">{m.settingsSecretsAlwaysNote()}</p>
      )}
    </>
  );
}

/**
 * Why Add secret's studio-use choice cannot set Always allowed, or undefined
 * when it can confirm the change locally or sign the new key’s setting.
 */
export function alwaysAddRefusal(view: SecretsView, there: string | null): string | undefined {
  if (view.alwaysOff) return m.settingsSecretsAlwaysPolicyOff();
  if (there !== null)
    return view.signedSettingsHere ? undefined : m.settingsSecretsAlwaysOnlyThere({ mac: there });
  return (view.allows ?? "here") === "here" ? undefined : SECRETS_STUDIO_OFF_WORDS.note;
}
