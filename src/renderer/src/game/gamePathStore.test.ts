import { afterEach, expect, test, vi } from "vitest";
import { openGame, openGamePath, startAnother, useGamePath } from "./gamePathStore";

/** An answer the test gives when it wants to. */
function later() {
  let resolve: (value: unknown) => void = () => {};
  const promise = new Promise<unknown>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** The window's bridge, whose answers come only when the test gives them. */
function bridge() {
  const list = later();
  const open = later();
  const heygm = {
    game: { list: () => list.promise, memory: async () => null, open: vi.fn(() => open.promise) },
  };
  vi.stubGlobal("window", { ...globalThis.window, heygm });
  return { list, open, asked: heygm.game.open };
}

const LISTED = [{ repoId: "moth", name: "Moth Post", problem: null, past: null }];
const VIEW = { repoId: "moth", kept: true, journey: { step: "prototype", answers: {} } };
const settled = () => new Promise((done) => setTimeout(done, 0));

afterEach(() => {
  vi.unstubAllGlobals();
  useGamePath.setState(useGamePath.getInitialState(), true);
});

test("a game that opens late does not take the person back from My games", async () => {
  const { open } = bridge();
  const opening = openGame("moth");
  startAnother();
  open.resolve(VIEW);
  await opening;
  expect(useGamePath.getState().game).toBeNull();
});

test("a list read late opens no game once the person went to My games", async () => {
  const { list, asked } = bridge();
  openGamePath();
  startAnother();
  list.resolve(LISTED);
  await settled();
  expect(asked).not.toHaveBeenCalled();
});

test("the path opens the game to go on with when nobody moved on", async () => {
  const { list, open } = bridge();
  openGamePath();
  list.resolve(LISTED);
  open.resolve(VIEW);
  await settled();
  expect(useGamePath.getState().game).toEqual(VIEW);
});
