import { type CostLimit, formatUsd, limitUsd } from "@shared/costLimit";
import { billSpread, type GameBills } from "@shared/game/bills";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useState } from "react";
import { openCostLimit } from "../app/shellCommands";
import { Button } from "../design";

/**
 * What a first version cost in HeyGM's own runs with a real model, in the
 * dollars Settings → Usage shows, on Claude Opus 5.5. Small 2D games: $3.10,
 * $4.17 and $5.92, 2026-12-27 and 2026-12-28, with no second check.
 * A rich 3D game: $7.51, 2027-01-02, which is its bill of $15.91 without the
 * $8.40 its second check took, since a first version no longer starts one.
 * Measure again before changing it, and count everything the job starts.
 */
const FIRST_VERSION_USD = { low: 3, high: 6, deep: 8 };

type Limit = { limit: CostLimit; own: boolean };

/** The limit a new job follows: its project's own, or the app's (docs/usage.md, "The cost limit"). */
export async function readLimit(repoId: string | undefined): Promise<Limit> {
  const [app, repos] = await Promise.all([
    window.heygm.settings.getCostLimit(),
    repoId ? window.heygm.repos.list() : [],
  ]);
  const own = repos.find(({ id }) => id === repoId)?.costLimit;
  return { limit: own ?? app.limit, own: Boolean(own) };
}

/** What real bills say about the next job: the person's own first, then HeyGM's tests. */
export function billWords(
  work: "first" | "part" | undefined,
  games: readonly GameBills[],
  repoId?: string,
): string[] {
  const words: string[] = [];
  if (work === "first") {
    const own = billSpread(games.flatMap(({ first }) => first));
    if (own) words.push(m.gameCostOwnFirst(spreadWords(own)));
    const { low, high, deep } = FIRST_VERSION_USD;
    words.push(
      m.gameCostFirst({ low: formatUsd(low), high: formatUsd(high), deep: formatUsd(deep) }),
    );
  }
  if (work === "part") {
    const game = games.find((one) => one.repoId === repoId);
    const parts = billSpread(game?.parts ?? []);
    const [first] = game?.first ?? [];
    if (parts) words.push(m.gameCostParts(spreadWords(parts)));
    else if (first !== undefined) words.push(m.gameCostOnlyFirst({ usd: formatUsd(first) }));
  }
  return words;
}

const spreadWords = ({ count, low, high }: { count: number; low: number; high: number }) => ({
  count,
  low: formatUsd(low),
  high: formatUsd(high),
});

/**
 * What the button beside it will use, said before it is pressed
 * (docs/game-path.md, "The cost comes first"). Fixed words and saved numbers,
 * so it costs nothing to show. `work` adds what such work cost before.
 */
export function CostNote({ repoId, work }: { repoId?: string; work?: "first" | "part" }) {
  const [bills, setBills] = useState<readonly GameBills[]>([]);
  useEffect(() => {
    let shown = true;
    // An older home has no bills to read; the tests' numbers still show.
    if (work)
      window.heygm.game.bills().then(
        (found) => shown && setBills(found),
        () => {},
      );
    return () => {
      shown = false;
    };
  }, [work]);
  const [read, setRead] = useState<Limit | null>(null);
  useEffect(() => {
    let shown = true;
    readLimit(repoId).then(
      (found) => shown && setRead(found),
      // Without the limit the rest still holds, so nothing is guessed about it.
      () => {},
    );
    return () => {
      shown = false;
    };
  }, [repoId]);
  const usd = read && limitUsd(read.limit);
  return (
    <div className="gm-game-note gm-game-cost" data-game-cost={work === "first" ? "first" : "next"}>
      <p>{[m.gameCostUses(), ...billWords(work, bills, repoId)].join(" ")}</p>
      {read && (
        <p data-game-cost-limit={usd ?? "none"}>
          <b>{usd === null ? m.gameCostNoLimit() : m.gameCostLimit({ limit: formatUsd(usd) })}</b>
          {/* A project's own limit is changed on the project's page, not in this place. */}
          {!read.own && (
            <Button variant="secondary" size="sm" data-game-cost-change="" onClick={openCostLimit}>
              {m.gameCostChange()}
            </Button>
          )}
        </p>
      )}
    </div>
  );
}
