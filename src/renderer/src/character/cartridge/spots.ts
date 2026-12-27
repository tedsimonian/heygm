import { WORK_AREA_IDS, WORK_FAMILIES } from "@shared/workAreas";
import { HOME_COMPUTER } from "../crew/roster";
import { type Seen, see } from "./camera";
import { type Plan, type Stand, slotStand, trayStand } from "./layout";
import { nameLean, sideways } from "./peers";
import type { BoardFrame, TableFrame } from "./table";

// Where the words on the table go and what of it can be pressed: each area
// with its slots and name, each computer with its name, and the trays. The
// stage lays buttons and names there (../crew/CrewPlaces.tsx), so letters stay
// crisp and keep their size however small the table is drawn.

/** A box in px from the scene's middle, and its name's middle. `wide`: the px its name may take. */
export type SpotFrame = {
  /** The part's name: an area, `case` for the trays, `@` and a computer, `family:` and one, `+` and a place. */
  key: string;
  kind: "area" | "computer" | "tray" | "family" | "pile";
  x: number;
  y: number;
  width: number;
  height: number;
  name: { x: number; y: number };
  wide: number;
  /** How far it has come in, 0..1. */
  alpha: number;
};

/** Half a slot box's width, and half a tray's, in world units. */
const BOX_HALF = 1.28;
const TRAY_HALF = 1.55;
/** Px of the window a long name may take past its own area, and at most how many
    times the area: two long ones seldom stand side by side. */
const LONG_NAME = 150;
const NAME_SHARE = 1.5;
/** Px of the window a tray's name takes however small the tray is drawn. */
const LEAST_NAME = 106;
/** Px of the window from a computer to its name's middle, and round a name. */
const NAME_OFF = 18;
const NAME_HALF = 12;

/** The right cartridge of a place's farthest slot box, which has nobody standing behind it. */
function farCorner(plan: Plan, place: string): Stand {
  const boxes = [...plan].filter(([part]) => part.startsWith(`slots:${place}:`));
  const rights = boxes.map((_, box) => slotStand(plan, place, box * 3 + 1));
  return rights.reduce((far, one) =>
    one.y - far.y > 0.01 || (Math.abs(one.y - far.y) <= 0.01 && one.x > far.x) ? one : far,
  );
}

export function spotsOf(
  { plan, fade, boards, piles, lift }: TableFrame,
  scale: number,
): SpotFrame[] {
  const px = 1 / scale;
  const at = (x: number, y: number, z = 0): Seen => {
    const seen = see(x, y, z);
    return { ...seen, y: seen.y - lift };
  };
  const spots: SpotFrame[] = [];
  const tag = (key: string, kind: "family" | "pile", { x, y }: Seen, alpha = 1) =>
    spots.push({ key, kind, x, y, width: 0, height: 0, name: { x, y }, wide: 0, alpha });

  // The GM's own table, on the near edge past the areas.
  const [half = 0, , front = 0] = plan.get("mat") ?? [];
  tag(HOME_COMPUTER, "family", at(half * 0.7, front + 0.2));
  for (const family of WORK_FAMILIES) {
    const [left = 0, , , front = 0] = plan.get(`family:${family}`) ?? [];
    tag(`family:${family}`, "family", at(left + 0.3, front));
  }
  for (const area of WORK_AREA_IDS) {
    const [x = 0, y = 0, own = 0] = plan.get(`name:${area}`) ?? [];
    const boxes = [...plan].filter(([part]) => part.startsWith(`slots:${area}:`));
    const xs = boxes.map(([, box]) => box[0] ?? 0);
    const name = at(x, y);
    const top = at(x, Math.max(...boxes.map(([, box]) => box[1] ?? 0)) + 0.45, 0.95).y;
    const room = own * name.unit * scale;
    const wide = Math.max(room, Math.min(LONG_NAME, room * NAME_SHARE));
    // As wide as its name can be, so a small area is as easy to press as a big one.
    const half = Math.max(
      ((Math.max(...xs) - Math.min(...xs)) / 2 + BOX_HALF) * name.unit,
      (wide / 2) * px,
    );
    spots.push({
      key: area,
      kind: "area",
      x: name.x - half,
      y: top,
      width: half * 2,
      height: name.y + NAME_HALF * px - top,
      name,
      wide,
      alpha: 1,
    });
  }
  const trays = [0, 1].flatMap((tray) => (plan.has(`tray:${tray}`) ? [tray] : []));
  for (const tray of trays) {
    const [x = 0, y = 0] = plan.get(`tray:${tray}`) ?? [];
    const top = at(x, y + 0.7, 0.6);
    const name = at(x, y - 1.02);
    const half = Math.max(TRAY_HALF * name.unit, (LEAST_NAME / 2) * px);
    spots.push({
      key: tray === 0 ? "case" : "case:1",
      kind: "tray",
      x: name.x - half,
      y: top.y,
      width: half * 2,
      height: name.y + NAME_HALF * px - top.y,
      name,
      wide: half * 2 * scale,
      alpha: fade.get(`tray:${tray}`) ?? 1,
    });
  }
  for (const [place, more] of piles) {
    const board = boards.find(({ id }) => place === `@${id}`);
    if (more <= 0 || board?.closed) continue;
    // Beside the last cartridge, never on one: each one shown can still be pointed at.
    const { x, y, z } = place === "case" ? trayStand(plan, 15) : farCorner(plan, place);
    tag(`+${place}`, "pile", at(x + 0.4, y, z + 0.1), board?.slid);
  }
  for (const board of boards) if (board.slid >= 0.5) spots.push(computerSpot(board));
  return spots;

  function computerSpot({ id, side, closed, slid }: BoardFrame): SpotFrame {
    const [x = 0, half = 0, back = 0, front = 0] = plan.get(`board:${id}`) ?? [];
    const [footX = 0, footY = 0] = plan.get(`foot:${id}`) ?? [];
    const near = at(x, front);
    const head = Math.min(at(footX, footY, 1.72).y, at(x, back).y);
    const over = side === "back";
    const [nameWide = 0] = plan.get("names") ?? [];
    // Behind the table and in front of it a board's name may run on past it.
    const wide =
      closed || sideways(side) ? nameWide : Math.max(nameWide + 66, half * 2 * near.unit * scale);
    const nameHalf = (wide / 2) * px;
    const middle = near.x + nameLean(side, half * near.unit, nameHalf);
    const name = { x: middle, y: over ? head - NAME_OFF * px : near.y + NAME_OFF * px };
    const left = Math.min(near.x - half * near.unit, middle - nameHalf);
    const right = Math.max(near.x + half * near.unit, middle + nameHalf);
    const top = over ? name.y - NAME_HALF * px : head;
    const bottom = over ? near.y : name.y + NAME_HALF * px;
    return {
      key: `@${id}`,
      kind: "computer",
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
      name,
      wide,
      alpha: slid,
    };
  }
}
