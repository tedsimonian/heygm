import { describe, expect, it } from "vitest";
import { splitTaskKey, TASK_KEYS_MAX, taskKeyParts, taskKeysIn } from "./taskKeys";

describe("taskKeysIn", () => {
  it("finds every key, once each, in order", () => {
    expect(taskKeysIn("PI3-572 and F13-572 (FM3K-1), then PI3-572 again; SCR-3. AB-90's")).toEqual([
      "PI3-572",
      "F13-572",
      "FM3K-1",
      "SCR-3",
      "AB-90",
    ]);
  });

  it("reads keys in markup and in the text around tags", () => {
    expect(
      taskKeysIn('<p>See <code>PI3-594</code>,<span class="gm-mono">SCR-2</span></p>'),
    ).toEqual(["PI3-594", "SCR-2"]);
  });

  it("leaves words that only look like keys", () => {
    expect(
      taskKeysIn(
        "pi3-572 PI3-594-plan card-PI3-594 xPI3-1 PI3_1 ABCDE-1 A-1 PI3- -12 PI3-1a 2026-10-03",
      ),
    ).toEqual([]);
  });

  it("stops at TASK_KEYS_MAX", () => {
    const text = Array.from({ length: TASK_KEYS_MAX + 5 }, (_, n) => `SCR-${n + 1}`).join(" ");
    const keys = taskKeysIn(text);
    expect(keys).toHaveLength(TASK_KEYS_MAX);
    expect(keys.at(-1)).toBe(`SCR-${TASK_KEYS_MAX}`);
  });
});

describe("taskKeyParts", () => {
  it("cuts out only the keys it is told to link, keeping every other word as written", () => {
    const known = new Set(["PI3-12", "SCR-3"]);
    expect(
      taskKeyParts("PI3-12 waits on SCR-3, not F13-572 or PI3-12-plan; then PI3-12.", (key) =>
        known.has(key),
      ),
    ).toEqual([
      { key: "PI3-12" },
      { text: " waits on " },
      { key: "SCR-3" },
      { text: ", not F13-572 or PI3-12-plan; then " },
      { key: "PI3-12" },
      { text: "." },
    ]);
  });

  it("leaves words with no linked key whole", () => {
    expect(taskKeyParts("SCR-3 is its own key", () => false)).toEqual([
      { text: "SCR-3 is its own key" },
    ]);
    expect(taskKeyParts("", () => true)).toEqual([]);
  });
});

// The person's ask for #311's plan: "split the task key to two parts. the
// project key part hover previews the project, and the number part hover
// previews the task".
describe("splitTaskKey", () => {
  it("cuts a key into its project part and its number part, the number keeping the hyphen", () => {
    expect(splitTaskKey("HGM-9854")).toEqual({ project: "HGM", number: "-9854" });
    expect(splitTaskKey("PI3-1")).toEqual({ project: "PI3", number: "-1" });
  });

  it("cuts nothing that is not one whole key", () => {
    expect(splitTaskKey("GM")).toBeNull();
    expect(splitTaskKey("hgm-9854")).toBeNull();
    expect(splitTaskKey("HGM-9854-plan")).toBeNull();
    expect(splitTaskKey("")).toBeNull();
  });
});
