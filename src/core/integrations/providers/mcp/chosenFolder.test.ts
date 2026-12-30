import { needsFolder, withFolder } from "@shared/gameTools";
import { expect, it } from "vitest";
import { parseRuns } from "./runs";

const UNITY = 'unity mcp --project-path "<project folder>"';

it.each([
  ["linux", "/home/me/My Game", "/home/me/My Game"],
  ["linux", '/home/me/a "good" $5 game', '/home/me/a "good" $5 game'],
  ["win32", "C:\\Users\\me\\My Game", "C:/Users/me/My Game"],
  ["win32", "\\\\server\\games\\one", "//server/games/one"],
])("on %s, a chosen folder %s reaches the program as one word", (platform, folder, read) => {
  const line = withFolder(UNITY, folder);
  expect(needsFolder(line)).toBe(false);
  expect(parseRuns(line, platform)).toMatchObject({
    command: "unity",
    args: ["mcp", "--project-path", read],
  });
});
