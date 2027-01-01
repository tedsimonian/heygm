import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import type { AutomationSpec } from "@shared/automation";
import type { Card } from "@shared/cards";
import {
  COUNTED_PLACES,
  crashRead,
  PLAYER_PLACE_NAMES,
  type PlayerMailSetup,
  type PlayerMailView,
  type PlayerPlace,
  type PlayerPlaceView,
  steamApp,
} from "@shared/game/playerPlaces";
import { type PlayerNoteView, playersOf } from "@shared/game/players";
import { currentLanguage } from "@shared/i18n/current";
import { formatNumber } from "@shared/i18n/format";
import { servedLanguageName } from "@shared/i18n/languages";
import * as m from "@shared/i18n/messages.generated";
import type { IntegrationView } from "@shared/integrations";
import { type Fence, fencedAnswer } from "@shared/outsideData";
import { cutText } from "@shared/textCut";
import type { IntegrationLook, IntegrationTell, ToldMessage } from "../integrations/binding";
import type { IntegrationListen } from "../integrations/serviceTypes";
import type { Scheduler } from "../orchestrator/scheduler";
import type { ScheduleRecord } from "../storage/scheduleStore";
import type { GamePaths } from "./gamePaths";
import { playerCardId, playerMailCard } from "./playerMailCard";
import type { MailState, PlaceState, PlayerMailStore } from "./playerMailStore";
import {
  batchesOf,
  countKinds,
  joinNotes,
  PLAYER_DATA_FENCE,
  type PlayerMessage,
  readSorted,
  SORTER_INSTRUCTION,
  type SortedGroup,
  sorterAsk,
  sorterMessages,
  sorterNotes,
  topNotes,
} from "./playerSort";
import { SteamRefusal } from "./steamReviews";

/** How far back a place's first look goes. */
const FIRST_LOOK_MS = 7 * 24 * 60 * 60_000;
/** The players remembered on one note, so one who writes again is not counted twice. */
const COUNTED_MAX = 500;
const PASSED_MAX = 5_000;
const PROBLEM_MAX = 300;

/** What one place answered: its messages, and what to keep once they are sorted. */
type Reading = { place: PlayerPlace; messages: PlayerMessage[]; kept: PlaceState };

type PlaceEvent = { id: string; event: string; filter: Record<string, string> };

export type PlayerMailOptions = {
  store: PlayerMailStore;
  paths: Pick<GamePaths, "notes" | "gatherNotes" | "open">;
  integrations: {
    view: () => { integrations: IntegrationView[] };
    listenable: (id: string, event: string) => IntegrationListen | undefined;
    gather: (
      place: PlaceEvent & { connection?: string },
      cursor: string | null,
      tell: IntegrationTell,
      project: string | null,
    ) => Promise<IntegrationLook>;
  };
  steam: (app: number, since: number) => Promise<ToldMessage[]>;
  /** One turn without tools on the person's own model; it answers JSON or throws words for the person. */
  ask: (instruction: string, text: string) => Promise<unknown>;
  rules: () => Pick<Scheduler, "rules" | "create" | "update" | "cancel" | "resume"> | undefined;
  /** The project a game's rule is about. */
  projectOf: (repoId: string) => string | undefined;
  cards: { raiseHostCard: (card: MailCard, options?: { note?: boolean }) => void };
  changed: (view: PlayerMailView) => void;
  now: () => number;
  timeZone: () => string;
};
export type MailCard = Omit<Card, "author" | "priority" | "status" | "createdAt" | "replies">;

/**
 * A game's player messages (docs/game-path.md, "Player messages"): the
 * places the person chose, the automation that gathers them, the turn that
 * sorts what came, and the GM's daily card. Nothing here writes to any of
 * the places, answers a player or changes the game.
 */
export class PlayerMail {
  private readonly running = new Map<string, Promise<void>>();

  constructor(private readonly options: PlayerMailOptions) {}

