import { isCustomApiProvider } from "@shared/customApi";
import * as m from "@shared/i18n/messages.generated";
import { catalogEntry } from "@shared/providers";
import type { PiModelRefView } from "@shared/quota";
import { type ReactNode, useContext } from "react";
import { Button } from "../design";
import { SelectGroup } from "../design/core/SelectGroup";
import { SettingsPlaceContext } from "./pages/pageParts";

/** The company a model's account is with, never the raw provider id. */
export function modelProviderName(provider: string): string {
  return isCustomApiProvider(provider)
    ? m.settingsGeneralCustomApi()
    : (catalogEntry(provider)?.name ?? provider);
}

/** Models under the account that serves them, in the order each account first appears. */
export function modelsByProvider<T extends PiModelRefView>(
  models: readonly T[],
): { provider: string; models: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const model of models) {
    const held = groups.get(model.provider);
    if (held) held.push(model);
    else groups.set(model.provider, [model]);
  }
  return [...groups].map(([provider, held]) => ({ provider, models: held }));
}

/** A dropdown's models, one named group for each connected account's company. */
export function ModelGroups<T extends PiModelRefView>({
  models,
  children,
}: {
  models: readonly T[];
  /** One model's `option`. */
  children: (model: T) => ReactNode;
}) {
  return modelsByProvider(models).map((group) => (
    <SelectGroup key={group.provider} label={modelProviderName(group.provider)}>
      {group.models.map(children)}
    </SelectGroup>
  ));
}

/** What to do when a model is not in a list: every list holds only what connected accounts serve. */
export function MissingModelNote() {
  const { open } = useContext(SettingsPlaceContext);
  return (
    <div className="fm-missing-model" data-missing-model="">
      <span>{m.modelMissing()}</span>
      <Button
        variant="ghost"
        size="sm"
        data-missing-model-connect=""
        onClick={() => open("accounts")}
      >
        {m.modelMissingConnect()}
      </Button>
    </div>
  );
}
