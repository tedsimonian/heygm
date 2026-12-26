import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { channelFixture, shell } from "../../../tests/helpers/axiChannelFixture";
import { bundleAxiProcess } from "../../../tests/helpers/axiProcessBundle";
import { rgbaPng } from "../../../tests/helpers/gameAssetFiles";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { DEFAULT_PAID_JOB_LIMIT } from "../../shared/paidJobs";

/**
 * Intent: docs/game-assets.md, "Who does what" - from a task's own shell,
 * through the shipped launcher and the bundled command process, a crewmate
 * adds a picture and lands it in a Godot project; a shell never given the
 * command reaches no folder.
 */

const { openChannel } = channelFixture(bundleAxiProcess);
const COMMAND = "heygm-assets-axi";

it("adds a picture and imports it from a task's shell", async () => {
  const game = scratchDir("heygm-assets-launcher-");
  mkdirSync(join(game, "source"));
  writeFileSync(join(game, "project.godot"), "config_version=5\n");
  const picture = rgbaPng(2, 2, () => [10, 20, 30, 255]);
  writeFileSync(join(game, "source/hero.png"), picture);
  const channel = await openChannel();
  const granted = channel.grant("task-a", {
    assets: {
      place: () => ({ workingCopy: game, taskFolder: game, limit: DEFAULT_PAID_JOB_LIMIT }),
    },
  });
  const run = (args: string[]) => shell(granted, args, {}, `cd "${game}" && ${COMMAND}`);

  expect(await run(["init"])).toMatchObject({ exitCode: 0 });
  const added = await run([
    "add",
    "source/hero.png",
    "--name",
    "spr_hero",
    "--kind",
    "sprite",
    "--origin",
    "own-work",
    "--license",
    "own-work",
  ]);
  expect(added).toMatchObject({ exitCode: 0 });
  const imported = await run(["import"]);
  expect(imported).toMatchObject({ exitCode: 0 });
  expect(readFileSync(join(game, "assets/sprites/spr_hero.png"))).toEqual(picture);
  const price = await run(["price", "--job", "tripo:model:1"]);
  expect(price.stdout).toContain("ask");
});

it("gives a shell without the command nothing", async () => {
  const channel = await openChannel();
  const granted = channel.grant("task-b", {});
  expect((await shell(granted, ["init"], {}, COMMAND)).exitCode).not.toBe(0);
});