  async view(repoId: string): Promise<PlayerMailView> {
    const { game } = await this.options.store.read(repoId);
    const rule = this.rule(repoId);
    return {
      repoId,
      setup: game?.setup ?? null,
      on: rule?.state === "enabled",
      places: (game?.setup.places ?? []).map((place) =>
        this.placeView(place, game?.places[place.id]),
      ),
      gathering: this.running.has(repoId),
      ...(game?.gatheredAt ? { gatheredAt: game.gatheredAt } : {}),
      ...(rule?.state === "enabled" ? { next: new Date(rule.nextFire).toISOString() } : {}),
      ...(game?.last ? { last: game.last } : {}),
      ...(game?.problem ? { problem: game.problem } : {}),
    };
  }

  /** The person's setup, or null to stop; the notes and what each place was read to stay with it. */
  async save(repoId: string, setup: PlayerMailSetup | null): Promise<PlayerMailView> {
    const game = await this.options.paths.open(repoId);
    const rules = this.options.rules();
    const rule = this.rule(repoId);
    if (!setup) {
      if (rule) rules?.cancel(rule.id);
      await this.options.store.change(repoId, () => undefined);
      return this.told(repoId);
    }
    const connections = new Map(setup.places.map((place) => [place.id, this.checked(place)]));
    await this.options.store.change(repoId, (before) => {
      const places: Record<string, PlaceState> = {};
      for (const place of setup.places) {
        const old = before?.setup.places.find(({ id }) => id === place.id);
        const connection = connections.get(place.id);
        // Another part of the place, or another account, is a place never read.
        const same = old && JSON.stringify(old) === JSON.stringify(place);
        const kept = same ? before?.places[place.id] : undefined;
        places[place.id] =
          kept && kept.connection === connection ? kept : connection ? { connection } : {};
      }
      return { counted: {}, ...before, setup, places };
    });
    const spec = this.specOf(setup);
    if (!rule)
      rules?.create(
        spec,
        rulePrompt(game.journey.name),
        true,
        cutText(m.gameMailRule({ game: game.journey.name }), 80),
        this.options.projectOf(repoId),
        { by: "captain", card: playerCardId(repoId) },
      );
    else {
      rules?.update(rule.id, { spec });
      if (rule.state === "paused") rules?.resume(rule.id);
    }
    return this.told(repoId);
  }

  /**
   * Reads every place and sorts what came. A press, the automation and an
   * answer to a place's question that meet at once are one gathering.
   */
  async gather(
    repoId: string,
    answer?: { place: string; state: string; choice: string },
  ): Promise<PlayerMailView> {
    const going = this.running.get(repoId);
    if (going) await going;
    if (!going || answer) {
      const run = this.gathering(repoId, answer).finally(() => this.running.delete(repoId));
      this.running.set(repoId, run);
      // Read below; a failure before then is not an unhandled one.
      run.catch(() => {});
      this.options.changed(await this.view(repoId));
      await run;
    }
    return this.told(repoId);
  }

  /** The automation's run (docs/automation.md, "A rule that gathers player messages"). */
  ran(cardId: string): boolean {
    const repoId = cardId.startsWith(playerCardId("")) && cardId.slice(playerCardId("").length);
    if (!repoId) return false;
    void this.gather(repoId).catch((error) =>
      console.warn(`[game] could not gather player messages for ${repoId}`, error),
    );
    return true;
  }

  private async told(repoId: string): Promise<PlayerMailView> {
    const view = await this.view(repoId);
    this.options.changed(view);
    return view;
  }

  private rule(repoId: string): ScheduleRecord | undefined {
    return this.options
      .rules()
      ?.rules()
      .find(({ card }) => card === playerCardId(repoId));
  }

  private specOf({ often, hour }: PlayerMailSetup): AutomationSpec {
    const at = { hour, minute: 0, timeZone: this.options.timeZone() };
    if (often === "weekly") return { kind: "weekly", days: [1], ...at };
    const second = { hour: (hour + 12) % 24, minute: 0 };
    return { kind: "daily", ...at, ...(often === "twice" ? { alsoAt: [second] } : {}) };
  }

