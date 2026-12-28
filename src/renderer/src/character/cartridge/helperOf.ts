import { helperName } from "@shared/helperNames";
import * as m from "@shared/i18n/messages.generated";
import { namedPlaceOf, type PlacedTask } from "./places";

/**
 * What the helper on a task is called, such as "art guy", or undefined while
 * the task names no area: that one is just a helper.
 */
export function helperOf(task: PlacedTask | undefined): string | undefined {
  const place = namedPlaceOf(task);
  return place && helperName(place);
}

/** The same name where it starts a line of its own, "Art guy", or "Helper" with no area. */
export function helperTitle(task: PlacedTask | undefined): string {
  const name = helperOf(task) ?? m.taskTabCrewmate();
  const [first = "", ...rest] = name;
  return first.toLocaleUpperCase() + rest.join("");
}
