import type { PlaytestKey } from "@shared/playtest";
import { serveProjectFolder } from "../browser/projectServer";
import type { HostPlaytestPage, HostPlaytestPages } from "../host";
import {
  CouldNotTell,
  NotTested,
  now,
  type PageSaves,
  type RunningGame,
  type StartGame,
  within,
} from "./game";
import { gameFile } from "./gameFiles";
import { LogLines } from "./logLines";
import { decodePng } from "./picture";

/**
 * A web game in a hidden page of its own (docs/playtest.md, "Web games"),
 * driven over the browser's protocol. The page opens only the game's own
 * files, served from the built folder on this computer's loopback.
 */

const ANSWER_MS = 4_000;
const FRAME = "heygmFrame";

const KEY_CODES: Partial<Record<PlaytestKey, { key: string; code: string; number: number }>> = {
  ArrowLeft: { key: "ArrowLeft", code: "ArrowLeft", number: 37 },
  ArrowUp: { key: "ArrowUp", code: "ArrowUp", number: 38 },
  ArrowRight: { key: "ArrowRight", code: "ArrowRight", number: 39 },
  ArrowDown: { key: "ArrowDown", code: "ArrowDown", number: 40 },
  Space: { key: " ", code: "Space", number: 32 },
  Enter: { key: "Enter", code: "Enter", number: 13 },
  Escape: { key: "Escape", code: "Escape", number: 27 },
  Tab: { key: "Tab", code: "Tab", number: 9 },
  Shift: { key: "Shift", code: "ShiftLeft", number: 16 },
  Control: { key: "Control", code: "ControlLeft", number: 17 },
  Backspace: { key: "Backspace", code: "Backspace", number: 8 },
};

function keyOf(key: PlaytestKey): { key: string; code: string; number: number; text?: string } {
  const named = KEY_CODES[key];
  if (named) return key === "Space" ? { ...named, text: " " } : named;
  const upper = key.toUpperCase();
  return {
    key,
    code: /\d/.test(key) ? `Digit${key}` : `Key${upper}`,
    number: upper.charCodeAt(0),
    text: key,
  };
}

/**
 * Runs in the page before the game. A frame counts only when the game's own
 * drawing step ran to its end, so a game whose loop died is seen to stop
 * even while its page lives on. A seed makes `Math.random` repeat itself.
 */
function pageScript(seed: number | null): string {
  // i18n-exempt: the report, served to the studio (docs/playtest.md)
  return `(() => {
    const tell = globalThis.${FRAME};
    if (typeof requestAnimationFrame === "function") {
      const ask = requestAnimationFrame.bind(globalThis);
      let last = -1;
      globalThis.requestAnimationFrame = (step) => ask((time) => {
        step(time);
        if (time === last) return;
        last = time;
        tell(String(performance.timeOrigin + performance.now()));
      });
    }
    let state = ${seed === null ? "null" : seed >>> 0};
    if (state !== null) Math.random = () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })()`;
}

const SAVES = "heygmSaves";

/**
 * Puts an earlier visit's saves where the game looks for them, once, and
 * notes each name the game writes: a save nobody wrote again proves nothing
 * about whether this version can read it.
 */
function savesScript(saves: Record<string, string>): string {
  return `(() => {
    if (globalThis !== globalThis.top) return;
    try {
      const wrote = new Set();
      Object.defineProperty(globalThis, "${SAVES}", { value: wrote });
      if (sessionStorage.getItem("${SAVES}") === null) {
        sessionStorage.setItem("${SAVES}", "1");
        for (const [name, text] of Object.entries(${JSON.stringify(saves)})) localStorage.setItem(name, text);
      }
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (name, text) {
        if (this === localStorage) wrote.add(String(name));
        return set.call(this, name, text);
      };
    } catch {}
  })()`;
}

/** Many games save as they close, so the page is told it is about to. */
const READ_SAVES = `(async () => {
  dispatchEvent(new Event("beforeunload"));
  dispatchEvent(new Event("pagehide"));
  return {
    texts: { ...localStorage },
    wrote: [...(globalThis.${SAVES} ?? [])],
    database: (await indexedDB.databases()).length > 0,
  };
})()`;

const RENDERER = `(() => {
  const gl = document.createElement("canvas").getContext("webgl");
  const names = gl && gl.getExtension("WEBGL_debug_renderer_info");
  return gl ? String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : "";
})()`;

/** Programs that draw without a graphics card, by the names they give themselves. */
const DRAWN_BY_PROCESSOR = /swiftshader|llvmpipe|softpipe|basic render|software/i;

type RemoteObject = { value?: unknown; description?: string };

const wordsOf = (args: unknown): string =>
  (Array.isArray(args) ? (args as RemoteObject[]) : [])
    .map((arg) => (arg.value === undefined ? (arg.description ?? "") : String(arg.value)))
    .join(" ");

