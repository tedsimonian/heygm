import { FRAME_BRIDGE_VERSION, type FramePrivacy, type HostMessage } from "@shared/plugins/bridge";
import type { FrameTheme } from "@shared/plugins/frameDocument";
import type { WordPattern } from "@shared/wordMatch";

/** What the window says about how a page looks, sent whole after each change; a part no host gave stays out. */
export type FrameLook = {
  theme: FrameTheme;
  /** The color theme's rule laid over it (docs/themes.md). */
  colors?: string | undefined;
  /** Whether the page hides personal details (docs/private-details.md). */
  private?: FramePrivacy;
  /** The words of HeyGM the page underlines, null for none (docs/words.md). */
  words?: WordPattern | null;
};

/** The word of HeyGM the pointer is on in a page, or null as it leaves. */
export type FrameWord = {
  id: string | null;
  press?: boolean | undefined;
  /** Where it stands in the page. */
  box?: { left: number; top: number; bottom: number } | undefined;
};

export function lookMessage({ colors, ...look }: FrameLook): HostMessage {
  return {
    fm: FRAME_BRIDGE_VERSION,
    type: "theme",
    ...look,
    ...(colors === undefined ? {} : { colors }),
  };
}
