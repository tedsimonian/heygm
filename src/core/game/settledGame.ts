import { join } from "node:path";
import { readJourney } from "@shared/game/path";
import { readPlainFile } from "./gameFiles";
import { lookWords } from "./gamePages";

/** The person's own words about how their game must play (docs/game-path.md, "The first version"). */
export const VISION_PAGE = "game/vision.md";
const JOURNEY = "game/journey.json";
const MAX_BYTES = 1024 * 1024;
/** Three to five short lines are asked for; far more than that is read on its page. */
const PROMISES_QUOTED_MAX = 2_000;

/** What the person settled about a game, which every later change keeps to. */
export type SettledGame = {
  /** Whether the game has its vision page. */
  vision: boolean;
  /** Their lines under "What must always stay true in your game?". */
  promises: string[];
  /** The style and colors they picked. */
  look?: string;
};

/**
 * Read from the project's own folder, where only the app and the person
 * write, so it is the newest and no helper's copy can change it. A file that
 * is missing or cannot be read settles nothing.
 */
export async function settledGame(projectDir: string): Promise<SettledGame> {
  const [vision, text] = await Promise.all(
    [VISION_PAGE, JOURNEY].map((file) =>
      readPlainFile(join(projectDir, file), MAX_BYTES).catch(() => null),
    ),
  );
  let journey: ReturnType<typeof readJourney> = null;
  try {
    journey = readJourney(JSON.parse(text ?? "null"));
  } catch {
    // Not JSON: the Roadmap says so to the person.
  }
  const look = journey ? lookWords(journey) : undefined;
  return {
    vision: vision != null,
    promises: (journey?.answers.promises ?? "")
      .split("\n")
      .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
      .filter(Boolean),
    ...(look ? { look } : {}),
  };
}

/**
 * The brief's lines on what the person settled; nothing where they settled
 * nothing. The words themselves stand here, since a page named and not
 * quoted costs the helper a request to open it. `plain` also names the
 * vision page, which other helpers hear of from the Game craft runbook.
 */
export function renderSettledGame(
  { vision, promises, look }: SettledGame,
  { plain = false }: { plain?: boolean } = {},
): string | undefined {
  // i18n-exempt: a helper's brief, served to a model
  const lines = [
    ...(plain && vision ? [`What they want from this game is in ${VISION_PAGE}. Keep to it.`] : []),
    ...(promises.length
      ? [
          promises.join("").length > PROMISES_QUOTED_MAX
            ? "What the person said must always stay true in this game is in game/concept.md. Read it first."
            : `The person said these must always stay true in this game:\n${promises.map((line) => `- ${line}`).join("\n")}`,
        ]
      : []),
    ...(look ? [`The look they picked: ${look}.`] : []),
    ...(promises.length || look
      ? ["Where the new ask goes against one of these, do what it asks and say so."]
      : []),
  ];
  return lines.length ? lines.join("\n") : undefined;
}
