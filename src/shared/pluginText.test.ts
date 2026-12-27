import { describe, expect, it } from "vitest";
import { readGitSpec, typedSource } from "./pluginText";

describe("what a person types to add a plugin", () => {
  it.each([
    ["/home/me/skill", { source: "path", spec: "/home/me/skill" }],
    ["~/skills/one", { source: "path", spec: "~/skills/one" }],
    ['"C:\\Users\\Me\\My skill"', { source: "path", spec: "C:\\Users\\Me\\My skill" }],
    ["https://github.com/a/b", { source: "git", spec: "https://github.com/a/b" }],
    ["git@github.com:a/b.git", { source: "git", spec: "git@github.com:a/b.git" }],
    ["a/b", { source: "git", spec: "https://github.com/a/b" }],
    ["github.com/a/b/tree/main/c", { source: "git", spec: "https://github.com/a/b/tree/main/c" }],
    ["npm:@acme/kit@1.0.0", { source: "npm", spec: "@acme/kit@1.0.0" }],
    ["http://plain.example/a", null],
    ["ext::sh -c x", null],
    ["-a/b c", null],
    ["", null],
  ])("reads %s", (typed, source) => expect(typedSource(typed)).toEqual(source));

  it.each([
    ["https://github.com/a/b#v1", { address: "https://github.com/a/b", ref: "v1" }],
    ["https://github.com/a/b/tree/main", { address: "https://github.com/a/b", ref: "main" }],
    [
      "https://github.com/a/b/blob/main/skills/my%20one/SKILL.md",
      { address: "https://github.com/a/b", ref: "main", folder: "skills/my one" },
    ],
  ])("reads the git address %s", (spec, read) => expect(readGitSpec(spec)).toEqual(read));
});
