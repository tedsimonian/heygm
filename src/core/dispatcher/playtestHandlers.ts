import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import type { CoreServices } from "../coreServices";

type PlaytestHandlers = {
  [C in Extract<CoreInvokeChannel, `inf:playtest:${string}`>]: (
    ...args: InvokeRequest<C>
  ) => Promise<InvokeResponse<C>> | InvokeResponse<C>;
};

/** What the person allows the playtester, and what it found (docs/playtest.md, "Permission"). */
export function playtestHandlers({ playtests }: Pick<CoreServices, "playtests">): PlaytestHandlers {
  return {
    "inf:playtest:get": async () => {
      await playtests.ready();
      return playtests.view();
    },
    "inf:playtest:look": (may) => playtests.look(may),
    "inf:playtest:judge": (on) => playtests.setJudge(on),
    "inf:playtest:place": (engine, folder) => playtests.place(engine, folder),
    "inf:playtest:answer": (ask, answer) => playtests.answer(ask, answer),
    "inf:playtest:forget": (game) => playtests.forget(game),
  };
}
