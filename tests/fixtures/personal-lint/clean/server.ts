import type { PanelServerContext } from "@heygm/contracts";

export const actions = {
  async refresh(_args: unknown, context: PanelServerContext) {
    await context.db.set("checks", []);
  },
};
