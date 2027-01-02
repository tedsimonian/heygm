import { useBoardTasks } from "../studio/useStudioBoard";
import { helperOf } from "./helperOf";

/** What the helper on this task is called, such as "art guy" (`helperOf`); undefined while the board holds no such task. */
export function useHelperOf(taskId: string | null | undefined): string | undefined {
  const tasks = useBoardTasks();
  return helperOf(taskId ? tasks.find((row) => row.id === taskId) : undefined);
}
