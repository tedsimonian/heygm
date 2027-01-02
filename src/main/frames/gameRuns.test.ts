import { GAME_PIECE_BYTES, GAME_RUN_ID } from "@shared/editors/gamePage";
import { describe, expect, it, vi } from "vitest";
import { GAME_CSP, GameRuns } from "./gameRuns";

/** Intent: docs/live-prototype-security.md, "A game in its editor". */
vi.mock("electron", () => ({ protocol: { handle: vi.fn() } }));

const PAGE = "<!doctype html><html><head><script src=game.js></script></head></html>";
const SONG = Buffer.alloc(GAME_PIECE_BYTES + 10, 7);

function setUp(changed: Record<string, string> | null = {}) {
  const files: Record<string, Buffer> = {
    "index.html": Buffer.from(PAGE),
    "data/guns.json": Buffer.from('{"damage":12}'),
    "song.mp3": SONG,
  };
  const piece = vi.fn(async (_repo: string, path: string, at: number) => {
    const file = files[path];
    if (!file) return null;
    const data = file.subarray(at, at + GAME_PIECE_BYTES).toString("base64");
    return { data, bytes: file.length };
  });
  const runs = new GameRuns({ files: async () => changed, piece });
  const open = async () => {
    const run = await runs.open({ repoId: "r1", id: "guns", data: {} });
    if (!run) throw new Error("the game does not run");
    return run;
  };
  return { runs, open, piece, files };
}

describe("GameRuns", () => {
  it("gives each run an address of its own, and answers nothing at any other", async () => {
    const { runs, open } = setUp();
    const [one, two] = [await open(), await open()];
    expect(one.id).toMatch(GAME_RUN_ID);
    expect(one.url).not.toBe(two.url);
    expect((await runs.answer(one.url)).status).toBe(200);
    runs.close(one.id);
    expect((await runs.answer(one.url)).status).toBe(404);
    expect((await runs.answer(`app-game://${"0".repeat(32)}/`)).status).toBe(404);
  });

  it("serves the page with its starter before every script of its own, and no way out", async () => {
    const { runs, open } = setUp();
    const answer = await runs.answer((await open()).url);
    const page = await answer.text();
    expect(page.startsWith("<!doctype html><html><head><script>")).toBe(true);
    expect(page.indexOf("heygmGame")).toBeLessThan(page.indexOf("game.js"));
    expect(answer.headers.get("content-security-policy")).toBe(GAME_CSP);
    expect(GAME_CSP).not.toMatch(/https?:|\*/);
  });

  it("puts the numbers on the screen in place of the saved ones", async () => {
    const { runs, open } = setUp({ "data/guns.json": '{"damage":80}' });
    const answer = await runs.answer(`${(await open()).url}data/guns.json?v=2`);
    expect(await answer.json()).toEqual({ damage: 80 });
  });

  it("serves a file of more than one piece whole, and a part of it", async () => {
    const { runs, open } = setUp();
    const song = `${(await open()).url}song.mp3`;
    expect(Buffer.from(await (await runs.answer(song)).arrayBuffer())).toEqual(SONG);
    const part = await runs.answer(song, `bytes=${GAME_PIECE_BYTES - 2}-${GAME_PIECE_BYTES + 1}`);
    expect(part.status).toBe(206);
    expect((await part.arrayBuffer()).byteLength).toBe(4);
  });

  it("answers no file that changed while it was read", async () => {
    const { runs, open, piece } = setUp();
    const song = `${(await open()).url}song.mp3`;
    piece.mockImplementation(async (_repo, _path, at) => ({
      data: SONG.subarray(at, at + GAME_PIECE_BYTES).toString("base64"),
      bytes: SONG.length + at,
    }));
    expect((await runs.answer(song)).status).toBe(404);
  });

  it("opens nothing for a game that cannot run, and keeps only a few at once", async () => {
    expect(await setUp(null).runs.open({ repoId: "r1", id: "guns", data: {} })).toBeNull();
    const { runs, open } = setUp();
    const first = await open();
    for (let n = 0; n < 4; n++) await open();
    expect((await runs.answer(first.url)).status).toBe(404);
  });

  it("takes no request that would change something", async () => {
    const { runs, open } = setUp();
    expect((await runs.answer((await open()).url, null, "POST")).status).toBe(405);
  });
});
