import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { PaidJobLimit } from "@shared/paidJobs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { closeOpened, opened, serviceIn, task } from "../../../tests/helpers/mcpIntegrationHome";
import { scratchDir } from "../../../tests/helpers/scratchDirs";

vi.setConfig({ testTimeout: 10_000 });

// The stand-in's start is not about the utility-QoS clamp (tests/helpers/unclampedQos.ts).
vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

afterEach(closeOpened);

const SPEECH = resolve(__dirname, "../../../tests/helpers/speechStandIn.ts");
/** 5,000 characters, listed at $0.40. */
const LINES = { text: "a".repeat(5000) };

async function speechHome(limit: PaidJobLimit | undefined) {
  const root = scratchDir("paid-limit-");
  const settings = { limit };
  const home = serviceIn(root, undefined, undefined, {
    ...(limit ? { paidJobLimit: () => settings.limit ?? limit } : {}),
  });
  opened.push(home);
  await home.service.add("mcp", {
    name: "Voices",
    runs: `'${process.execPath}' '${SPEECH}' elevenlabs-mcp`,
  });
  const speak = (caller: Parameters<typeof home.service.call>[0] = task, input: unknown = LINES) =>
    home.service.call(caller, "Voices", "text_to_speech", input, "The intro, about $0.40.");
  const asks = () =>
    (home.tasks.get("task-1")?.delivery?.writeAsks ?? []).flatMap((ask) =>
      ask.kind === "integration" ? [ask] : [],
    );
  return { ...home, spend: join(root, "paid-spend.json"), settings, speak, asks };
}

const LIMIT: PaidJobLimit = { usd: 1, everyModel: true };

describe("a paid action under the person's limit", () => {
  it("goes while the task's jobs fit it together, says the price, and asks after", async () => {
    const home = await speechHome(LIMIT);
    const first = await home.speak();
    expect(first.refused).toBeUndefined();
    expect(first.text).toContain("spoke 5000");
    expect(first.text).toContain("about $0.40");
    expect((await home.speak()).refused).toBeUndefined();

    // The third would make $1.20.
    expect((await home.speak()).refused).toBe("refused");
    const [ask] = home.asks();
    if (!ask) throw new Error("The call kept no ask.");
    expect(ask).toMatchObject({ paid: true, always: "none" });

    // A yes starts the sum again.
    expect((await home.service.sendAsk("task-1", ask.id, "once")).ok).toBe(true);
    expect((await home.speak()).refused).toBeUndefined();
    expect(JSON.parse(readFileSync(home.spend, "utf8"))).toEqual({ "task-1": 0.4 });
  });

  it("counts a helper's paid pictures and its paid calls in one sum", async () => {
    const home = await speechHome(LIMIT);
    await home.speak();
    await home.speak();
    // $0.80 spoken, so four pictures at $0.05 fit and a fifth does not.
    const pictures = Array.from({ length: 5 }, () =>
      home.service.paid.spendJob("task-1", { service: "openrouter", kind: "image", amount: 1 }),
    );
    expect(pictures).toEqual([0.05, 0.05, 0.05, 0.05, undefined]);
  });

  it("lets no two calls made at once pass it together", async () => {
    const home = await speechHome({ usd: 0.5, everyModel: true });
    const answers = await Promise.all([home.speak(), home.speak(), home.speak()]);
    expect(answers.filter((answer) => !answer.refused)).toHaveLength(1);
  });

  it("starts nothing again on Not now, and follows a limit changed meanwhile", async () => {
    const home = await speechHome(LIMIT);
    await home.speak();
    await home.speak();
    await home.speak();
    const [ask] = home.asks();
    if (!ask) throw new Error("The call kept no ask.");
    await home.service.sendAsk("task-1", ask.id, "deny");
    expect((await home.speak()).refused).toBe("refused");
    home.settings.limit = { usd: null, everyModel: true };
    expect((await home.speak()).refused).toBeUndefined();
  });

  it("asks where the price is open, the sum cannot be read, or no limit is served", async () => {
    const home = await speechHome({ usd: null, everyModel: true });
    const music = await home.service.call(
      task,
      "Voices",
      "compose_music",
      { prompt: "calm" },
      "The title song.",
    );
    expect(music.refused).toBe("refused");
    writeFileSync(home.spend, "{");
    expect((await home.speak()).refused).toBe("refused");

    const unserved = await speechHome(undefined);
    expect((await unserved.speak()).refused).toBe("refused");
  });

  it("asks for the GM, which has no task to add its jobs up in", async () => {
    const home = await speechHome(LIMIT);
    expect((await home.speak({ kind: "gm" })).refused).toBe("refused");
  });
});
