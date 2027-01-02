import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import type { Readable, Writable } from "node:stream";
import type { HostPlaytestPages } from "@core/host";
import { chromium } from "@playwright/test";
import { CdpPipe } from "../../src/main/host/chrome/cdpPipe";
import { findChrome } from "../../src/main/host/chrome/findChrome";
import { chromiumTempEnv } from "./browserChromiumTemp";
import { scratchDir } from "./scratchDirs";

/** The Chrome this computer has, Playwright's own first; empty when it has none. */
export function chromeProgram(): string {
  const places = [chromium.executablePath(), findChrome(process.platform, process.env, homedir())];
  return places.find((path) => path && existsSync(path)) ?? "";
}

/** Hidden pages from a Chrome started without a window, in place of the app's own. */
export function chromePages(chrome: string): HostPlaytestPages {
  return {
    open: async ({ width, height, allow }) => {
      const profile = scratchDir("heygm-playtest-chrome-");
      const child = spawn(
        chrome,
        [
          "--headless",
          "--no-sandbox",
          "--remote-debugging-pipe",
          "--no-first-run",
          "--use-angle=swiftshader",
          "--enable-unsafe-swiftshader",
          `--window-size=${width},${height}`,
          `--user-data-dir=${profile}`,
          "about:blank",
        ],
        {
          env: chromiumTempEnv(),
          stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"],
          // A group of its own, so that closing ends Chrome's own processes too.
          detached: process.platform !== "win32",
        },
      );
      const pipe = new CdpPipe(child.stdio[3] as Writable, child.stdio[4] as Readable);
      const { targetInfos } = await pipe.send<{
        targetInfos: { targetId: string; type: string }[];
      }>("Target.getTargets");
      const target = targetInfos.find((each) => each.type === "page");
      const { sessionId } = await pipe.send<{ sessionId: string }>("Target.attachToTarget", {
        targetId: target?.targetId,
        flatten: true,
      });
      const listeners: ((method: string, params: Record<string, unknown>) => void)[] = [];
      pipe.on((method, params, session) => {
        if (session !== sessionId) return;
        if (method === "Fetch.requestPaused") {
          const { url } = params.request as { url: string };
          const { requestId } = params;
          const answer = allow(url)
            ? pipe.send("Fetch.continueRequest", { requestId }, sessionId)
            : pipe.send(
                "Fetch.failRequest",
                { requestId, errorReason: "BlockedByClient" },
                sessionId,
              );
          answer.catch(() => {});
          return;
        }
        for (const listener of listeners) listener(method, params);
      });
      await pipe.send("Fetch.enable", {}, sessionId);
      return {
        send: (method, params) => pipe.send(method, params, sessionId),
        onEvent: (listener) => void listeners.push(listener),
        onGone: (listener) => pipe.onClose(listener),
        close: async () => {
          const ended = new Promise((resolve) => child.once("exit", resolve));
          // One left running writes its profile again after the folder is removed.
          if (process.platform === "win32" || !child.pid) child.kill("SIGKILL");
          else process.kill(-child.pid, "SIGKILL");
          await ended;
          rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
        },
      };
    },
  };
}
