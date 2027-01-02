import { namedCard, namedCards } from "@shared/namedCards";

/**
 * The cards a phone reads, with each card the GM's computer wrote
 * itself naming that computer where its words say this computer, as a
 * window on another computer names them (`namedCards`, docs/view.md, "The
 * GM's own words"): a phone is never this computer. A computer's
 * own window and a paired window are sent the cards as written.
 */
const PHONE_NAMED_CARD = new Set(["gm:cards:show", "gm:cards:past", "gm:cards:show-past"]);

export function phoneNamed(
  client: { phone?: boolean },
  channel: string,
  value: unknown,
  name: string | undefined,
): unknown {
  if (!client.phone || name === undefined) return value;
  if (channel === "gm:cards" || channel === "gm:cards:list") return namedCards(value, () => name);
  return PHONE_NAMED_CARD.has(channel) ? namedCard(value, () => name) : value;
}

/** A pushed frame as `phoneNamed` sends it to a phone. */
export function phoneNamedPush(
  client: { phone?: boolean },
  channel: string,
  text: string,
  name: string | undefined,
): string {
  if (
    !client.phone ||
    name === undefined ||
    (channel !== "gm:cards" && !PHONE_NAMED_CARD.has(channel))
  )
    return text;
  const frame = JSON.parse(text) as { payload: unknown };
  return JSON.stringify({ ...frame, payload: phoneNamed(client, channel, frame.payload, name) });
}
