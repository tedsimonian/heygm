import { useBoardTasks } from "../crew/useCrewBoard";
import { helperOf } from "./helperOf";

/** What the helper on this task is called, such as "art guy" (`helperOf`); undefined while its work names no area. */
export function useHelperOf(taskId: string | null | undefined): string | undefined {
  const tasks = useBoardTasks();
  return helperOf(taskId ? tasks.find((row) => row.id === taskId) : undefined);
}
