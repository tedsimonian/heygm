import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { playerMailSetupSchema, playerMailViewSchema } from "@shared/game/playerPlaces";
import * as m from "@shared/i18n/messages.generated";
import { z } from "zod";
import { replaceFile } from "../gameAssets/records";

/**
 * What this computer keeps to gather a game's player messages
 * (docs/game-path.md, "Player messages"), beside the game and not in it:
 * the places, how far each was read, and which players were counted, as
 * hashes under a secret only this file holds. No message's words are kept.
 */
const placeStateSchema = z.object({
  /** The connection the place's integration stood for when it was picked. */
  connection: z.string().optional(),
  cursor: z.string().optional(),
  /** What the place calls the part it reads, such as `#bugs`. */
  where: z.string().max(120).optional(),
  /** Messages sorted already that the place's cursor is not past yet. */
  passed: z.array(z.string()).optional(),
  read: z.boolean().optional(),
  problem: z.string().optional(),
  signIn: z.boolean().optional(),
  asks: playerMailViewSchema.shape.places.element.shape.asks,
});
export type PlaceState = z.infer<typeof placeStateSchema>;

const gameSchema = z.object({
  setup: playerMailSetupSchema,
  places: z.record(z.string(), placeStateSchema),
  /** The players counted on each note, newest last. */
  counted: z.record(z.string(), z.array(z.string())),
  gatheredAt: z.string().optional(),
  last: playerMailViewSchema.shape.last,
  problem: z.string().optional(),
});
export type MailState = z.infer<typeof gameSchema>;

const fileSchema = z.object({
  version: z.literal(1),
  secret: z.string().min(32),
  games: z.record(z.string(), gameSchema),
});
type MailFile = z.infer<typeof fileSchema>;

/** The one writer of `player-messages.json`; a file it cannot read is never written over. */
export class PlayerMailStore {
  private tail: Promise<unknown> = Promise.resolve();

  constructor(private readonly file: string) {}

  async read(repoId: string): Promise<{ secret: string; game: MailState | undefined }> {
    const { secret, games } = await this.load();
    return { secret, game: games[repoId] };
  }

  /** The game's state after `change`; undefined takes it away. */
  change(
    repoId: string,
    change: (game: MailState | undefined) => MailState | undefined,
  ): Promise<MailState | undefined> {
    const changed = this.tail.then(async () => {
      const file = await this.load();
      const next = change(file.games[repoId]);
      if (next) file.games[repoId] = next;
      else delete file.games[repoId];
      await replaceFile(this.file, `${JSON.stringify(file, null, 2)}\n`);
      return next;
    });
    this.tail = changed.catch(() => {});
    return changed;
  }

  private async load(): Promise<MailFile> {
    let text: string;
    try {
      text = await readFile(this.file, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT")
        throw new Error(m.gameMailUnreadable());
      return { version: 1, secret: randomBytes(32).toString("hex"), games: {} };
    }
    try {
      return fileSchema.parse(JSON.parse(text));
    } catch {
      throw new Error(m.gameMailUnreadable());
    }
  }
}
