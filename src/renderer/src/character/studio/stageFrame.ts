import type { StudioLink, StudioMember } from "./roster";

/** A helper where it stands on the stage, px from the scene's middle, y down. */
export type HelperFrame = StudioMember & {
  x: number;
  y: number;
  /** Its width and height, px. */
  size: number;
  /** Px the pointer reaches it from, where it is packed among others; absent, its size says. */
  reach?: number;
  alpha: number;
};

/** One frame of the stage: what is pointed at, named and summed up. */
export type StageFrame = {
  studio: HelperFrame[];
  /** The arrows drawn, both ends on the stage. */
  links: StudioLink[];
  working: number;
  idle: number;
  /** How far the scene reaches from its middle, px, clear air included. */
  scene: { halfWidth: number; halfHeight: number };
};

/** The mark for a task, or nothing while it is not on the stage. */
export const markOf = (studio: readonly HelperFrame[], id: string | null) =>
  studio.find((cm) => cm.id === id);
