import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { openStudioOnComputers } from "./studioWindow";

/**
 * docs/studio-stage.md: "Each page shows home and at most ten other
 * computers", and "Previous computers and Next computers are Tab-reachable
 * controls". The commands in command search turn the page without these
 * buttons, so only this test presses them.
 */

/** Every computer in reach is on its page, with or without studio. */
const FIRST = Array.from({ length: 10 }, (_, at) => `computer-${at + 1}`);

/** The computers the stage names, home aside. */
const named = () =>
  [...document.querySelectorAll("[data-computer-cluster]")]
    .map((cluster) => cluster.getAttribute("data-computer-cluster"))
    .filter((id) => id !== "home");

test("the page buttons turn the studio's computers a page at a time and stop at each end", async () => {
  await commands.emulateReducedMotion("reduce");
  await openStudioOnComputers(12, ["computer-1", "computer-11"]);
  const pager = page.getByRole("navigation", { name: "Work computers" });
  const previous = pager.getByRole("button", { name: "Previous computers" });
  const next = pager.getByRole("button", { name: "Next computers" });

  await expect.element(pager).toHaveTextContent("1 / 2");
  await expect.poll(named).toEqual(FIRST);
  await expect.element(previous).toBeDisabled();
  await expect.element(next).toBeEnabled();

  (next.element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(pager).toHaveTextContent("2 / 2");
  await expect.poll(named).toEqual(["computer-11", "computer-12"]);
  await expect.element(next).toBeDisabled();

  await userEvent.click(previous);
  await expect.element(pager).toHaveTextContent("1 / 2");
  await expect.poll(named).toEqual(FIRST);
});
