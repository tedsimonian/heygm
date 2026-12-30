import { z } from "zod";
import { DISCORD_NAME } from "../discord";
import { gameToolOf } from "../gameTools";
import type { IntegrationView } from "../integrations";
import { SLACK_NAME } from "../slack";
import { playerKindSchema } from "./players";

/**
 * The places a game's player messages are gathered from
 * (docs/game-path.md, "Player messages"): which connection each reads, what
 * it reads there and what the person types to name it. HeyGM only reads in
 * every one of them.
 */
export const PLAYER_PLACES = [
  "discord",
  "slack",
  "gmail",
  "steam",
  "sentry",
  "bugsplat",
  "crashlytics",
  "tool",
] as const;
export type PlayerPlaceKind = (typeof PLAYER_PLACES)[number];

/** Service names are not translated; `tool` is named by its connection. */
export const PLAYER_PLACE_NAMES: Record<PlayerPlaceKind, string> = {
  discord: DISCORD_NAME,
  slack: SLACK_NAME,
  // i18n-exempt: product names
  gmail: "Gmail",
  // i18n-exempt: product names
  steam: "Steam",
  // i18n-exempt: product names
  sentry: "Sentry",
  // i18n-exempt: product names
  bugsplat: "BugSplat",
  // i18n-exempt: product names
  crashlytics: "Firebase Crashlytics",
  // i18n-exempt: never shown, since a tool goes by its connection's name
  tool: "MCP",
};

/** The places that list crashes with their own counts, so a later look replaces a count instead of adding to it. */
export const COUNTED_PLACES: ReadonlySet<PlayerPlaceKind> = new Set([
  "sentry",
  "bugsplat",
  "crashlytics",
  "tool",
]);

/** What a person types to name the part of a place this game is in, by field. */
export const PLACE_FIELDS: Record<PlayerPlaceKind, readonly { name: string; needed: boolean }[]> = {
  discord: [{ name: "channel", needed: true }],
  slack: [{ name: "channel", needed: true }],
  gmail: [{ name: "search", needed: true }],
  steam: [{ name: "app", needed: true }],
  sentry: [
    { name: "organization", needed: true },
    { name: "project", needed: false },
  ],
  bugsplat: [{ name: "database", needed: false }],
  crashlytics: [{ name: "app", needed: true }],
  tool: [
    { name: "read", needed: true },
    { name: "input", needed: false },
  ],
};

const whereSchema = z.record(z.string().max(20), z.string().trim().max(2_000));

export const playerPlaceSchema = z.strictObject({
  id: z.string().min(1).max(40),
  kind: z.enum(PLAYER_PLACES),
  /** The connection it reads through; Steam's reviews are open to anyone and need none. */
  integration: z.string().max(80).optional(),
  where: whereSchema,
});
export type PlayerPlace = z.infer<typeof playerPlaceSchema>;

export const PLAYER_PLACES_MAX = 12;
export const PLAYER_GATHERS = ["daily", "twice", "weekly"] as const;
export type PlayerGathers = (typeof PLAYER_GATHERS)[number];

/** What the setup sheet saves. */
export const playerMailSetupSchema = z.strictObject({
  places: z.array(playerPlaceSchema).min(1).max(PLAYER_PLACES_MAX),
  often: z.enum(PLAYER_GATHERS),
  /** The hour of the day, on the clock of the computer the GM runs on. */
  hour: z.number().int().min(0).max(23),
});
export type PlayerMailSetup = z.infer<typeof playerMailSetupSchema>;

/** Google's own question before its mail is read (docs/integrations.md, "Google"), for the person to answer on the page. */
const placeQuestionSchema = z.strictObject({
  message: z.string().max(4_000),
  options: z.array(z.strictObject({ value: z.string(), label: z.string() })).max(8),
  state: z.string().max(100_000),
});