  /** The connection a place reads through now, or words for the person when it could never be read. */
  private checked(place: PlayerPlace): string | undefined {
    const wrong = () => new Error(m.gameMailPlaceWrong({ place: PLAYER_PLACE_NAMES[place.kind] }));
    if (place.kind === "steam") {
      if (!steamApp(place.where.app ?? "")) throw wrong();
      return undefined;
    }
    const event = eventOf(place);
    if (!event) throw wrong();
    const listen = this.options.integrations.listenable(event.id, event.event);
    if (!listen) throw new Error(m.gameMailPlaceGone({ place: PLAYER_PLACE_NAMES[place.kind] }));
    if (listen.checkFilter?.(event.filter)) throw wrong();
    return listen.connection;
  }

  private placeView(place: PlayerPlace, kept: PlaceState = {}): PlayerPlaceView {
    const { problem, asks } = kept;
    const row = this.options.integrations
      .view()
      .integrations.find(({ id }) => id === place.integration);
    const state = ((): PlayerPlaceView["state"] => {
      if (place.kind !== "steam") {
        const event = eventOf(place);
        const now = event && this.options.integrations.listenable(event.id, event.event);
        if (!row || (now && now.connection !== kept.connection)) return "gone";
        if (row.paused) return "paused";
        if (row.health === "needs_reauth" || kept.signIn) return "sign-in";
        if (!now) return "failed";
      }
      if (asks) return "asks";
      if (problem) return "failed";
      return kept.read ? "ok" : "new";
    })();
    return {
      ...place,
      name: this.nameOf(place, kept.where, row),
      state,
      ...(state === "failed" && problem ? { problem } : {}),
      ...(state === "asks" && asks ? { asks } : {}),
    };
  }

  private nameOf(place: PlayerPlace, where?: string, row?: IntegrationView): string {
    if (place.kind === "steam") return m.gameMailSteam();
    const name = place.kind === "tool" ? (row?.name ?? "") : PLAYER_PLACE_NAMES[place.kind];
    const part = where ?? place.where.project;
    return cutText(part ? `${name}: ${part}` : name || PLAYER_PLACE_NAMES[place.kind], 120);
  }

  private async gathering(
    repoId: string,
    answer?: { place: string; state: string; choice: string },
  ): Promise<void> {
    const { store, paths } = this.options;
    const { secret, game } = await store.read(repoId);
    if (!game) return;
    const readings = await Promise.all(
      game.setup.places.map((place) => this.reading(repoId, place, game, secret, answer)),
    );
    // What a place could not answer is on the page before the sorting, which takes longer.
    await store.change(repoId, (now) => now && withPlaces(now, readings, false));
    const batches = batchesOf(readings.flatMap(({ messages }) => messages));
    const before = new Set((await paths.notes(repoId)).map(({ id }) => id));
    const touched = new Set<string>();
    const sorted: SortedGroup[] = [];
    const counted = new Map(
      Object.entries(game.counted).map(([id, players]) => [id, new Set(players)]),
    );
    let problem: string | undefined;
    for (const batch of batches) {
      const groups = await this.sorted(repoId, batch).catch((error: unknown) => {
        problem = cutText(error instanceof Error ? error.message : String(error), PROBLEM_MAX);
        return undefined;
      });
      if (!groups) break;
      await paths.gatherNotes(repoId, (notes, round) =>
        joinNotes(notes, groups, {
          at: this.at(),
          round,
          id: () => randomUUID().slice(0, 8),
          counted,
          touched: (id) => touched.add(id),
        }),
      );
      sorted.push(...groups);
      // Kept after each turn, so one that fails later never counts these again.
      const done = new Set(batch.map(({ id }) => id));
      await store.change(
        repoId,
        (now) =>
          now && {
            ...now,
            counted: countedOf(counted),
            places: Object.fromEntries(
              Object.entries(now.places).map(([id, kept]) => {
                const own = readings.find(({ place }) => place.id === id)?.messages ?? [];
                const passed = own.flatMap((message) => (done.has(message.id) ? [message.id] : []));
                return [
                  id,
                  { ...kept, passed: [...(kept.passed ?? []), ...passed].slice(-PASSED_MAX) },
                ];
              }),
            ),
          },
      );
    }
    const notes = await paths.notes(repoId);
    const messages = batches.flat().length;
    await store.change(repoId, (now) => {
      if (!now) return now;
      const { problem: _, ...rest } = problem ? now : withPlaces(now, readings, true);
      return {
        ...rest,
        gatheredAt: this.at(),
        ...(sorted.length > 0
          ? { last: { messages, notes: touched.size, kinds: countKinds(sorted) } }
          : {}),
        ...(problem ? { problem } : {}),
      };
    });
    if (touched.size > 0) this.post(repoId, game, notes, touched, before, messages);
  }

