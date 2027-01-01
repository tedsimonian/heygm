import { helperName } from "@shared/helperNames";
import * as m from "@shared/i18n/messages.generated";
import { namedPlaceOf, type PlacedTask } from "./places";

/**
 * What the helper on a task is called, such as "art guy", or "random guy"
 * while the task names no area. Undefined while the task itself is not known.
 */
export function helperOf(task: PlacedTask | undefined): string | undefined {
  return task && helperName(namedPlaceOf(task) ?? "random");
}

/** The same name where it starts a line of its own, "Art guy", or "Helper" with no task. */
export function helperTitle(task: PlacedTask | undefined): string {
  return titled(helperOf(task));
}

/** A helper's name as a line of its own, whether or not its task is known. */
export function titled(helper: string | undefined): string {
  const [first = "", ...rest] = helper ?? m.taskTabCrewmate();
  return first.toLocaleUpperCase() + rest.join("");
}
