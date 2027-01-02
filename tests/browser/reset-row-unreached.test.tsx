import * as m from "@shared/i18n/messages.generated";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { ResetRow } from "../../src/renderer/src/settings/ResetRow";
import { fakeBridge } from "./bridge";
import { button, shown } from "./devicesTab";

// docs/reset.md, "From a computer that controls the GM": a
// GM's computer that does not answer resets nothing on either computer,
// and the row says so, with keyboard focus back on its Reset.

test("a GM's computer that does not answer says so on the row, focus kept", async () => {
  const bridge = fakeBridge({
    "gm:app:reset-scope": { tasks: 0 },
    "gm:app:reset": { outcome: "unreached" },
  });
  Object.defineProperty(window, "heygm", { configurable: true, value: bridge.api });
  const mount = document.createElement("div");
  document.body.append(mount);
  const root = createRoot(mount);
  root.render(<ResetRow home="Mac mini" />);
  try {
    (await shown('[data-setting="reset-heygm"] button')).focus();
    await userEvent.keyboard("{Enter}");
    const words = await shown('[data-agree="reset"] [data-agree-words]');
    expect(document.activeElement).toBe(words);
    // Enter resets only once the words are typed.
    await userEvent.keyboard("{Enter}");
    expect(bridge.requests("gm:app:reset")).toHaveLength(0);
    await userEvent.keyboard(`${m.uiAgreePhrase()}{Enter}`);
    await expect
      .poll(() => mount.textContent)
      .toContain(m.settingsGeneralResetUnreached({ home: "Mac mini" }));
    expect(document.querySelector('[data-agree="reset"]')).toBeNull();
    await expect
      .poll(() => document.activeElement)
      .toBe(button(mount, m.settingsGeneralResetButton()));
    expect(bridge.requests("gm:app:reset")).toHaveLength(1);
  } finally {
    root.unmount();
    mount.remove();
  }
});