  /** The GM's card: what came in and the one or two that matter most. Nothing came, no card. */
  private post(
    repoId: string,
    game: MailState,
    notes: readonly PlayerNoteView[],
    touched: ReadonlySet<string>,
    before: ReadonlySet<string>,
    messages: number,
  ): void {
    const top = topNotes(notes, touched);
    const came = notes.filter(({ id }) => touched.has(id));
    this.options.cards.raiseHostCard(
      playerMailCard({
        repoId,
        messages,
        fresh: came.filter(({ id }) => !before.has(id)).length,
        more: came.filter(({ id }) => before.has(id)).length,
        top: top.map((note) => ({ ...note, players: playersOf(note) })),
        signIn: game.setup.places
          .map((place) => this.placeView(place, game.places[place.id]))
          .filter(({ state }) => state === "sign-in")
          .map(({ name }) => name),
      }),
      { note: top.length === 0 },
    );
  }

  private async sorted(repoId: string, batch: PlayerMessage[]): Promise<SortedGroup[]> {
    const notes = await this.options.paths.notes(repoId);
    const text = sorterAsk(
      notes,
      fencedAnswer(sorterMessages(batch), this.fence()),
      fencedAnswer(sorterNotes(notes), this.fence()),
      servedLanguageName(currentLanguage()),
    );
    const groups = readSorted(await this.options.ask(SORTER_INSTRUCTION, text), batch);
    if (!groups) throw new Error(m.gameMailSortFailed());
    return groups;
  }

  private fence(): Fence {
    return {
      label: PLAYER_DATA_FENCE,
      value: randomBytes(8).toString("hex"),
      at: this.options.now(),
    };
  }

  private at(): string {
    return new Date(this.options.now()).toISOString();
  }

  /** What one place holds that was not sorted yet. A place that cannot be read never stops the others. */
  private async reading(
    repoId: string,
    place: PlayerPlace,
    game: MailState,
    secret: string,
    answer?: { place: string; state: string; choice: string },
  ): Promise<Reading> {
    const { signIn: _s, problem: _p, asks: _a, ...before } = game.places[place.id] ?? {};
    const counted = COUNTED_PLACES.has(place.kind);
    const passed = new Set(before.passed);
    try {
      const look = await this.look(repoId, place, before, passed, answer);
      const kept = { ...before, read: true, ...(look.where ? { where: look.where } : {}) };
      const name = this.nameOf(place, kept.where, this.rowOf(place));
      const player = (who: string) =>
        createHmac("sha256", secret).update(`${place.id}\n${who}`).digest("hex").slice(0, 12);
      const messages = (look.told ?? [])
        .filter(({ id }) => !passed.has(id))
        .map(
          ({ id, words, who, at, link }): PlayerMessage => ({
            id,
            place: place.id,
            name,
            words,
            ...(who ? { player: player(who) } : {}),
            ...(link ? { link } : {}),
            at: new Date(at ?? this.options.now()).toISOString(),
            ...(counted ? { counted: true } : {}),
          }),
        );
      if (look.confirm) {
        const { message, question, options, state } = look.confirm;
        const asked = [message, question].filter(Boolean).join("\n\n").slice(0, 4_000);
        return { place, messages, kept: { ...kept, asks: { message: asked, options, state } } };
      }
      // More waits there: the next gathering goes on from the same place.
      return { place, messages, kept: look.more ? kept : { ...kept, cursor: look.cursor } };
    } catch (error) {
      const words =
        error instanceof SteamRefusal
          ? m.gameMailSteamRefused({ status: formatNumber(error.status, { useGrouping: false }) })
          : error instanceof Error
            ? error.message
            : String(error);
      const signIn = this.rowOf(place)?.health === "needs_reauth";
      return {
        place,
        messages: [],
        kept: signIn
          ? { ...before, signIn }
          : { ...before, problem: cutText(words.replace(/\s+/g, " "), PROBLEM_MAX) },
      };
    }
  }

