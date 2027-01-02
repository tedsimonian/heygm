import { type CostLimit, formatUsd, limitUsd } from "@shared/costLimit";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useState } from "react";
import { openCostLimit } from "../app/shellCommands";
import { Button } from "../design";

/**
 * What a small first version cost in HeyGM's own runs with a real model, in
 * the dollars Settings → Usage shows: $3.10 and $4.17 on Claude Opus 5.5,
 * 2026-12-27 and 2026-12-28. Measure again before changing it.
 */
const FIRST_VERSION_USD = { low: 3, high: 5 };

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

/**
 * What the button beside it will use, said before it is pressed
 * (docs/game-path.md, "The cost comes first"). Fixed words and saved numbers,
 * so it costs nothing to show. `first` adds what a first version cost before.
 */
export function CostNote({ repoId, first = false }: { repoId?: string; first?: boolean }) {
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
    <div className="gm-game-note gm-game-cost" data-game-cost={first ? "first" : "next"}>
      <p>
        {m.gameCostUses()}
        {first && (
          <>
            {" "}
            {m.gameCostFirst({
              low: formatUsd(FIRST_VERSION_USD.low),
              high: formatUsd(FIRST_VERSION_USD.high),
            })}
          </>
        )}
      </p>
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