export function webGames(host: HostPlaytestPages): StartGame {
  return async ({ plan, gameDir, saves }) => {
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    if (!("page" in plan.start)) throw new NotTested("The plan names no page to open.");
    const folder = await gameFile(gameDir, plan.start.folder);
    await gameFile(folder, plan.start.page);
    const server = await serveProjectFolder(folder, { forGame: true });
    const log = new LogLines();
    const outside = new Set<string>();
    const frames: number[] = [];
    let shown = false;
    let end: ReturnType<RunningGame["ended"]> = null;
    let page: HostPlaytestPage | undefined;
    const stop = async (): Promise<void> => {
      await page?.close().catch(() => {});
      server.close();
    };
    try {
      page = await host.open({
        ...plan.screen,
        allow: (url) => {
          if (/^(data|blob|about):/.test(url)) return true;
          const from = URL.canParse(url) ? new URL(url) : null;
          if (from && `${from.protocol.replace("ws", "http")}//${from.host}` === server.origin)
            return true;
          if (outside.size < 20)
            outside.add(from ? `${from.protocol}//${from.host}` : "an address");
          return false;
        },
      });
      const open = page;
      const send = (method: string, params: Record<string, unknown> = {}) =>
        within(open.send(method, params), ANSWER_MS, method);
      open.onEvent((method, params) => {
        if (method === "Runtime.bindingCalled" && params.name === FRAME) {
          const at = Number(params.payload);
          if (Number.isFinite(at)) frames.push(at);
        } else if (method === "Page.frameNavigated") {
          const { parentId } = (params.frame ?? {}) as { parentId?: string };
          if (!parentId) shown = true;
        } else if (method === "Runtime.consoleAPICalled") {
          log.add(`${params.type === "error" ? "ERROR: " : ""}${wordsOf(params.args)}\n`);
        } else if (method === "Runtime.exceptionThrown") {
          const details = params.exceptionDetails as
            | { text?: string; exception?: RemoteObject }
            | undefined;
          log.add(
            `Uncaught error: ${details?.exception?.description ?? details?.text ?? "unknown"}\n`,
          );
        } else if (method === "Network.responseReceived") {
          const response = params.response as { status?: number; url?: string } | undefined;
          if ((response?.status ?? 0) >= 400 && !response?.url?.endsWith("/favicon.ico"))
            log.add(`ERROR: the game asked for ${response?.url}, which is not in its folder\n`);
        }
      });
      open.onGone(() => {
        end ??= { at: now(), code: null, signal: "crashed" };
      });
      await send("Runtime.enable");
      await send("Page.enable");
      await send("Network.enable");
      await send("Performance.enable");
      await send("Emulation.setDeviceMetricsOverride", {
        ...plan.screen,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await send("Runtime.addBinding", { name: FRAME });
      await send("Page.addScriptToEvaluateOnNewDocument", { source: pageScript(plan.seed) });
      if (saves)
        await send("Page.addScriptToEvaluateOnNewDocument", { source: savesScript(saves) });
      const seed = plan.seed === null ? "" : `?seed=${plan.seed}`;
      const path = plan.start.page.split("/").map(encodeURIComponent).join("/");
      // Its answer waits for the page, which a frozen game never gives.
      void open.send("Page.navigate", { url: `${server.origin}/${path}${seed}` }).catch(() => {});
      let button = false;
      return {
        // A picture asked for while the page is still being opened may never be answered.
        ready: async () => shown,
        picture: async () => {
          const shot = (await send("Page.captureScreenshot", { format: "png" })) as {
            data: string;
          };
          return decodePng(Buffer.from(shot.data, "base64"));
        },
        key: async (key, down) => {
          const { number, text, ...names } = keyOf(key);
          await send("Input.dispatchKeyEvent", {
            type: down ? (text ? "keyDown" : "rawKeyDown") : "keyUp",
            ...names,
            windowsVirtualKeyCode: number,
            ...(down && text ? { text } : {}),
          });
        },
        press: async (at, down) => {
          const place = {
            x: Math.round(at.x * (plan.screen.width - 1)),
            y: Math.round(at.y * (plan.screen.height - 1)),
          };
          // i18n-exempt: the report, served to the studio (docs/playtest.md)
          if (down === button) throw new CouldNotTell("The pointer was already there.");
          button = down;
          if (down) await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...place });
          await send("Input.dispatchMouseEvent", {
            type: down ? "mousePressed" : "mouseReleased",
            ...place,
            button: "left",
            clickCount: 1,
          });
        },
        // A page that never asks for a drawing step counts its time some other way.
        frames: () => (frames.length === 0 ? null : frames),
        ended: () => end,
        memoryMb: async () => {
          const { metrics } = (await send("Performance.getMetrics")) as {
            metrics: { name: string; value: number }[];
          };
          const used = metrics.find((metric) => metric.name === "JSHeapUsedSize");
          return used ? used.value / 1e6 : null;
        },
        log: () => log.lines(),
        outside: () => [...outside],
        drawnBy: async () => {
          const answer = (await send("Runtime.evaluate", {
            expression: RENDERER,
            returnByValue: true,
          })) as { result?: RemoteObject };
          const name = String(answer.result?.value ?? "");
          // A browser that offers no 3D drawing at all has no graphics card to use.
          return name === ""
            ? // i18n-exempt: the report, served to the studio (docs/playtest.md)
              { name: "a hidden page without 3D drawing", graphicsCard: false }
            : { name, graphicsCard: !DRAWN_BY_PROCESSOR.test(name) };
        },
        saved: async () => {
          const answer = (await send("Runtime.evaluate", {
            expression: READ_SAVES,
            awaitPromise: true,
            returnByValue: true,
          })) as { result?: RemoteObject; exceptionDetails?: unknown };
          // i18n-exempt: kept in the review trial's notes (docs/review-trial.md)
          if (answer.exceptionDetails) throw new CouldNotTell("The page did not show its saves.");
          return answer.result?.value as PageSaves;
        },
        stop,
      };
    } catch (error) {
      await stop();
      throw error;
    }
  };
}