  private rowOf(place: PlayerPlace): IntegrationView | undefined {
    return this.options.integrations.view().integrations.find(({ id }) => id === place.integration);
  }

  private async look(
    repoId: string,
    place: PlayerPlace,
    kept: PlaceState,
    passed: ReadonlySet<string>,
    answer?: { place: string; state: string; choice: string },
  ): Promise<IntegrationLook> {
    const since = this.options.now() - FIRST_LOOK_MS;
    if (place.kind === "steam") {
      const from = Number(kept.cursor ?? since);
      const told = await this.options.steam(steamApp(place.where.app ?? "") ?? 0, from);
      return { cursor: String(told.at(-1)?.at ?? from), items: [], told };
    }
    const event = eventOf(place);
    if (!event) throw new Error(m.gameMailPlaceWrong({ place: PLAYER_PLACE_NAMES[place.kind] }));
    const { connection } = kept;
    const look = await this.options.integrations.gather(
      { ...event, ...(connection ? { connection } : {}) },
      kept.cursor ?? null,
      {
        since,
        passed,
        ...(answer?.place === place.id
          ? { confirmed: { state: answer.state, choice: answer.choice } }
          : {}),
      },
      this.options.projectOf(repoId) ?? null,
    );
    if (!COUNTED_PLACES.has(place.kind)) return look;
    // A crash tool answers its whole list each time: the same list again is nothing new.
    const [list] = look.told ?? [];
    const cursor = createHash("sha256")
      .update(list?.words ?? "")
      .digest("hex");
    const told = list && cursor !== kept.cursor ? [{ ...list, id: cursor }] : [];
    return { ...look, cursor, told };
  }
}

/** The connection's event and filter a place is read through; undefined where a needed word is missing. */
export function eventOf(place: PlayerPlace): PlaceEvent | undefined {
  const { kind, where, integration: id } = place;
  if (!id) return undefined;
  switch (kind) {
    case "steam":
      return undefined;
    case "discord":
    case "slack":
      return where.channel
        ? { id, event: "message_posted", filter: { channel: where.channel } }
        : undefined;
    case "gmail":
      return where.search
        ? { id, event: "message_received", filter: { search: where.search } }
        : undefined;
    case "tool":
      return where.read
        ? { id, event: "answer_changed", filter: { read: where.read, input: where.input || "{}" } }
        : undefined;
    default: {
      const read = crashRead(kind, where);
      const named = kind === "bugsplat" || where.organization || where.app;
      return read && named
        ? {
            id,
            event: "answer_changed",
            filter: { read: read.read, input: JSON.stringify(read.input) },
          }
        : undefined;
    }
  }
}

/** The places as this gathering found them; a cursor moves only once what was read is sorted. */
function withPlaces(game: MailState, readings: readonly Reading[], sorted: boolean): MailState {
  const places = { ...game.places };
  for (const { place, kept } of readings) {
    const now = places[place.id];
    // The person changed the place meanwhile, so this reading is of another one.
    if (!now || now.connection !== kept.connection) continue;
    const { cursor: found, passed: _, ...rest } = kept;
    const cursor = sorted ? found : now.cursor;
    const passed = cursor === now.cursor ? now.passed : undefined;
    places[place.id] = { ...rest, ...(cursor ? { cursor } : {}), ...(passed ? { passed } : {}) };
  }
  return { ...game, places };
}

function countedOf(counted: ReadonlyMap<string, ReadonlySet<string>>): MailState["counted"] {
  return Object.fromEntries(
    [...counted].map(([id, players]) => [id, [...players].slice(-COUNTED_MAX)]),
  );
}

// i18n-exempt: an automation's prompt, which stays English like the runbooks'
const rulePrompt = (game: string) =>
  `Gather what players say about ${game}: HeyGM reads the places picked on the game's New Game+ step, sorts what is new into its player notes, and puts up one card when something came. This automation runs without a turn of yours.`;
