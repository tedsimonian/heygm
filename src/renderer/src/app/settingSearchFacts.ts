import { usePresence } from "../ambient/presence";
import { useInstalledKeymap } from "../design/core/installedKeys";
import { sectionWaitsForUpdate, showsSection } from "../devices/viewWords";
import { pluginHost } from "../plugins/host";
import { useProjectFocus } from "./projectFocus";
import type { SettingSearchFacts } from "./settingSearchRows";
import { useShellStore } from "./store";
import { useStudioGroupingShown } from "./studioGroupingShown";

/** What this window's search of Settings goes by, in command search and in Settings' own field alike. */
export function useSettingSearchFacts(): SettingSearchFacts {
  const thisMac = useShellStore((s) => s.thisMac);
  const { saved } = useInstalledKeymap();
  const { severalProjects } = useProjectFocus();
  const grouping = useStudioGroupingShown();
  const presence = usePresence((s) => s.watched);
  return {
    thisMac,
    tmux: saved.preset === "tmux",
    grouping,
    presence,
    severalProjects,
    shows: (id) => {
      const section = pluginHost.settingsSections.get(id);
      // A section behind a gate (Secrets, Devices) is known only once read; none holds a listed row.
      return (
        section !== undefined &&
        !section.enabled &&
        showsSection(thisMac, section) &&
        !sectionWaitsForUpdate(thisMac, section)
      );
    },
  };
}
