import * as m from "@shared/i18n/messages.generated";
import { DISCORD_INVITE_URL, STAR_PAGE_URL, X_PAGE_URL } from "@shared/releaseTracking";
import { useContext, useEffect, useState } from "react";
import { runWindowCommand } from "../app/shellCommands";
import { useUpdateState } from "../app/updateState";
import { SettingsPlaceContext } from "./pages/pageParts";

/** The last answer this window read, so opening Settings again never asks someone who starred. */
let lastStarred = false;

/** Whether the person starred the project on GitHub (docs/release-notes.md, "The star ask"). */
function useStarred(): boolean {
  const [starred, setStarred] = useState(lastStarred);
  useEffect(() => {
    let live = true;
    void window.heygm.star
      .get()
      .then((star) => {
        lastStarred = star.starred;
        if (live) setStarred(star.starred);
      })
      // A GM's computer too old to answer, or out of reach, leaves the ask.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return starred;
}

/**
 * What stands under the page list on every page: the version, which opens
 * its page, Check for updates, and the project's own pages on the web.
 * Discord and X come back once their addresses are set
 * (`src/shared/releaseTracking.ts`).
 */
export function SettingsFoot() {
  const { open } = useContext(SettingsPlaceContext);
  const version = useUpdateState((s) => s.status?.currentVersion ?? null);
  const starred = useStarred();
  return (
    <div data-settings-foot="">
      <button type="button" data-settings-open="version" onClick={() => open("version")}>
        {version ? `HeyGM ${version}` : m.settingsInnerVersion()}
      </button>
      <button type="button" onClick={() => runWindowCommand("updates.check", "command-search")}>
        {m.commandUpdatesCheck()}
      </button>
      <div data-community="">
        <ProjectPage
          data-setting="community-github"
          url={STAR_PAGE_URL}
          name={m.settingsCommunityGitHub()}
          says={starred ? m.settingsCommunityGitHubStarred() : m.settingsCommunityGitHubAsk()}
        />
        <ProjectPage
          data-setting="community-discord"
          url={DISCORD_INVITE_URL}
          name={m.settingsCommunityDiscord()}
          says={m.settingsCommunityDiscordLine()}
        />
        <ProjectPage
          data-setting="community-x"
          url={X_PAGE_URL}
          name={m.settingsCommunityX()}
          says={m.settingsCommunityXLine()}
        />
      </div>
    </div>
  );
}

/** One of the project's own pages on the web, drawn once it has an address. */
function ProjectPage({
  url,
  name,
  says,
  ...place
}: {
  url: string | null;
  name: string;
  says: string;
  "data-setting": string;
}) {
  if (!url) return null;
  return (
    <button
      {...place}
      type="button"
      title={says}
      onClick={() => void window.heygm.app.openExternal(url).catch(() => {})}
    >
      {name}
    </button>
  );
}
