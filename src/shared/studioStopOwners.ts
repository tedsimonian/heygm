/**
 * Who ends a studio stop's wait (a plan, part wait-owner): other
 * work, named by the report's waits_on and kept as blocks links; the
 * GM; someone outside the person and studio; or the person.
 */
export const STUDIO_STOP_OWNERS = ["task", "gm", "outside", "person"] as const;
export type StudioStopOwner = (typeof STUDIO_STOP_OWNERS)[number];
