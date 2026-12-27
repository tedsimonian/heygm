import { usePresence } from "../ambient/presence";
import { thisDesktop } from "../design/core/desktop";
import { useInstalledKeymap } from "../design/core/installedKeys";
import { sectionWaitsForUpdate, showsSection } from "../devices/viewWords";
import { pluginHost } from "../plugins/host";
import { useCrewGroupingShown } from "./crewGroupingShown";
import { useProjectFocus } from "./projectFocus";
import type { SettingSearchFacts } from "./settingSearchRows";
import { useShellStore } from "./store";

/** What this window's search of Settings goes by, in command search and in Settings' own field alike. */
export function useSettingSearchFacts(): SettingSearchFacts {
  const thisMac = useShellStore((s) => s.thisMac);
  const { saved } = useInstalledKeymap();
  const { severalProjects } = useProjectFocus();
  const grouping = useCrewGroupingShown();
  const presence = usePresence((s) => s.watched);
  return {
    thisMac,
    dock: thisDesktop().dock,
    material: thisDesktop().material,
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
