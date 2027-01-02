import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { PictureViewer } from "../../src/renderer/src/design/cards/PictureViewer";
import integrationsUrl from "../fixtures/pictures/integrations-dark.webp?url";
import settingsUrl from "../fixtures/pictures/settings-dark.webp?url";

/**
 * The picture viewer hears every key, whatever an earlier window listener redraws, because a
 * listener added during a key's dispatch never hears that key (INF-14048: Esc closes the viewer
 * and the arrows page it).
 */

const viewer = () => document.querySelector<HTMLElement>("[data-picture-viewer]");
const count = () => viewer()?.querySelector("[data-picture-count]")?.textContent;

test("the picture viewer hears each key while an earlier window listener redraws its owner", async () => {
  let redraw: () => void = () => {};
  // Registered before the viewer opens, so it runs first for every key, as a message box's own
  // key listener does.
  const before = () => redraw();
  window.addEventListener("keydown", before, true);
  let closed = 0;
  function Owner() {
    const [draws, setDraws] = useState(0);
    redraw = () => setDraws((n) => n + 1);
    return (
      <PictureViewer
        title={`Pictures not sent yet ${draws}`}
        pictures={[
          { src: settingsUrl, alt: "settings.png", width: 0, height: 0 },
          { src: integrationsUrl, alt: "integrations.png", width: 0, height: 0 },
        ]}
        index={1}
        onClose={() => {
          closed += 1;
        }}
      />
    );
  }
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<Owner />));
  await expect.poll(count).toBe("2 / 2");

  await userEvent.keyboard("{ArrowLeft}");
  await expect.poll(count).toBe("1 / 2");
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(count).toBe("2 / 2");
  await userEvent.keyboard("{ArrowLeft}");
  await expect.poll(count).toBe("1 / 2");
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => closed).toBe(1);

  window.removeEventListener("keydown", before, true);
  await act(async () => root.unmount());
  host.remove();
});
