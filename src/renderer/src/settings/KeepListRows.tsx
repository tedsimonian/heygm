import * as m from "@shared/i18n/messages.generated";
import { Switch } from "../design";
import { railStore, useRailLayout } from "../plugins/railStore";
import { SettingRow } from "./settingRows";

/**
 * The lists a person can keep beside the studio, off until they are asked
 * for (docs/settings.md). Each writes the rails' own record (`railStore`),
 * the one the full arrangement under More options edits.
 */
export function KeepListRows() {
  const layout = useRailLayout();
  return (
    <>
      <SettingRow
        id="keep-work"
        title={m.shellWorkTitle()}
        description={m.settingsKeepOpenWorkAbout()}
        control={<KeepSwitch panel="now" title={m.shellWorkTitle()} />}
      />
      <SettingRow
        id="keep-activity"
        title={m.settingsKeepOpenActivity()}
        description={m.settingsKeepOpenActivityAbout()}
        control={<KeepSwitch panel="activity" title={m.settingsKeepOpenActivity()} />}
      />
      <SettingRow
        id="news-as-cards"
        title={m.settingsKeepOpenCards()}
        description={m.settingsKeepOpenCardsAbout()}
        control={
          <Switch
            checked={layout.newsAsCards === true}
            aria-label={m.settingsKeepOpenCards()}
            onChange={(on) => railStore.setNewsAsCards(on)}
          />
        }
      />
    </>
  );
}

function KeepSwitch({ panel, title }: { panel: "now" | "activity"; title: string }) {
  useRailLayout();
  return (
    <Switch
      checked={!railStore.isHidden(panel)}
      aria-label={title}
      onChange={(on) => (on ? railStore.show(panel) : railStore.hide(panel))}
    />
  );
}
