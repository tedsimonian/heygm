import { OPENROUTER_PROVIDER_ID } from "@shared/budgetProviders";
import type { GmUsage } from "@shared/events";
import { IMAGE_TIMEOUT_MS, type ImageFailure, type ImageRequest } from "../pi/codexImage";
import type { ModelRuntime } from "../pi/types";
import { readBoundedBody, requestHeaders } from "../quota/http";
import { ASPECT_RATIOS } from "./grokImage";

/**
 * One picture paid from the person's OpenRouter balance
 * (docs/image-generation.md): one request to OpenRouter's images endpoint
 * with the account's own key, and the cost OpenRouter reports for it. Sent
 * only after the person turned the OpenRouter row on.
 */

/** OpenRouter's API, as its image guide names it. */
export const OPENROUTER_API_URL = "https://openrouter.ai/api/v1";

/**
 * OpenAI's faster picture model, which OpenRouter's own image tool uses by
 * default: it makes PNG and JPEG, has a transparent background and takes up
 * to 16 reference pictures.
 */
export const OPENROUTER_IMAGE_MODEL = "openai/gpt-image-2.6-flare";

/** The largest answer read: one picture as base64 JSON is a few megabytes at these sizes. */
const MAX_REPLY_BYTES = 32 * 1024 * 1024;

export type OpenRouterImageInput = {
  runtime: Pick<ModelRuntime, "getAuth">;
  /** OpenRouter's API, or a stand-in's. */
  url?: string;
  fetch?: typeof fetch;
};

export type OpenRouterImageOutcome = {
  /** The picture as base64 in the format asked, when one came back. */
  picture?: string;
  failure?: ImageFailure;
  /** What the request cost, as OpenRouter reported it. */
  usage?: GmUsage;
};

/**
 * The request's body. The quality is always named: left to the model, one
 * picture's price can differ by ten times.
 */
export function openRouterImageBody(request: ImageRequest): Record<string, unknown> {
  const aspect = ASPECT_RATIOS[request.size];
  return {
    model: OPENROUTER_IMAGE_MODEL,
    prompt: request.prompt,
    ...(request.references.length > 0
      ? {
          input_references: request.references.map((image) => ({
            type: "image_url",
            image_url: { url: `data:${image.mimeType};base64,${image.data}` },
          })),
        }
      : {}),
    ...(aspect ? { aspect_ratio: aspect } : {}),
    quality: "medium",
    background: request.background,
    output_format: request.format === "png" ? "png" : "jpeg",
    n: 1,
  };
}

/** A request's cost in dollars and its tokens, as OpenRouter's `usage` reports them. */
function openRouterUsage(usage: unknown): GmUsage | undefined {
  if (!usage || typeof usage !== "object") return undefined;
  const typed = usage as Record<string, unknown>;
  const count = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
  const cost = count(typed.cost);
  if (cost === undefined) return undefined;
  const input = count(typed.prompt_tokens);
  const output = count(typed.completion_tokens);
  return {
    ...(input !== undefined ? { input } : {}),
    ...(output !== undefined ? { output } : {}),
    cost,
    costSource: "reported",
  };
}

/** An HTTP status, read as one of the fixed failures; OpenRouter's own words never reach the helper. */
function failureOfStatus(status: number): ImageFailure {
  if (status === 401) return "key";
  if (status === 402) return "balance";
  if (status === 403) return "refused";
  if (status === 429) return "limited";
  if (status === 400 || status === 404 || status === 413 || status === 422) return "unsupported";
  return "failed";
}

/** One picture: never throws; a failure says why in fixed words. */
export async function runOpenRouterImage(
  input: OpenRouterImageInput,
  request: ImageRequest,
  signal?: AbortSignal,
  timeoutMs = IMAGE_TIMEOUT_MS,
): Promise<OpenRouterImageOutcome> {
  let apiKey: string | undefined;
  try {
    apiKey = (await input.runtime.getAuth(OPENROUTER_PROVIDER_ID))?.auth.apiKey;
  } catch {
    return { failure: "key" };
  }
  if (!apiKey) return { failure: "key" };
  if (signal?.aborted) return { failure: "stopped" };
  const timeout = AbortSignal.timeout(timeoutMs);
  const both = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let response: Response;
  let body: unknown;
  try {
    response = await (input.fetch ?? fetch)(`${input.url ?? OPENROUTER_API_URL}/images`, {
      method: "POST",
      headers: requestHeaders(
        { apiKey, headers: {}, usingOAuth: false },
        { "Content-Type": "application/json" },
      ),
      body: JSON.stringify(openRouterImageBody(request)),
      signal: both,
    });
    const bytes = await readBoundedBody(response, MAX_REPLY_BYTES, both);
    try {
      body = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      body = undefined;
    }
  } catch {
    if (signal?.aborted) return { failure: "stopped" };
    return { failure: timeout.aborted ? "timeout" : "failed" };
  }
  const typed = body && typeof body === "object" ? (body as Record<string, unknown>) : undefined;
  const usage = openRouterUsage(typed?.usage);
  if (!response.ok)
    return { failure: failureOfStatus(response.status), ...(usage ? { usage } : {}) };
  const first = Array.isArray(typed?.data) ? (typed.data[0] as unknown) : undefined;
  const picture =
    first && typeof first === "object" ? (first as Record<string, unknown>).b64_json : undefined;
  return {
    ...(typeof picture === "string" && picture ? { picture } : { failure: "no-picture" }),
    ...(usage ? { usage } : {}),
  };
}