export const playerPlaceViewSchema = playerPlaceSchema.extend({
  /** What the page calls it, such as `Discord: #bugs`. */
  name: z.string(),
  /**
   * `new` was never read; `sign-in` needs its connection signed in again;
   * `gone` lost its connection; `asks` holds the place's own question.
   */
  state: z.enum(["new", "ok", "sign-in", "gone", "paused", "asks", "failed"]),
  /** What the place answered when it could not be read, cut short. */
  problem: z.string().max(400).optional(),
  asks: placeQuestionSchema.optional(),
});
export type PlayerPlaceView = z.infer<typeof playerPlaceViewSchema>;

export const playerMailViewSchema = z.strictObject({
  repoId: z.string(),
  /** Null until the person set it up; `on` is false while its automation is paused or was removed. */
  setup: playerMailSetupSchema.nullable(),
  on: z.boolean(),
  places: z.array(playerPlaceViewSchema),
  gathering: z.boolean(),
  gatheredAt: z.string().optional(),
  next: z.string().optional(),
  /** What the last gathering that found something brought in. */
  last: z
    .strictObject({
      messages: z.number().int(),
      notes: z.number().int(),
      kinds: z.partialRecord(playerKindSchema, z.number().int()),
    })
    .optional(),
  /** Why the last gathering could not sort what it read. */
  problem: z.string().max(400).optional(),
});
export type PlayerMailView = z.infer<typeof playerMailViewSchema>;

/** The person's answer to a place's own question. */
export const placeAnswerSchema = z.strictObject({
  place: z.string().max(40),
  state: z.string().max(100_000),
  choice: z.string().max(200),
});
export type PlaceAnswer = z.infer<typeof placeAnswerSchema>;

/** The connections a kind of place may be read through. */
export function connectionsFor(
  kind: PlayerPlaceKind,
  rows: readonly IntegrationView[],
): IntegrationView[] {
  return rows.filter((row) => {
    switch (kind) {
      case "steam":
        return false;
      case "discord":
        return row.kind === "discord";
      case "gmail":
        return row.kind === "google";
      case "slack":
        return row.kind === "mcp" && Boolean(row.events?.some(isMessagePosted));
      case "tool":
        return (
          row.kind === "mcp" && toolOf(row) === undefined && !row.events?.some(isMessagePosted)
        );
      default:
        return row.kind === "mcp" && toolOf(row) === kind;
    }
  });
}

const isMessagePosted = ({ name }: { name: string }) => name === "message_posted";

function toolOf(row: IntegrationView): PlayerPlaceKind | undefined {
  const tool = gameToolOf(
    row.runsAt?.kind === "address"
      ? { url: `https://${row.runsAt.host}` }
      : { command: (row.runs ?? "").split(/[\s"']+/).filter(Boolean) },
  );
  return PLAYER_PLACES.find((kind) => kind === tool?.id);
}

/** A Steam app's number, bare or in its store page's address. */
export function steamApp(typed: string): number | undefined {
  const said = typed.trim();
  const digits =
    /^\d{1,10}$/.exec(said)?.[0] ??
    /^(?:https:\/\/)?(?:store\.steampowered\.com|steamcommunity\.com)\/app\/(\d{1,10})(?:[/?#]|$)/i.exec(
      said,
    )?.[1];
  const app = Number(digits);
  return digits && app > 0 && app <= 0xffff_ffff ? app : undefined;
}

/** The read each crash tool answers this game's crashes with, by the maker's own names. */
export function crashRead(
  kind: PlayerPlaceKind,
  where: Readonly<Record<string, string>>,
): { read: string; input: Record<string, unknown> } | undefined {
  switch (kind) {
    case "sentry":
      return {
        read: "search_issues",
        input: {
          organizationSlug: where.organization,
          ...(where.project ? { projectSlugOrId: where.project } : {}),
          query: "is:unresolved",
          sort: "user",
          period: "7d",
          limit: 25,
        },
      };
    case "bugsplat":
      return {
        read: "list-groups",
        input: {
          ...(where.database ? { database: where.database } : {}),
          status: ["open", "regression"],
          sortBy: "users",
          pageSize: 25,
          format: "json",
        },
      };
    case "crashlytics":
      return {
        read: "crashlytics_get_report",
        input: { appId: where.app, report: "topIssues", pageSize: 25 },
      };
    default:
      return undefined;
  }
}
