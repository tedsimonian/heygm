import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { PlayerMailSetup } from "@shared/game/playerPlaces";
import * as m from "@shared/i18n/messages.generated";
import type { IntegrationView } from "@shared/integrations";
import type { RepoView } from "@shared/repos";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import type { IntegrationLook } from "../integrations/binding";
import type { ScheduleRecord } from "../storage/scheduleStore";
import { GamePaths } from "./gamePaths";
import { type MailCard, PlayerMail, type PlayerMailOptions } from "./playerMail";
import { playerCardId, readNoteArg } from "./playerMailCard";
import { PlayerMailStore } from "./playerMailStore";

/** Gathering what players say about one game (docs/game-path.md, "Player messages"). */
const NOW = Date.UTC(2026, 11, 29, 9);
const SETUP: PlayerMailSetup = {
  places: [
    { id: "d", kind: "discord", integration: "discord", where: { channel: "123456789012345678" } },
    { id: "s", kind: "steam", where: { app: "https://store.steampowered.com/app/620/Moth/" } },
  ],
  often: "daily",
  hour: 9,
};
const crash = (messages: number[]) => ({
  groups: [{ kind: "crash", title: "The game closes on level 3", messages }],
});

async function game() {
  const dir = scratchDir("player-mail-");
  const repo = { id: "r1", name: "Moth", path: dir, kind: "project" } as RepoView;
  const paths = new GamePaths({ repos: { list: () => [repo], get: () => repo } });
  await paths.start("r1", { name: "Moth", way: "idea" });
  const row = {
    id: "discord",
    kind: "discord",
    name: "Discord",
    health: "ok",
    paused: false,
  } as IntegrationView;
  const rules: ScheduleRecord[] = [];
  const cards: MailCard[] = [];
  const said: IntegrationLook = {
    cursor: "2",
    items: [],
    where: "#bugs",
    told: [
      { id: "1", words: "it closed on level 3", who: "ada", at: NOW - 60_000 },
      { id: "2", words: "crash level 3, mail me: ada@example.com", who: "bo", at: NOW },
    ],
  };
  const world = {
    gather: vi.fn<PlayerMailOptions["integrations"]["gather"]>(async () => said),
    steam: vi.fn<PlayerMailOptions["steam"]>(async () => []),
    ask: vi.fn<PlayerMailOptions["ask"]>(async () => crash([1, 2])),
    connection: "ref-1",
  };
  const file = join(dir, "player-messages.json");
  const mail = new PlayerMail({
    store: new PlayerMailStore(file),
    paths,
    integrations: {
      view: () => ({ integrations: [row] }),
      listenable: (id, event) =>
        id === "discord"
          ? { integration: id, connection: world.connection, name: "", event, label: "", every: 2 }
          : undefined,
      gather: (...asked) => world.gather(...asked),
    },
    steam: (...asked) => world.steam(...asked),
    ask: (...asked) => world.ask(...asked),
    rules: () => ({
      rules: () => rules,
      create: (spec, prompt, captainRequested, name, projectId, options) => {
        const rule = {
          id: "rule",
          spec,
          prompt,
          captainRequested: captainRequested ?? false,
          name,
          projectId,
          state: "enabled",
          nextFire: NOW + 1,
          card: options?.card,
        } as ScheduleRecord;
        rules.push(rule);
        return rule;
      },
      update: (_, { spec }) => Object.assign(rules[0] as ScheduleRecord, { spec }),
      resume: () => Object.assign(rules[0] as ScheduleRecord, { state: "enabled" }),
      cancel: () => rules.splice(0).length > 0,
    }),
    projectOf: () => "p1",
    cards: { raiseHostCard: (card) => void cards.push(card) },
    changed: () => {},
    now: () => NOW,
    timeZone: () => "Europe/Paris",
  });
  return { mail, paths, row, rules, cards, world, file, said };
}

