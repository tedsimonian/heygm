import { type RefObject, useLayoutEffect, useState } from "react";

/**
 * Where a card's buttons stand: its buttons' row, and beside its field the
 * count and Decline once `useFooterLift` moves them there. A key that finds
 * or recognizes the card's buttons reads both.
 */
export const CARD_BUTTONS = ":is([data-card-actions], [data-card-lifted])";

/** Whether `node` is one of the card's buttons inside `entry`, wherever they stand. */
export function onCardButtons(entry: Element, node: unknown): boolean {
  return node instanceof Element && entry.contains(node) && node.closest(CARD_BUTTONS) !== null;
}

/** The least the card's field keeps beside the count and Decline (an earlier task's room for words). */
export const FIELD_KEEPS = 280;
/** The least it keeps beside every button, so its words and the attach button stay readable. */
const ROW_FIELD_KEEPS = 220;
/** The width of the door to Advanced information with its picture alone (advancedPanel.css). */
const DOOR_SMALL = 32;
/** The foot's own air at both ends, and between the field and the buttons (ResponseCard). */
const FOOT_EDGES = 32;

/**
 * How a card's foot stands. `row`: the field and every button share one row,
 * which leaves the body the most room. `rows`: the field above the buttons,
 * where they do not fit one row. `lifted`: two rows, with the queue group and
 * the quiet group beside the field.
 */
export type FootPlace = "row" | "rows" | "lifted";

/**
 * Where a card's foot stands (`writing`: the field holds something, so it
 * keeps a row of its own), and whether its queue group (the stepper or the answers' count) and quiet
 * group (Decline) sit beside its field instead of on the buttons' row (#627,
 * design skill `components/cards/ResponseCard.prompt.md`, "Height"): only
 * when beside the choices they would need a second row, and only while the
 * field keeps `FIELD_KEEPS` beside them.
 *
 * It decides from each group's own one-row width and the rows' widths, which
 * moving the groups changes none of, so the footer never flips back and
 * forth between the two places.
 *
 * `doorSmall`: the door to Advanced information (`AdvancedButton`) shows its
 * picture alone, because with its words it would take a row of its own from
 * the body.
 */
export function useFooterLift(
  card: RefObject<HTMLElement | null>,
  enabled: boolean,
  writing = false,
): { place: FootPlace; doorSmall: boolean } {
  const [place, setPlace] = useState<FootPlace>("rows");
  const [doorSmall, setDoorSmall] = useState(false);
  // Every render: a lift moves the groups, and the elements watched move with them.
  useLayoutEffect(() => {
    const section = card.current?.closest<HTMLElement>("[data-response-card]");
    const actions = section?.querySelector<HTMLElement>("[data-card-foot] > [data-card-actions]");
    const comment = section?.querySelector<HTMLElement>(
      "[data-card-foot] > [data-card-comment-row]",
    );
    if (!enabled || !section || !actions || !comment) {
      setPlace("rows");
      setDoorSmall(false);
      return;
    }
    const decide = () => {
      const queue = section.querySelector<HTMLElement>("[data-card-footer-queue]");
      const quiet = section.querySelector<HTMLElement>('[data-card-footer-group="quiet"]');
      const choices = section.querySelector<HTMLElement>('[data-card-footer-group="choices"]');
      const moving = [queue, quiet].filter((group): group is HTMLElement => group !== null);
      if (!choices) {
        setPlace("rows");
        return;
      }
      const widths = moving.map(oneRowWidth);
      const rowGap = Number.parseFloat(getComputedStyle(actions).columnGap) || 0;
      // The door to Advanced information keeps its place on the row and never moves.
      const door = actions.querySelector<HTMLElement>("[data-advanced-button]");
      const doorTakes = door ? doorWidth(door) + rowGap : 0;
      const chooses = oneRowWidth(choices);
      const together =
        widths.reduce((sum, width) => sum + width, 0) +
        chooses +
        doorTakes +
        rowGap * moving.length;
      // Facts and a line of words about the press need a row of their own.
      const alone = [...actions.querySelectorAll("[data-card-facts], [role=status]")].length === 0;
      if (!writing && alone && section.clientWidth - FOOT_EDGES - together >= ROW_FIELD_KEEPS) {
        setPlace("row");
        setDoorSmall(false);
        return;
      }
      const fieldGap = Number.parseFloat(getComputedStyle(section).getPropertyValue("--space-3"));
      const beside = widths.reduce((sum, width) => sum + width + (fieldGap || 0), 0);
      const room = section.clientWidth - FOOT_EDGES;
      const lifts = moving.length > 0 && together > room + 0.5 && room - beside >= FIELD_KEEPS;
      setPlace(lifts ? "lifted" : "rows");
      const row = lifts ? chooses + doorTakes : together;
      setDoorSmall(row > room + 0.5 && row - doorTakes + DOOR_SMALL + rowGap <= room + 0.5);
    };
    decide();
    const observer = new ResizeObserver(decide);
    observer.observe(section);
    for (const group of section.querySelectorAll(
      "[data-card-footer-queue], [data-card-footer-group]",
    ))
      observer.observe(group);
    return () => observer.disconnect();
  });
  return enabled ? { place, doorSmall } : { place: "rows", doorSmall: false };
}

/** The door's width with its words, read for a moment while it shows its picture alone. */
function doorWidth(door: HTMLElement): number {
  const small = door.hasAttribute("data-small");
  door.removeAttribute("data-small");
  const { width } = door.getBoundingClientRect();
  door.toggleAttribute("data-small", small);
  return width;
}

/**
 * A group's width on one row with nothing shrinking it, wherever it stands:
 * its buttons may shrink on a narrow row, so it is read at its own width for
 * the moment of the reading and put back before anything is drawn.
 */
function oneRowWidth(group: HTMLElement): number {
  const { width, maxWidth, flexShrink } = group.style;
  group.style.width = "max-content";
  group.style.maxWidth = "none";
  group.style.flexShrink = "0";
  const measured = group.getBoundingClientRect().width;
  group.style.width = width;
  group.style.maxWidth = maxWidth;
  group.style.flexShrink = flexShrink;
  return measured;
}
