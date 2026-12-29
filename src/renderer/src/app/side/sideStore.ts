import { create } from "zustand";
import { railStore, useRailLayout } from "../../plugins/railStore";
import type { ConversationEntry } from "../stack";

/**
 * The studio's side place (docs/renderer.md, "The side place"): the one spot
 * on the right where the chat and every panel open, one at a time or two
 * under each other. Nothing stands there until the person opens it.
 */

/** The chat's tab; every other tab is a panel's id. */
export const CHAT = "chat";
export const ACTIVITY = "activity";
export const TASKS = "now";

type Side = {
  /** The tab shown, or null while the place is closed. */
  tab: string | null;
  /** The tab shown last, which the Panels button opens again. */
  last: string;
  two: boolean;
  /** Every panel opened so far, kept mounted so its page comes back as it was. */
  opened: readonly string[];
  /** Asked for while a card was up, or in use as one came: a card with no room beside it does not tuck it away. */
  overCard: boolean;
  /** Where the chat opens: the newest words, or the round a press named. */
  entry: ConversationEntry;
  /** Where the message box is drawn while the chat shows. */
  foot: HTMLElement | null;
  /** The newest answer the person has had in front of them (`lastTurnReplySeq`). */
  readTo: number;
};

const NEWEST: ConversationEntry = {};

export const useSide = create<Side>()(() => ({
  tab: null,
  last: ACTIVITY,
  two: false,
  opened: [],
  overCard: false,
  entry: NEWEST,
  foot: null,
  readTo: 0,
}));

/** The tab under the first while two show: the tasks, or Activity when the tasks are the first. */
export const secondTab = ({ tab, two }: Pick<Side, "tab" | "two">): string | null =>
  tab === null || !two ? null : tab === TASKS ? ACTIVITY : TASKS;

export const tabsShown = (side: Pick<Side, "tab" | "two">): string[] =>
  [side.tab, secondTab(side)].filter((tab) => tab !== null);

const withOpened = (side: Side): Side => {
  const fresh = tabsShown(side).filter((tab) => tab !== CHAT && !side.opened.includes(tab));
  return fresh.length > 0 ? { ...side, opened: [...side.opened, ...fresh] } : side;
};

export function openSide(tab: string = useSide.getState().last): void {
  useSide.setState((side) => withOpened({ ...side, tab, last: tab, overCard: true }));
}

export function openChat(entry: ConversationEntry = NEWEST): void {
  useSide.setState({ entry });
  openSide(CHAT);
}

export const showTwo = (two: boolean): void =>
  useSide.setState((side) => withOpened({ ...side, two }));

/** Closes the place and gives the keyboard the button that opens it again. */
export function closeSide(): void {
  const had = document.querySelector("[data-side-place]")?.contains(document.activeElement);
  useSide.setState({ tab: null, overCard: false });
  if (!had) return;
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLElement>("[data-talk-to-gm], [data-open-side]")
      ?.focus({ preventScroll: true }),
  );
}

/** Whether the studio keeps the message box and the panels in the side place: the default. */
export const quietStudio = (): boolean => !railStore.keepsStudioOpen();
export const useQuietStudio = (): boolean => useRailLayout().keepStudioOpen !== true;
