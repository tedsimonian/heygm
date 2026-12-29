import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useSettingSearchFacts } from "../app/settingSearchFacts";
import { settingSearchRows } from "../app/settingSearchRows";
import { useShellStore } from "../app/store";
import { Button } from "../design";
import { beginPointing, settingsPlaceState } from "../plugins/point/settingsPlace";

/**
 * What the words in Settings' search field find, in place of the page: each
 * setting with the page it is on, and Open, which lands on it as a card's
 * Settings button does. The rows are command search's own
 * (`settingSearchRows`).
 */
export function SettingsFound({ query }: { query: string }) {
  const rows = settingSearchRows(query, useSettingSearchFacts());
  return (
    <div data-settings-found="">
      <header data-settings-head="">
        <h2 role="status">
          {rows.length === 0
            ? m.settingsFoundNone()
            : m.settingsFound({ count: formatNumber(rows.length) })}
        </h2>
        {rows.length === 0 && <p>{m.settingsFoundNoneHint({ words: query.trim() })}</p>}
      </header>
      <div data-settings-rows="">
        {rows.map((row) => (
          <div
            key={`${row.setting.section}:${row.setting.item ?? ""}`}
            data-setting-row=""
            data-settings-found-row={row.setting.item ?? row.setting.section}
          >
            <div>
              <div data-setting-title="">{row.label}</div>
              <div data-setting-about="">{row.context}</div>
            </div>
            <Button
              variant="secondary"
              aria-label={m.settingsOpenNamed({ name: row.label })}
              onClick={() => {
                beginPointing();
                useShellStore.setState(settingsPlaceState(row.setting));
              }}
            >
              {m.settingsCommunityOpen()}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
