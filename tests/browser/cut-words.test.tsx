import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { Button } from "../../src/renderer/src/design/core/Button";
import { showCutWords } from "../../src/renderer/src/design/core/cutWords";
import { hideLabel } from "../../src/renderer/src/design/core/iconLabel";
import { useRestLabel } from "../../src/renderer/src/design/core/restLabel";
import effects from "../../src/renderer/src/design/tokens/effects.css?inline";

/** Words cut short to fit show whole on rest, anywhere in the window, and only while they are cut. */

const NAME = "A small racing game with wet roads, night rain and one more lap";
const line = {
  display: "block",
  width: 120,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
} as const;

let root: Root | null = null;
let stop: (() => void) | null = null;

function Own() {
  const rest = useRestLabel("Opens the job");
  return (
    <button type="button" data-own {...rest}>
      <span data-own-name style={line}>
        {NAME}
      </span>
    </button>
  );
}

beforeEach(async () => {
  const style = document.createElement("style");
  style.textContent = effects;
  document.head.append(style);
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  flushSync(() =>
    root?.render(
      <div style={{ display: "grid", gap: 40, padding: 40, width: 400 }}>
        <span data-elsewhere>.</span>
        <b data-cut style={line}>
          {NAME}
        </b>
        <b data-whole style={{ ...line, width: 380, fontSize: 8 }}>
          {NAME}
        </b>
        <p
          data-clamped
          style={{
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 2,
            overflow: "hidden",
            width: 120,
          }}
        >
          {NAME}
        </p>
        <b data-titled title={NAME} style={line}>
          {NAME}
        </b>
        <i data-coded data-whole-words={NAME}>
          A small racing…
        </i>
        <Own />
        <Button variant="ghost">
          <span data-in-button style={line}>
            {NAME}
          </span>
        </Button>
      </div>,
    ),
  );
  stop = showCutWords(document);
  await userEvent.hover(at("[data-elsewhere]"));
});

afterEach(() => {
  stop?.();
  hideLabel(document);
  root?.unmount();
  root = null;
  document.body.replaceChildren();
});

function at(selector: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`no ${selector}`);
  return found;
}
const label = () => {
  const shown = document.querySelector<HTMLElement>("[data-icon-label]");
  return shown && !shown.hidden ? shown.innerText : null;
};

test("words cut on one line, over two lines or in code show whole on the pointer's rest", async () => {
  for (const each of ["[data-cut]", "[data-clamped]", "[data-coded]"]) {
    await userEvent.hover(at(each));
    await expect.poll(label).toBe(NAME);
    await userEvent.hover(at("[data-elsewhere]"));
    await expect.poll(label).toBeNull();
  }
});

test("words that fit show no label", async () => {
  await userEvent.hover(at("[data-whole]"));
  await new Promise((done) => setTimeout(done, 800));
  expect(label()).toBeNull();
});

test("a native title stands aside while the label shows, and comes back", async () => {
  const titled = at("[data-titled]");
  await userEvent.hover(titled);
  await expect.poll(label).toBe(NAME);
  expect(titled.hasAttribute("title")).toBe(false);
  await userEvent.hover(at("[data-elsewhere]"));
  expect(titled.title).toBe(NAME);
});

test("a control with a label of its own says both", async () => {
  await userEvent.hover(at("[data-own-name]"));
  await expect.poll(label).toBe(`${NAME}\nOpens the job`);
});

test("the keyboard's focus on a control shows the words cut inside it", async () => {
  at("[data-own]").focus();
  await userEvent.tab();
  expect(document.activeElement?.contains(at("[data-in-button]"))).toBe(true);
  await expect.poll(label).toBe(NAME);
  await userEvent.keyboard("{Escape}");
  expect(label()).toBeNull();
});
