import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { OPENROUTER_PROVIDER_ID } from "@shared/budgetProviders";
import type { ImageGenerationChoice } from "@shared/imageGeneration";
import { afterEach, describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import type { ImageRequest } from "../pi/codexImage";
import { LOCAL_MACHINE_ID, type SessionBinding } from "../session/session";
import { HomeImages } from "./homeImages";
import { OPENROUTER_IMAGE_MODEL, runOpenRouterImage } from "./openRouterImage";

/**
 * A picture paid from an OpenRouter balance (docs/image-generation.md): one
 * request to its images endpoint with the account's key, and the cost it
 * reports booked. Checked against a stand-in on this computer that answers
 * in the shape OpenRouter's API reference gives.
 */

const KEY = ["openrouter", "invented-key"].join("-");
/** The app's tray icon: a real 64 x 64 PNG with transparent pixels. */
const SPRITE = readFileSync(join(__dirname, "../../main/assets/trayIcon.png"));
const MADE = {
  created: 1_767_000_000,
  data: [{ b64_json: SPRITE.toString("base64"), media_type: "image/png" }],
  usage: { prompt_tokens: 40, completion_tokens: 1400, total_tokens: 1440, cost: 0.0422 },
};

type Seen = { path?: string; headers: IncomingHttpHeaders; body: Record<string, unknown> };

const servers: { close: () => void }[] = [];
afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

async function standIn(status: number, answer: unknown) {
  const seen: Seen[] = [];
  const server = createServer((request, response) => {
    let text = "";
    request.on("data", (chunk) => {
      text += chunk;
    });
    request.on("end", () => {
      seen.push({
        ...(request.url ? { path: request.url } : {}),
        headers: request.headers,
        body: JSON.parse(text) as Record<string, unknown>,
      });
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(answer));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  servers.push(server);
  return { seen, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1` };
}

const runtime = {
  getAuth: async (provider: string) =>
    provider === OPENROUTER_PROVIDER_ID ? { auth: { apiKey: KEY } } : undefined,
} as unknown as Parameters<typeof runOpenRouterImage>[0]["runtime"];

const REQUEST: ImageRequest = {
  prompt: "A fox sprite",
  references: [],
  size: "1536x1024",
  background: "transparent",
  format: "png",
};

describe("runOpenRouterImage", () => {
  it("asks for one medium-quality picture in the format, background and shape asked, with the account's key", async () => {
    const { seen, url } = await standIn(200, MADE);
    const outcome = await runOpenRouterImage({ runtime, url }, REQUEST);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.path).toBe("/api/v1/images");
    expect(seen[0]?.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(seen[0]?.body).toEqual({
      model: OPENROUTER_IMAGE_MODEL,
      prompt: "A fox sprite",
      aspect_ratio: "3:2",
      quality: "medium",
      background: "transparent",
      output_format: "png",
      n: 1,
    });
    expect(outcome).toEqual({
      picture: MADE.data[0]?.b64_json,
      usage: { input: 40, output: 1400, cost: 0.0422, costSource: "reported" },
    });
  });

  it("sends reference pictures inside the request, and no shape when the model may choose", async () => {
    const { seen, url } = await standIn(200, MADE);
    await runOpenRouterImage(
      { runtime, url },
      {
        ...REQUEST,
        size: "auto",
        background: "auto",
        format: "jpg",
        references: [{ mimeType: "image/png", data: "QUJD" }],
      },
    );
    expect(seen[0]?.body).toMatchObject({
      output_format: "jpeg",
      input_references: [{ type: "image_url", image_url: { url: "data:image/png;base64,QUJD" } }],
    });
    expect(seen[0]?.body).not.toHaveProperty("aspect_ratio");
  });

  it.each([
    [400, "unsupported"],
    [401, "key"],
    [402, "balance"],
    [403, "refused"],
    [404, "unsupported"],
    [429, "limited"],
    [502, "failed"],
  ] as const)("reads status %i as %s, never OpenRouter's own words", async (status, failure) => {
    const { url } = await standIn(status, { error: { code: status, message: "its own words" } });
    expect(await runOpenRouterImage({ runtime, url }, REQUEST)).toEqual({ failure });
  });

  it("sends nothing without a key, and says so when the answer holds no picture", async () => {
    const { seen, url } = await standIn(200, { created: 1, data: [] });
    const keyless = { getAuth: async () => undefined } as unknown as typeof runtime;
    expect(await runOpenRouterImage({ runtime: keyless, url }, REQUEST)).toEqual({
      failure: "key",
    });
    expect(seen).toEqual([]);
    expect(await runOpenRouterImage({ runtime, url }, REQUEST)).toEqual({ failure: "no-picture" });
  });
});

/** A person with a Free ChatGPT plan and an OpenRouter account, as their home makes a picture. */
describe("a helper's picture on an OpenRouter account", () => {
  async function picture(choice: ImageGenerationChoice) {
    const { seen, url } = await standIn(200, MADE);
    const cwd = join(scratchDir("openrouter-image-"), "work");
    mkdirSync(cwd, { recursive: true });
    const booked: unknown[] = [];
    const images = new HomeImages({
      choice: () => choice,
      signIns: (machineId) =>
        machineId === LOCAL_MACHINE_ID
          ? {
              accounts: [
                {
                  id: "acct-or",
                  providerId: OPENROUTER_PROVIDER_ID,
                  enabled: true,
                  kind: "api_key",
                },
              ],
              allowance: null,
            }
          : null,
      workComputers: () => [],
      sessions: {},
      bindAccount: async (accountId, providerId) => {
        expect(providerId).toBe(OPENROUTER_PROVIDER_ID);
        return { backend: "pi", accountId, runtime } as unknown as SessionBinding;
      },
      availableModels: () => [],
      catalog: () => [],
      openRouterUrl: url,
      paidJobs: { spendJob: () => 0.05 },
      recordUsage: (input) => booked.push(input),
    });
    const answer = await images.generate(
      { taskId: "task-1", cwd, roots: [cwd] },
      { prompt: "A fox sprite", path: "fox.png", background: "transparent" },
    );
    return { answer, booked, seen, file: join(cwd, "fox.png") };
  }

  it("writes the picture and books what it cost, once the person turned OpenRouter on", async () => {
    const { answer, booked, file } = await picture({ openrouter: true });
    expect(answer.text).toContain(
      'generate_image made "fox.png" with OpenRouter: 64 x 64 PNG, with transparent pixels.',
    );
    expect(answer.text).toContain("It cost about $0.04 of the person's OpenRouter balance");
    expect(readFileSync(file).equals(SPRITE)).toBe(true);
    expect(booked).toEqual([
      {
        taskId: "task-1",
        accountId: "acct-or",
        model: { provider: OPENROUTER_PROVIDER_ID, id: OPENROUTER_IMAGE_MODEL },
        usage: { input: 40, output: 1400, cost: 0.0422, costSource: "reported" },
      },
    ]);
  });

  it("sends nothing while OpenRouter is off, as it starts", async () => {
    const { answer, booked, seen, file } = await picture({});
    expect(answer.isError).toBe(true);
    expect(answer.text).toContain("OpenRouter is off under Image generation");
    expect(seen).toEqual([]);
    expect(booked).toEqual([]);
    expect(existsSync(file)).toBe(false);
  });
});
