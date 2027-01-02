import { formatUsd } from "@shared/costLimit";
import { type GameRounds, type RoundNumbers, usdPerPart } from "@shared/game/rounds";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useState } from "react";

const costOf = (round: RoundNumbers): string => {
  const each = usdPerPart(round);
  return each === null ? m.settingsUsageRoundsNoPrice() : formatUsd(each);
};

/** Each column under its name, beside the number of the round. */
const COLUMNS: readonly [id: string, words: () => string, of: (round: RoundNumbers) => string][] = [
  ["parts", m.settingsUsageRoundsParts, ({ parts }) => formatNumber(parts)],
  ["first", m.settingsUsageRoundsFirst, ({ passedFirst }) => formatNumber(passedFirst)],
  ["check", m.settingsUsageRoundsCheck, ({ sentBack }) => formatNumber(sentBack.check)],
  ["judge", m.settingsUsageRoundsJudge, ({ sentBack }) => formatNumber(sentBack.judge)],
  ["you", m.settingsUsageRoundsYou, ({ sentBack }) => formatNumber(sentBack.person)],
  ["cost", m.settingsUsageRoundsCost, costOf],
];

/**
 * How every round of every game went (docs/game-path.md, "How a round went").
 * It is left out until a round has ended, and from a home too old to answer.
 */
export function GameRoundsTable() {
  const [games, setGames] = useState<readonly GameRounds[]>([]);
  useEffect(() => {
    let here = true;
    window.heygm.game.rounds().then(
      (read) => here && setGames(read),
      () => {},
    );
    return () => {
      here = false;
    };
  }, []);
  return <RoundsTable games={games} />;
}

export function RoundsTable({ games }: { games: readonly GameRounds[] }) {
  if (games.length === 0) return null;
  return (
    <section className="gm-usage-section" data-usage-rounds="">
      <div className="gm-usage-section-head">
        <h3>{m.settingsUsageRounds()}</h3>
      </div>
      <p className="gm-usage-muted" style={{ margin: 0 }}>
        {m.settingsUsageRoundsLead()}
      </p>
      {games.map(({ repoId, name, rounds }) => (
        <div key={repoId} className="gm-usage-rounds">
          <table data-usage-rounds-of={repoId}>
            <caption>{name}</caption>
            <thead>
              <tr>
                <th scope="col">{m.settingsUsageRoundsRound()}</th>
                {COLUMNS.map(([id, words]) => (
                  <th key={id} scope="col">
                    {words()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rounds.map((round) => (
                <tr key={round.round}>
                  <td>{formatNumber(round.round)}</td>
                  {COLUMNS.map(([id, , of]) => (
                    <td key={id} data-round-number={id}>
                      {of(round)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
