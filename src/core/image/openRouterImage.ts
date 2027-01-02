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

/**
 * Google's picture model, asked only when the first is not available: another
 * company's, so one company's outage never stops both. It costs about the
 * same and has a transparent background, but takes no quality and no format:
 * it answers a transparent picture as PNG and any other as JPEG.
 */
export const OPENROUTER_BACKUP_IMAGE_MODEL = "google/gemini-nano-banana-3";

/** The models in the order they are asked; the person never picks one. */
const OPENROUTER_IMAGE_MODELS = [OPENROUTER_IMAGE_MODEL, OPENROUTER_BACKUP_IMAGE_MODEL] as const;
type OpenRouterImageModel = (typeof OPENROUTER_IMAGE_MODELS)[number];

/** The largest answer read: one picture as base64 JSON is a few megabytes at these sizes. */
const MAX_REPLY_BYTES = 32 * 1024 * 1024;

export type OpenRouterImageInput = {
  runtime: Pick<ModelRuntime, "getAuth">;
  /** OpenRouter's API, or a stand-in's. */
  url?: string;
  fetch?: typeof fetch;
};

export type OpenRouterImageOutcome = {
  /** The model asked last, which made the picture when one came back. */
  model: string;
  /** The picture as base64, when one came back; the backup model picks its format. */
  picture?: string;
  failure?: ImageFailure;
  /** What the request cost, as OpenRouter reported it. */
  usage?: GmUsage;
};

/**
 * The request's body. What sets the price is always named, the quality or
 * the resolution: left to the model, one picture's price can differ by ten
 * times.
 */
function openRouterImageBody(
  model: OpenRouterImageModel,
  request: ImageRequest,
): Record<string, unknown> {
  const aspect = ASPECT_RATIOS[request.size];
  return {
    model,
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
    ...(model === OPENROUTER_BACKUP_IMAGE_MODEL
      ? { resolution: "1K" }
      : { quality: "medium", output_format: request.format === "png" ? "png" : "jpeg" }),
    background: request.background,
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

/** Which limit stopped a request: the code in `error.metadata.limit_source`, as OpenRouter's limits page lists them. */
function limitSource(body: Record<string, unknown> | undefined): unknown {
  const error = body?.error as { metadata?: { limit_source?: unknown } } | null | undefined;
  return error?.metadata?.limit_source;
}

const KEY_SPENDING_CODES: readonly unknown[] = [
  "openrouter_key_limit",
  "openrouter_guardrail_budget",
  "openrouter_workspace_budget",
];

/** An HTTP status and its limit code, read as one of the fixed failures; OpenRouter's own words never reach the helper. */
function failureOf(status: number, source: unknown): ImageFailure {
  if ((status === 402 || status === 403) && KEY_SPENDING_CODES.includes(source)) return "key-limit";
  if (status === 402 && source === "openrouter_in_flight_budget") return "limited";
  if (status === 401) return "key";
  if (status === 402) return "balance";
  if (status === 403) return "refused";
  if (status === 429) return "limited";
  if (status === 400 || status === 413 || status === 422) return "unsupported";
  if (status === 404 || status >= 500) return "unavailable";
  return "failed";
}

/**
 * One picture: never throws; a failure says why in fixed words. A model that
 * is down, gone or limited passes the request to the next one, within the
 * same time. A declined prompt never does, so the backup is no way around a
 * refusal. OpenRouter bills no failed request.
 */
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
    apiKey = undefined;
  }
  let outcome: OpenRouterImageOutcome = { model: OPENROUTER_IMAGE_MODEL, failure: "key" };
  if (!apiKey) return outcome;
  const timeout = AbortSignal.timeout(timeoutMs);
  for (const model of OPENROUTER_IMAGE_MODELS) {
    const asked = await askModel({ ...input, apiKey, model }, request, timeout, signal);
    outcome = { model, ...asked };
    if (asked.failure !== "unavailable" && asked.failure !== "limited") break;
  }
  return outcome;
}

/** One request to one model. */
async function askModel(
  input: Pick<OpenRouterImageInput, "url" | "fetch"> & {
    apiKey: string;
    model: OpenRouterImageModel;
  },
  request: ImageRequest,
  timeout: AbortSignal,
  signal?: AbortSignal,
): Promise<Omit<OpenRouterImageOutcome, "model">> {
  if (signal?.aborted) return { failure: "stopped" };
  const both = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let response: Response;
  let body: unknown;
  try {
    response = await (input.fetch ?? fetch)(`${input.url ?? OPENROUTER_API_URL}/images`, {
      method: "POST",
      headers: requestHeaders(
        { apiKey: input.apiKey, headers: {}, usingOAuth: false },
        { "Content-Type": "application/json" },
      ),
      body: JSON.stringify(openRouterImageBody(input.model, request)),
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
    return { failure: failureOf(response.status, limitSource(typed)), ...(usage ? { usage } : {}) };
  const first = Array.isArray(typed?.data) ? (typed.data[0] as unknown) : undefined;
  const picture =
    first && typeof first === "object" ? (first as Record<string, unknown>).b64_json : undefined;
  return {
    ...(typeof picture === "string" && picture ? { picture } : { failure: "no-picture" }),
    ...(usage ? { usage } : {}),
  };
}
