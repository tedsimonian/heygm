import { readFile } from "node:fs/promises";
import {
  changeMemory,
  type GameMemory,
  type GameMemoryChange,
  gameMemorySchema,
  newGameMemory,
} from "@shared/game/pastChoices";
import * as m from "@shared/i18n/messages.generated";
import { replaceFile } from "../gameAssets/records";

/**
 * The one writer of what the person asked HeyGM to remember for their next
 * games (docs/game-path.md, "Your choices in the next game"). A file it
 * cannot read, such as a newer HeyGM's, is never written over.
 */
export class GameMemories {
  private tail: Promise<unknown> = Promise.resolve();

  /** What was last read, for a reader that cannot wait. */
  last: GameMemory = newGameMemory();

  constructor(
    private readonly file: string,
    private readonly changed?: (memory: GameMemory, before: GameMemory) => void,
  ) {}

  async read(): Promise<GameMemory> {
    let text: string;
    try {
      text = await readFile(this.file, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return newGameMemory();
      throw new Error(m.gameMemoryUnreadable());
    }
    try {
      this.last = gameMemorySchema.parse(JSON.parse(text));
      return this.last;
    } catch {
      throw new Error(m.gameMemoryUnreadable());
    }
  }

  change(change: GameMemoryChange): Promise<GameMemory> {
    const changed = this.tail.then(async () => {
      const before = await this.read();
      const next = changeMemory(before, change);
      await replaceFile(this.file, `${JSON.stringify(next, null, 2)}\n`);
      this.last = next;
      this.changed?.(next, before);
      return next;
    });
    this.tail = changed.catch(() => {});
    return changed;
  }
}
