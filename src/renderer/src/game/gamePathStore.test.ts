import * as m from "@shared/i18n/messages.generated";
import { afterEach, expect, test, vi } from "vitest";
import { useShellStore } from "../app/store";
import {
  askQuestions,
  justTalk,
  nameWithoutModel,
  openDecisions,
  openGame,
  openGamePath,
  openGameStep,
  startAnother,
  startFromIdea,
  useGamePath,
  writeNewGame,
} from "./gamePathStore";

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
  useShellStore.setState(useShellStore.getInitialState(), true);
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

test("a list read late leaves the person on the step they pressed, with the game's news", async () => {
  const { list, open } = bridge();
  useGamePath.setState({ game: { ...VIEW, kept: false } as never });
  openGamePath();
  openGameStep("demo");
  list.resolve(LISTED);
  open.resolve(VIEW);
  await settled();
  expect(useGamePath.getState()).toMatchObject({
    game: VIEW,
    place: { step: "demo", question: null },
  });
});

test.each([
  ["a step", () => openGameStep("demo"), { place: { step: "demo", question: null }, over: null }],
  [
    "a question",
    () => askQuestions("idea", ["pitch"]),
    { place: { step: "idea", question: "pitch" }, over: null },
  ],
  ["the decisions", () => openDecisions(), { over: "decisions" }],
])("a game that opens late does not take the person from %s", async (_, move, there) => {
  const { open } = bridge();
  Object.assign(window.heygm.game, { notebook: () => new Promise(() => {}) });
  useGamePath.setState({ game: { ...VIEW, kept: false } as never });
  const opening = openGame("moth");
  move();
  open.resolve(VIEW);
  await opening;
  expect(useGamePath.getState()).toMatchObject({ game: VIEW, ...there });
});

test("the path opens the game to go on with when nobody moved on", async () => {
  const { list, open } = bridge();
  openGamePath();
  list.resolve(LISTED);
  open.resolve(VIEW);
  await settled();
  expect(useGamePath.getState().game).toEqual(VIEW);
});

const WORDS = "A cat that delivers letters";

/** A start screen with an idea in its box, and an AI that can answer or none. */
function idea({ gateOpen }: { gateOpen: boolean }) {
  const submit = vi.fn();
  useShellStore.setState({
    view: "game",
    submit,
    firstRun: { gateOpen } as ReturnType<typeof useShellStore.getState>["firstRun"],
  });
  writeNewGame({ idea: { text: WORDS } });
  return submit;
}

test("just talking tells the GM that no game is wanted yet", async () => {
  const submit = idea({ gateOpen: false });
  await justTalk();
  expect(useShellStore.getState().inputText).toBe(m.gameDraftTalk({ words: WORDS }));
  expect(submit).toHaveBeenCalledOnce();
  expect(useGamePath.getState().newGame.idea.text).toBe("");
});

test("with no AI connected, both ways open the page to connect one and keep the idea", async () => {
  for (const go of [justTalk, startFromIdea]) {
    const submit = idea({ gateOpen: true });
    await go();
    expect(useShellStore.getState().view).toBe("home");
    expect(useShellStore.getState().inputText).toBe("");
    expect(submit).not.toHaveBeenCalled();
    expect(useGamePath.getState().newGame.idea.text).toBe(WORDS);
  }
});

test.each([
  ["a name and then the idea", "Moth Post. A moth carries letters.", "Moth Post"],
  ["a sentence", "I want a game where you steer a small ferry", m.gameNameDefault()],
  ["nothing", "  ", m.gameNameDefault()],
])("without a model, %s never gives a sentence as the name", (_, idea, name) => {
  expect(nameWithoutModel(idea)).toBe(name);
});
