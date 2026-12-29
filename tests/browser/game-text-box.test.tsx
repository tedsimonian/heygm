import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { useShellStore } from "../../src/renderer/src/app/store";
import { TextBox } from "../../src/renderer/src/game/TextBox";
import { fakeBridge } from "./bridge";
import { freshHome } from "./freshHome";

const only = (selector: string) => {
  const found = document.querySelector(selector);
  if (!found) throw new Error(`The box shows no ${selector}`);
  return found;
};

/** docs/game-path.md, "Writing and talking". */
test("a big box gives its words the whole width, with the buttons in a row under them", async () => {
  Object.assign(window, { heygm: fakeBridge(await freshHome()) });
  useShellStore.setState({ voiceSupported: true, dictation: { enabled: true } as never });
  const host = document.createElement("div");
  host.style.width = "560px";
  document.body.append(host);
  const root = createRoot(host);
  const show = (rows: number) =>
    root.render(
      <TextBox
        id="box"
        marker="notes"
        max={100}
        rows={rows}
        value=""
        onChange={() => {}}
        onAttach={() => {}}
      />,
    );
  show(3);
  await expect.poll(() => document.querySelector("[data-game-speak]")).not.toBeNull();
  const place = (selector: string) => only(selector).getBoundingClientRect();
  const words = place("textarea");
  const attach = place(".fm-game-box-row button");
  const speak = place("[data-game-speak]");
  // The words start where the button under them does, not beside it.
  expect(attach.top).toBeGreaterThanOrEqual(words.bottom);
  expect(words.left).toBeLessThanOrEqual(attach.left);
  expect(speak.top).toBe(attach.top);
  expect(speak.right).toBe(words.right);
  // The keyboard goes the way the eye does.
  await userEvent.click(only("textarea"));
  await userEvent.keyboard("{Tab}");
  expect(document.activeElement).toBe(only(".fm-game-box-row button"));

  // A one-line box keeps its button before the words.
  show(1);
  await expect
    .poll(() => place(".fm-game-box-row button").right <= place("textarea").left)
    .toBe(true);
  root.unmount();
  host.remove();
});
