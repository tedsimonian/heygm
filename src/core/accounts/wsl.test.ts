import { expect, it } from "vitest";
import { hasWsl } from "./wsl";

// docs/claude-client.md, "Claude Code inside WSL".
it("says a Windows PC has WSL only when a distribution of the person's own is listed", async () => {
  const answers: [string, boolean][] = [
    ["Ubuntu\r\n", true],
    ["docker-desktop\r\nUbuntu-24.04\r\n", true],
    [Buffer.from("Ubuntu\r\n", "utf16le").toString("utf8"), true],
    ["docker-desktop\r\ndocker-desktop-data\r\n", false],
    ["\r\n", false],
  ];
  for (const [answer, expected] of answers)
    expect(await hasWsl(async () => answer, "win32")).toBe(expected);
});

it("says no where wsl.exe fails, and never runs it off Windows", async () => {
  const fails = async () => {
    throw new Error("WSL is not installed");
  };
  expect(await hasWsl(fails, "win32")).toBe(false);
  let runs = 0;
  const count = async () => {
    runs += 1;
    return "Ubuntu\n";
  };
  expect(await hasWsl(count, "linux")).toBe(false);
  expect(await hasWsl(count, "darwin")).toBe(false);
  expect(runs).toBe(0);
});
