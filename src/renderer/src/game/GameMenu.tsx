import * as m from "@shared/i18n/messages.generated";
import { useProjectFocus } from "../app/projectFocus";
import { RowMenu } from "../design/core/RowMenu";
import { currentGame, startAnother, useGamePath } from "./gamePathStore";

/**
 * The game's name at the start of the top bar, with what a person needs only
 * now and then under it: one more game. With several games the
 * project pill already names one, so the menu stands beside it as its dots.
 */
export function GameMenu() {
  const games = useGamePath((s) => s.games);
  const game = currentGame(
    games ?? [],
    useGamePath((s) => s.game),
  );
  const { shown: pill } = useProjectFocus();
  if (!game) return null;
  return (
    <RowMenu
      className="gm-game-menu"
      label={m.gameMenu({ name: game.name })}
      {...(pill ? {} : { word: game.name })}
      items={[{ id: "another", label: m.gameStartAnother(), onSelect: startAnother }]}
    />
  );
}
