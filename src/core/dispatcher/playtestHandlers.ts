import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import type { CoreServices } from "../coreServices";

type PlaytestHandlers = {
  [C in Extract<CoreInvokeChannel, `gm:playtest:${string}`>]: (
    ...args: InvokeRequest<C>
  ) => Promise<InvokeResponse<C>> | InvokeResponse<C>;
};

/** What the person allows the playtester, and what it found (docs/playtest.md, "Permission"). */
export function playtestHandlers({ playtests }: Pick<CoreServices, "playtests">): PlaytestHandlers {
  return {
    "gm:playtest:get": async () => {
      await playtests.ready();
      return playtests.view();
    },
    "gm:playtest:look": (may) => playtests.look(may),
    "gm:playtest:judge": (on) => playtests.setJudge(on),
    "gm:playtest:place": (engine, folder) => playtests.place(engine, folder),
    "gm:playtest:answer": (ask, answer) => playtests.answer(ask, answer),
    "gm:playtest:forget": (game) => playtests.forget(game),
  };
}
