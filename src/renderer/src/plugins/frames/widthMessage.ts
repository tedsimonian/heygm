import type { CardWidth } from "@shared/cards";
import { FRAME_BRIDGE_VERSION, type HostMessage } from "@shared/plugins/bridge";

/** How a maximized card's body lays out: a centered reading column, or a preview's own measure. */
export type Maximized = "reading" | "preview";

/** Tells a card's document how wide and how tall a picture it may show. */
export function widthMessage(
  width: CardWidth,
  maximized?: Maximized,
  picture?: number,
): HostMessage {
  return {
    fm: FRAME_BRIDGE_VERSION,
    type: "width",
    width,
    ...(maximized ? { maximized } : {}),
    ...(picture === undefined ? {} : { picture }),
  };
}
