import { randomBytes } from "node:crypto";
import { extname } from "node:path";
import { CONTENT_TYPES } from "@core/browser/projectServer";
import { APP_GAME_SCHEME } from "@shared/csp";
import {
  GAME_PIECE_BYTES,
  type GamePiece,
  type GameRun,
  type GameRunAsk,
  type GameRunFiles,
  gameRunUrl,
} from "@shared/editors/gamePage";
import { type CustomScheme, protocol } from "electron";
import { mediaResponse } from "./mediaResponse";

/**
 * A game's own page running in its editor (docs/game-editors.md, "The running
 * game"; docs/live-prototype-security.md, "A game in its editor"). Every run
 * is an origin of its own, `app-game://<id>/`, that answers only files beside
 * the game's page, each read through the core, so it works on the home and on
 * a view alike. The numbers on the screen stand in for the saved ones, and
 * nothing is written.
 */

export const gameScheme: CustomScheme = {
  scheme: APP_GAME_SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
};

/** At most this many runs are open at once, the oldest going first: one shows, one is starting. */
const MAX_RUNS = 4;
const PAGE = "index.html";

/** The game's own files and what it makes itself; no address anywhere else. */
export const GAME_CSP =
  "default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; form-action 'none'; frame-src 'none'";

/** Tells the editor once that the game drew, or what it threw first. */
const STARTER = `<script>(() => {
  let told = false;
  const tell = (say) => { if (!told) { told = true; parent.postMessage(say, "*"); } };
  addEventListener("error", (event) => {
    if (event.message) tell({ heygmGame: "broke", why: String(event.message).slice(0, 300) });
  });
  addEventListener("load", () => setTimeout(() => tell({ heygmGame: "drew" }), 300));
})();</script>`;

type Core = {
  files(ask: GameRunAsk): Promise<GameRunFiles | null>;
  piece(repoId: string, path: string, offset: number): Promise<GamePiece | null>;
};
type Run = { repoId: string; files: GameRunFiles };

export class GameRuns {
  private readonly runs = new Map<string, Run>();

  constructor(
    private readonly core: Core,
    private readonly mint: () => string = () => randomBytes(16).toString("hex"),
  ) {}

  async open(ask: GameRunAsk): Promise<GameRun | null> {
    const files = await this.core.files(ask);
    if (!files) return null;
    const id = this.mint();
    this.runs.set(id, { repoId: ask.repoId, files });
    for (const oldest of this.runs.keys()) {
      if (this.runs.size <= MAX_RUNS) break;
      this.runs.delete(oldest);
    }
    return { id, url: gameRunUrl(id) };
  }

  close(id: string): void {
    this.runs.delete(id);
  }

  async answer(url: string, range: string | null = null, method = "GET"): Promise<Response> {
    const none = () => new Response(null, { status: 404 });
    const at = URL.canParse(url) ? new URL(url) : null;
    const run = at && this.runs.get(at.host);
    if (!run) return none();
    if (method !== "GET" && method !== "HEAD") return new Response(null, { status: 405 });
    let path: string;
    try {
      path = decodeURIComponent(at.pathname).replace(/^\/+/, "");
    } catch {
      return none();
    }
    if (path === "" || path.endsWith("/")) path += PAGE;
    try {
      const changed = run.files[path];
      if (changed !== undefined) return answered(path, Buffer.from(changed));
      const first = await this.core.piece(run.repoId, path, 0);
      if (!first) return none();
      if (path === PAGE) {
        const page = (await this.bytes(run, path, first, 0, first.bytes)).toString("utf8");
        return answered(path, Buffer.from(withStarter(page)));
      }
      const type = typeOf(path);
      // A sound or a film asks for a part of its file; anything else is answered whole.
      if (range)
        return await mediaResponse(range, first.bytes, type, async ({ start, end }) =>
          this.bytes(run, path, first, start, end + 1).then((data) => data as BodyInit),
        );
      return answered(path, await this.bytes(run, path, first, 0, first.bytes));
    } catch {
      return none();
    }
  }

  private async bytes(
    run: Run,
    path: string,
    first: GamePiece,
    from: number,
    to: number,
  ): Promise<Buffer> {
    const parts: Buffer[] = [];
    for (let at = from - (from % GAME_PIECE_BYTES); at < to; at += GAME_PIECE_BYTES) {
      const piece = at === 0 ? first : await this.core.piece(run.repoId, path, at);
      // A file rewritten while it is read would be half of each.
      if (piece?.bytes !== first.bytes) throw new Error("the file changed");
      const data = Buffer.from(piece.data, "base64");
      parts.push(data.subarray(Math.max(0, from - at), Math.max(0, to - at)));
    }
    return Buffer.concat(parts);
  }
}

const typeOf = (path: string) =>
  CONTENT_TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";

const answered = (path: string, data: Buffer) =>
  new Response(data as BodyInit, {
    headers: {
      "content-type": typeOf(path),
      "content-length": String(data.byteLength),
      "content-security-policy": GAME_CSP,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

/** Before every script of the page's own, and after its doctype, so it draws as it always does. */
function withStarter(page: string): string {
  const head =
    /<head[^>]*>/i.exec(page) ?? /<html[^>]*>/i.exec(page) ?? /<!doctype[^>]*>/i.exec(page);
  const at = head ? head.index + head[0].length : 0;
  return page.slice(0, at) + STARTER + page.slice(at);
}

export function handleGameProtocol(runs: GameRuns): void {
  protocol.handle(APP_GAME_SCHEME, (request) =>
    runs.answer(request.url, request.headers.get("range"), request.method),
  );
}
