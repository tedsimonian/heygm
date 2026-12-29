import type { CardAction } from "@shared/cards";
import { FIX_PLAYER_NOTE_OP } from "@shared/game/playerNoteOp";
import type { PlayerNote } from "@shared/game/players";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { cutText } from "@shared/textCut";
import { escapeCardText } from "../orchestrator/cardText";
import type { MailCard } from "./playerMail";

/** The one card a game's player messages come on; a newer one takes its place. */
export const playerCardId = (repoId: string): string => `card-players-${repoId}`;

/** What the press on the card starts: one note of one game. */
export const noteArg = (repoId: string, noteId: string): string => `${repoId}:${noteId}`;
export function readNoteArg(arg: string | undefined): { repoId: string; noteId: string } | null {
  const at = arg?.lastIndexOf(":") ?? -1;
  return arg && at > 0 ? { repoId: arg.slice(0, at), noteId: arg.slice(at + 1) } : null;
}

/** The GM's card about what players said (docs/game-path.md, "Player messages"). */
export function playerMailCard(input: {
  repoId: string;
  messages: number;
  fresh: number;
  more: number;
  top: (Pick<PlayerNote, "id" | "text" | "about"> & { players: number })[];
  signIn: string[];
}): MailCard {
  const { repoId, top, fresh, more } = input;
  const row = ({ text, about, players }: (typeof top)[number]) =>
    `<li><strong>${escapeCardText(text)}</strong><br>${escapeCardText(
      [m.gameMailPlayers({ count: players }), about].filter(Boolean).join(". "),
    )}</li>`;
  const start = (note: (typeof top)[number], at: number): CardAction => ({
    id: `start-${at + 1}`,
    label: cutText(m.gameMailCardStart({ note: note.text }), 80),
    variant: at === 0 ? "primary" : "secondary",
    ...(at === 0 ? { default: true } : {}),
    effect: { kind: "host", op: FIX_PLAYER_NOTE_OP, arg: noteArg(repoId, note.id) },
  });
  return {
    id: playerCardId(repoId),
    title: m.gameMailCardTitle(),
    meta: m.gameMailCardMeta(),
    body: [
      `<p>${escapeCardText(
        m.gameMailCardCame({
          messages: formatNumber(input.messages),
          fresh: formatNumber(fresh),
          more: formatNumber(more),
        }),
      )}</p>`,
      ...(top.length > 0
        ? [`<p>${escapeCardText(m.gameMailCardTop())}</p>`, `<ul>${top.map(row).join("")}</ul>`]
        : [`<p>${escapeCardText(m.gameMailCardCalm())}</p>`]),
      ...input.signIn.map((place) => `<p>${escapeCardText(m.gameMailCardSignIn({ place }))}</p>`),
      `<p>${escapeCardText(m.gameMailCardWhere())}</p>`,
    ].join(""),
    actions:
      top.length > 0
        ? [
            ...top.map(start),
            { id: "not-now", label: m.gameMailCardLater(), variant: "secondary", declines: true },
          ]
        : [],
  };
}
