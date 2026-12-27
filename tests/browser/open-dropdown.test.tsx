import { createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { keepOpenDropdownKeys } from "../../src/renderer/src/design/core/openDropdown";
import { SelectGroup } from "../../src/renderer/src/design/core/SelectGroup";
import "../../src/renderer/src/design/styles.css";

/**
 * A dropdown is the app's own drawing of a real select (design/controls.css):
 * its groups carry their names on a band, and an open list keeps its keys from
 * the window's, where Escape would leave the screen under it.
 */

const heard: string[] = [];
const hear = (event: KeyboardEvent) => heard.push(event.key);

afterEach(() => {
  window.removeEventListener("keydown", hear);
  heard.length = 0;
});

test("an open dropdown keeps its keys, and Escape closes the list alone", async () => {
  keepOpenDropdownKeys();
  window.addEventListener("keydown", hear);
  const host = document.createElement("div");
  document.body.append(host);
  createRoot(host).render(
    <select aria-label="Runs on" defaultValue="here">
      <option value="here">This computer</option>
      <SelectGroup label="Your computers">
        <option value="pc">Studio PC</option>
      </SelectGroup>
    </select>,
  );
  await expect.poll(() => document.querySelector("legend")).not.toBeNull();
  const select = document.querySelector("select") as HTMLSelectElement;
  const open = () => select.matches(":open");

  // Section: the group's name is drawn once, on its band.
  expect([...select.querySelectorAll("legend")].map((each) => each.textContent)).toEqual([
    "Your computers",
  ]);

  // Section: closed, a key is the window's too.
  select.focus();
  await userEvent.keyboard("{Escape}");
  expect(heard).toEqual(["Escape"]);
  heard.length = 0;

  // Section: Escape in the open list closes it and nothing else hears it.
  await userEvent.click(select);
  await expect.poll(open).toBe(true);
  await userEvent.keyboard("{Escape}");
  await expect.poll(open).toBe(false);
  expect(heard).toEqual([]);
  expect(document.activeElement).toBe(select);

  // Section: the arrows and Enter pick from it.
  await userEvent.click(select);
  await expect.poll(open).toBe(true);
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await expect.poll(() => select.value).toBe("pc");
  expect(heard).toEqual([]);

  // Section: closed, a letter opens the list on the choice that starts with it and changes
  // nothing; Tab takes that choice.
  await userEvent.keyboard("t");
  await expect.poll(open).toBe(true);
  expect(select.value).toBe("pc");
  expect(document.activeElement?.textContent).toBe("This computer");
  await userEvent.keyboard("{Tab}");
  await expect.poll(open).toBe(false);
  expect(select.value).toBe("here");

  // Section: the letters after the first go on with the same word; one letter pressed again
  // goes to the next choice that starts with it, and round again.
  const other = document.createElement("div");
  document.body.append(other);
  createRoot(other).render(
    <select aria-label="Period" defaultValue="all">
      <option value="7d">Last 7 days</option>
      <option value="30d">Last 30 days</option>
      <option value="all">All time</option>
    </select>,
  );
  await expect.poll(() => other.querySelector("select")).not.toBeNull();
  const period = other.querySelector("select") as HTMLSelectElement;
  period.focus();
  await userEvent.keyboard("all");
  expect(document.activeElement?.textContent).toBe("All time");
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => period.matches(":open")).toBe(false);
  await userEvent.keyboard("l");
  expect(document.activeElement?.textContent).toBe("Last 7 days");
  await userEvent.keyboard("l");
  expect(document.activeElement?.textContent).toBe("Last 30 days");
  await userEvent.keyboard("l{Enter}");
  await expect.poll(() => period.value).toBe("7d");
});
