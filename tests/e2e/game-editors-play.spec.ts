import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { gameBody } from "./frames";
import { launchApp } from "./launch";
import { clickInBody } from "./stack";
import { focusOn, frameHoldsWindowFocus, pressKey, typeInto } from "./windowKeys";

/** The person's own game in the big picture's place (docs/game-editors.md, "The running game"). */
const at = (path: string) => ({ "@path": path });
const GUNS = JSON.stringify(
  [
    { id: "pistol", name: "Pistol", damage: 12 },
    { id: "rifle", name: "Rifle", damage: 28 },
  ],
  null,
  2,
);
/** What the page reaches stands in its title and its words, where the test reads it. */
const GAME = `<!doctype html><html><head><title>Yard</title></head><body style="margin:0;height:100vh;background:#345">
<button id="play">Play</button><p id="gun"></p><p id="keys"></p><p id="reached"></p><canvas id="c"></canvas>
<script type="module">
const guns = await (await fetch("data/guns.json")).json();
localStorage.setItem("best", "9");
document.getElementById("gun").textContent = guns.map((one) => one.name + " " + one.damage).join(", ");
addEventListener("keydown", (event) => { document.getElementById("keys").textContent += event.key; });
const reached = [];
try { parent.document.title; reached.push("app"); } catch {}
try { await fetch("https://example.com"); reached.push("web"); } catch {}
try { await fetch(".env").then((got) => got.ok && reached.push("hidden")); } catch {}
try { if (open("about:blank")) reached.push("window"); } catch {}
document.getElementById("reached").textContent = "Reached: " + (reached.join() || "nothing");
</script></body></html>`;
const editor = (title: string, file: string, component: object) =>
  JSON.stringify({
    version: 1,
    title,
    data: { it: file },
    components: [{ id: "root", name: "name", items: at("/it"), ...component }],
  });
const FILES: Record<string, string> = {
  "index.html": GAME,
  ".env": "KEY=1",
  "data/guns.json": GUNS,
  "data/drops.json": JSON.stringify([{ id: "a", name: "Ammo", weight: 3 }]),
  ".heygm/editors/guns.json": editor("Weapons", "data/guns.json", {
    component: "Collection",
    fields: [{ key: "damage", label: "Damage", kind: "number", min: 1, max: 100 }],
  }),
  ".heygm/editors/drops.json": editor("Crates", "data/drops.json", { component: "Chances" }),
};

const shots = process.env.HEYGM_GAME_EDITORS_SHOTS;
const theme = process.env.HEYGM_GAME_EDITORS_THEME === "light" ? "light" : "dark";
const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: join(shots, `play-${theme}-${name}.png`) });
};

test("the game runs in its editor with the numbers on the screen", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true });
  const errors: string[] = [];
  try {
    const { page } = launched;
    page.setDefaultTimeout(8000);
    page.on("pageerror", (error) => errors.push(error.message));
    await page.evaluate(async (look) => {
      await window.heygm.repos.setup({ kind: "init", name: "yard" });
      document.documentElement.dataset.theme = look;
    }, theme);
    const folder = await page.evaluate(
      async () => (await window.heygm.repos.list()).find((one) => one.name === "yard")?.path ?? "",
    );
    const put = (file: string, text: string) => {
      mkdirSync(dirname(join(folder, file)), { recursive: true });
      // e2e-fixture: input -- a game a helper made, with its editors
      writeFileSync(join(folder, file), text);
    };
    for (const [file, text] of Object.entries(FILES)) put(file, text);
    const main = page.locator("[data-editors-main]");
    const btn = (name: string | RegExp) => main.getByRole("button", { name });
    const look = (name: string) => main.getByRole("radio", { name, exact: true });
    const run = page.locator("[data-game-run]");
    const game = gameBody(page);
    await page.locator("[data-topbar]").getByRole("button", { name: m.editorsTitle() }).click();
    await page.locator('[data-editors-item="guns"]').click();

    await test.step("it runs, and reaches nothing but its own files", async () => {
      await expect(run).toHaveAttribute("data-game-run", "drew");
      await expect(game.locator("#gun")).toHaveText("Pistol 12, Rifle 28");
      await expect(game.locator("#reached")).toHaveText("Reached: nothing");
      await shot(page, "1-runs");
    });

    await test.step("it is played in there, and its keys stay its own", async () => {
      // On Windows the game's page gives up the first focus until it holds the window's.
      await frameHoldsWindowFocus(game.locator("#play"));
      await clickInBody(game.locator("#play"));
      await typeInto(game.locator("#play"), "wasd");
      await expect(game.locator("#keys")).toHaveText("wasd");
      await expect(page.locator("[data-editors-screen]")).toBeVisible();
    });

    await test.step("a changed number waits for a press, and the saved file stays", async () => {
      await main.getByRole("slider", { name: "Damage" }).fill("80");
      await expect(main.getByRole("spinbutton", { name: "Damage" })).toHaveValue("80");
      await expect(game.locator("#gun")).toHaveText("Pistol 12, Rifle 28");
      await shot(page, "2-changed");
      await focusOn(btn(m.editorRunChanged()));
      await pressKey(btn(m.editorRunChanged()), "Enter");
      await expect(game.locator("#gun")).toHaveText("Pistol 80, Rifle 28");
      await expect(btn(m.editorRunChanged())).toHaveCount(0);
      expect(readFileSync(join(folder, "data/guns.json"), "utf8")).toBe(GUNS);
    });

    await test.step("another one is picked without stopping the game", async () => {
      await btn(/Rifle/).click();
      await expect(main.getByRole("spinbutton", { name: "Damage" })).toHaveValue("28");
      await expect(run).toHaveAttribute("data-game-run", "drew");
    });

    await test.step("the picture comes back, and stays for this editor", async () => {
      await look(m.editorViewPicture()).check({ force: true });
      await expect(run).toHaveCount(0);
      await expect(page.locator('[data-stage="rifle"]')).toBeVisible();
      await page.locator('[data-editors-item="drops"]').click();
      await expect(run).toHaveAttribute("data-game-run", "drew");
      await shot(page, "3-drops");
      await page.locator('[data-editors-item="guns"]').click();
      await expect(page.locator('[data-stage="pistol"]')).toBeVisible();
      await expect(run).toHaveCount(0);
    });

    await test.step("one that never stops holds up itself, not the editor", async () => {
      put("index.html", "<script>for (;;);</script>");
      await look(m.editorViewGame()).check({ force: true });
      await expect(run).toHaveCount(1);
      await main.getByRole("slider", { name: "Damage" }).fill("60");
      await expect(main.getByRole("spinbutton", { name: "Damage" })).toHaveValue("60");
      await look(m.editorViewPicture()).check({ force: true });
      await expect(run).toHaveCount(0);
    });

    await test.step("one that breaks before it draws gives the picture back and says so", async () => {
      put("index.html", "<script>throw new Error('no wheels')</script>");
      await look(m.editorViewGame()).check({ force: true });
      await expect(run).toHaveAttribute("data-game-run", "broke");
      await expect(run).toContainText(m.editorRunFailed());
      await expect(page.locator('[data-stage="pistol"]')).toBeVisible();
      await shot(page, "4-broke");
    });
    // Only the game's own mistake, which stayed in its frame.
    expect(errors).toEqual(["no wheels"]);
  } finally {
    await launched.close();
  }
});
