import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { Button } from "../../src/renderer/src/design";

/**
 * A button with a key shows it on rest, also when a mark stands after its
 * words, as every card button's votes do. The defect it guards: a card's
 * buttons held words and a mark, so they named no key and nobody could learn
 * that Ctrl+1 presses the first one.
 */

let root: Root | null = null;

afterEach(() => {
  root?.unmount();
  root = null;
  document.body.replaceChildren();
});

test("a button whose words are followed by a mark names its key on rest", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  flushSync(() =>
    root?.render(
      <Button keys="Ctrl+1">
        Red sign
        {null}
      </Button>,
    ),
  );
  await userEvent.tab();
  await expect.poll(() => document.body.lastElementChild?.textContent).toMatch(/Red sign.*1/);
});