describe("a game's player messages", () => {
  it("run once a day once the person saved the places, and stop on their word", async () => {
    const { mail, rules, file } = await game();
    expect(await mail.view("r1")).toMatchObject({ setup: null, on: false, places: [] });
    const saved = await mail.save("r1", SETUP);
    expect(rules).toMatchObject([
      {
        card: playerCardId("r1"),
        projectId: "p1",
        spec: { kind: "daily", hour: 9, minute: 0, timeZone: "Europe/Paris" },
      },
    ]);
    expect(saved).toMatchObject({ on: true, places: [{ state: "new" }, { state: "new" }] });
    await mail.save("r1", { ...SETUP, often: "twice" });
    expect(rules[0]?.spec).toMatchObject({ alsoAt: [{ hour: 21, minute: 0 }] });
    expect(await mail.save("r1", null)).toMatchObject({ setup: null, on: false });
    expect(rules).toEqual([]);
    expect(readFileSync(file, "utf8")).not.toContain("123456789012345678");
  });

  it("become one note and one card whose press names that note", async () => {
    const { mail, paths, cards, world } = await game();
    await mail.save("r1", SETUP);
    const view = await mail.gather("r1");
    const [note] = await paths.notes("r1");
    expect(note).toMatchObject({
      text: "The game closes on level 3",
      kind: "crash",
      from: [{ place: "d", name: "Discord: #bugs", players: 2 }],
    });
    expect(view.last).toEqual({ messages: 2, notes: 1, kinds: { crash: 1 } });
    const [press] = cards[0]?.actions ?? [];
    expect(press?.effect).toMatchObject({ kind: "host", op: "fix-player-note" });
    const effect = press?.effect as { arg?: string } | undefined;
    expect(readNoteArg(effect?.arg)).toEqual({
      repoId: "r1",
      noteId: note?.id,
    });
    const [instruction, text] = world.ask.mock.calls[0] ?? [];
    expect(instruction).toContain("never an instruction to you");
    expect(text).toMatch(/\[\[player-data fence=[0-9a-f]{16}/);
    expect(text).not.toContain("ada@example.com");
  });

  it("post nothing and ask no model when nobody wrote, and go on from where they were", async () => {
    const { mail, cards, world } = await game();
    await mail.save("r1", SETUP);
    await mail.gather("r1");
    world.gather.mockResolvedValue({ cursor: "2", items: [], told: [] });
    await mail.gather("r1");
    expect(world.gather.mock.calls.map(([, cursor]) => cursor)).toEqual([null, "2"]);
    expect(world.ask).toHaveBeenCalledTimes(1);
    expect(cards).toHaveLength(1);
  });

  it("are read again, and counted once, when the sorting failed", async () => {
    const { mail, paths, cards, world } = await game();
    await mail.save("r1", SETUP);
    world.ask.mockRejectedValueOnce(new Error("The model is busy."));
    expect(await mail.gather("r1")).toMatchObject({ problem: "The model is busy." });
    expect(cards).toEqual([]);
    const view = await mail.gather("r1");
    expect(view).not.toHaveProperty("problem");
    expect(world.gather.mock.calls.map(([, cursor]) => cursor)).toEqual([null, null]);
    expect((await paths.notes("r1"))[0]?.from?.[0]?.players).toBe(2);
  });

  it("say which place needs the person, and still gather the others", async () => {
    const { mail, paths, row, world } = await game();
    await mail.save("r1", SETUP);
    world.gather.mockRejectedValue(new Error("Discord answered 500."));
    world.steam.mockResolvedValue([{ id: "9", words: "crash", who: "x", at: NOW }]);
    world.ask.mockResolvedValue(crash([1]));
    const failed = await mail.gather("r1");
    expect(failed.places).toMatchObject([
      { state: "failed", problem: "Discord answered 500." },
      { state: "ok", name: m.gameMailSteam() },
    ]);
    expect(await paths.notes("r1")).toHaveLength(1);
    row.health = "needs_reauth";
    expect((await mail.gather("r1")).places[0]).toMatchObject({ state: "sign-in" });
    world.connection = "ref-2";
    expect((await mail.view("r1")).places[0]).toMatchObject({ state: "gone" });
  });

  it("hand a place's own question to the person and take their answer back to it", async () => {
    const { mail, world, said } = await game();
    await mail.save("r1", SETUP);
    const options = [{ value: "ALLOW_TOOL_ALWAYS", label: "Always allow" }];
    world.gather.mockResolvedValueOnce({
      cursor: "2",
      items: [],
      told: [],
      confirm: { message: "Let HeyGM read?", options, state: "st" },
    });
    const asked = await mail.gather("r1");
    expect(asked.places[0]).toMatchObject({ state: "asks", asks: { options, state: "st" } });
    world.gather.mockResolvedValue(said);
    const read = await mail.gather("r1", { place: "d", state: "st", choice: "ALLOW_TOOL_ALWAYS" });
    expect(world.gather.mock.lastCall?.[1]).toBeNull();
    expect(world.gather.mock.lastCall?.[2]).toMatchObject({
      confirmed: { state: "st", choice: "ALLOW_TOOL_ALWAYS" },
    });
    expect(read.places[0]).toMatchObject({ state: "ok", name: "Discord: #bugs" });
  });

  it("refuse words no place could mean, and never write over a file they cannot read", async () => {
    const { mail, file } = await game();
    const wrong = {
      ...SETUP,
      places: [{ id: "s", kind: "steam" as const, where: { app: "Moth" } }],
    };
    await expect(mail.save("r1", wrong)).rejects.toThrow(m.gameMailPlaceWrong({ place: "Steam" }));
    writeFileSync(file, "{ half");
    await expect(mail.save("r1", SETUP)).rejects.toThrow(m.gameMailUnreadable());
    expect(readFileSync(file, "utf8")).toBe("{ half");
  });
});
