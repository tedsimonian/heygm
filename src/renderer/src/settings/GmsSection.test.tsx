import { type GmsView, OWN_GM } from "@shared/gms";
import * as m from "@shared/i18n/messages.generated";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GmsSectionView } from "./GmsSection";

/**
 * Settings -> Devices' list of kept GMs (outside report #886: a kept
 * GM's row offered no way out, and a refused Switch said nothing):
 * every other computer's GM offers Leave, shown or not, and a row
 * whose switch was refused says why.
 */

/** This computer's own GM, shown, then two kept on other computers. */
const VIEW: GmsView = {
  shown: OWN_GM,
  rows: [
    {
      id: OWN_GM,
      name: "Mac mini",
      own: true,
      reach: "shown",
      runsWork: false,
      listedAsWork: false,
    },
    {
      id: "pro",
      name: "MacBook Pro",
      own: false,
      reach: "answers",
      runsWork: false,
      listedAsWork: false,
    },
    {
      id: "studio",
      name: "Studio",
      own: false,
      reach: "checking",
      runsWork: false,
      listedAsWork: false,
    },
  ],
  joinsByAddress: true,
  keeps: true,
};

function render(refused?: { id: string; refused: "busy" | "not-kept" }) {
  return renderToStaticMarkup(
    <GmsSectionView
      view={VIEW}
      mac={null}
      refused={refused ?? null}
      onShow={() => {}}
      onLeave={async () => {}}
    />,
  );
}

describe("Settings -> Devices' kept GMs", () => {
  it("offers Leave on every other computer's GM, none of them shown, and none on its own", () => {
    const html = render();
    expect(html).toContain(
      `aria-label="${m.settingsControllingLeaveNamed({ name: "MacBook Pro" })}"`,
    );
    expect(html).toContain(`aria-label="${m.settingsControllingLeaveNamed({ name: "Studio" })}"`);
    expect(html).not.toContain(
      `aria-label="${m.settingsControllingLeaveNamed({ name: "Mac mini" })}"`,
    );
  });

  it("says why a switch was refused on that GM's row alone", () => {
    const html = render({ id: "studio", refused: "busy" });
    expect(html.match(/data-gm-refused="busy"/g)).toHaveLength(1);
    const studio = html.slice(html.indexOf('data-gm-row="studio"'));
    expect(studio).toContain(m.devicesGmsRefusedBusy());
    expect(render({ id: "pro", refused: "not-kept" })).toContain(m.devicesGmsRefusedNotKept());
  });
});
