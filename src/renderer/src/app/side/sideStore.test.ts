import { beforeEach, describe, expect, it } from "vitest";
import {
  ACTIVITY,
  CHAT,
  openChat,
  openSide,
  showTwo,
  TASKS,
  tabsShown,
  useSide,
} from "./sideStore";

const shown = () => tabsShown(useSide.getState());

describe("the side place", () => {
  beforeEach(() => useSide.setState(useSide.getInitialState(), true));

  it("is closed until something opens it, and first opens Activity", () => {
    expect(shown()).toEqual([]);
    openSide();
    expect(shown()).toEqual([ACTIVITY]);
  });

  it("opens the tab shown last again", () => {
    openSide(TASKS);
    useSide.setState({ tab: null });
    openSide();
    expect(shown()).toEqual([TASKS]);
  });

  it("shows two different tabs under each other, whichever is first", () => {
    showTwo(true);
    for (const first of [CHAT, ACTIVITY, TASKS, "own-panel"]) {
      openSide(first);
      const [one, two] = shown();
      expect(one).toBe(first);
      expect(two).toBeDefined();
      expect(two).not.toBe(first);
    }
  });

  it("keeps every panel it opened, the second one too, and never the chat", () => {
    openChat();
    showTwo(true);
    openSide(ACTIVITY);
    expect(useSide.getState().opened).toEqual([TASKS, ACTIVITY]);
  });

  it("opens the chat at the round a press named, and at the newest words after that", () => {
    openChat({ round: "r1" });
    expect(useSide.getState().entry).toEqual({ round: "r1" });
    openChat();
    expect(useSide.getState().entry).toEqual({});
  });
});
