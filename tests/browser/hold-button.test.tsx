import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { HoldButton } from "../../src/renderer/src/design/core/HoldButton";
import { HOLD_MS } from "../../src/renderer/src/design/core/hold";
import { RowMenu } from "../../src/renderer/src/design/core/RowMenu";

// One press removes one thing, however long the key stays down (the design
// skill's HoldButton, "The keys"): the keyboard repeats a key that is held,
// and focus may have moved to the next thing by then.

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

const key = (type: "keydown" | "keyup", repeat = false) =>
  document.activeElement?.dispatchEvent(
    new KeyboardEvent(type, { key: " ", repeat, bubbles: true, cancelable: true }),
  );

/** Space down for `ms`, on whatever has focus at each repeat, as a keyboard sends it. */
async function holdSpace(ms: number): Promise<void> {
  key("keydown");
  const until = performance.now() + ms;
  while (performance.now() < until) {
    await wait(40);
    key("keydown", true);
  }
}

async function drawn(content: React.ReactNode, check: (mount: HTMLElement) => Promise<void>) {
  const mount = document.createElement("div");
  document.body.append(mount);
  const root = createRoot(mount);
  try {
    flushSync(() => root.render(content));
    await check(mount);
  } finally {
    root.unmount();
    mount.remove();
  }
}

const holdOf = (mount: HTMLElement, name: string) =>
  mount.querySelector<HTMLElement>(`[data-hold="${name}"]`);

test("a key held for more than twice the time acts once, and a screen reader's press after it asks", async () => {
  let done = 0;
  await drawn(
    <HoldButton name="one" onDone={() => (done += 1)}>
      Remove
    </HoldButton>,
    async (mount) => {
      holdOf(mount, "one")?.focus();
      await holdSpace(HOLD_MS * 2.4);
      key("keyup");
      expect(done).toBe(1);
      holdOf(mount, "one")?.click();
      await expect.poll(() => mount.querySelector('[data-hold-asks="one"]')).not.toBeNull();
      expect(done).toBe(1);
    },
  );
});

test("a key still down never holds the next thing in a list, which got its focus", async () => {
  const removed: string[] = [];
  function List() {
    const [names, setNames] = useState(["first", "second"]);
    return names.map((name) => (
      <HoldButton
        key={name}
        name={name}
        onDone={() => {
          removed.push(name);
          flushSync(() => setNames(names.filter((one) => one !== name)));
          document.querySelector<HTMLElement>('[data-hold="second"]')?.focus();
        }}
      >
        Remove
      </HoldButton>
    ));
  }
  await drawn(<List />, async (mount) => {
    holdOf(mount, "first")?.focus();
    await holdSpace(HOLD_MS * 2.4);
    expect(document.activeElement).toBe(holdOf(mount, "second"));
    expect(holdOf(mount, "second")?.hasAttribute("data-holding")).toBe(false);
    key("keyup");
    expect(removed).toEqual(["first"]);
    expect(mount.querySelector("[data-hold-asks]")).toBeNull();
  });
});

test("the key that opened a menu, still down, holds nothing in it", async () => {
  let removed = 0;
  await drawn(
    <RowMenu
      label="More"
      items={[
        { id: "remove", label: "Remove", hold: "Remove it?", onSelect: () => (removed += 1) },
      ]}
    />,
    async (mount) => {
      const item = () => document.querySelector<HTMLElement>('[data-menu-item="remove"]');
      mount.querySelector<HTMLElement>('[aria-label="More"]')?.click();
      await expect.poll(() => item() !== null && document.activeElement === item()).toBe(true);
      const until = performance.now() + HOLD_MS * 1.4;
      while (performance.now() < until) {
        key("keydown", true);
        await wait(40);
      }
      key("keyup");
      expect(removed).toBe(0);
      expect(item()).not.toBeNull();
      await holdSpace(HOLD_MS * 1.2);
      expect(removed).toBe(1);
    },
  );
});
