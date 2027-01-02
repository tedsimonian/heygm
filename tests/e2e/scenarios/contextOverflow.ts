import type { Scenario } from "../mockProvider";

/** A service refusal the client must compact or renew out of, once per stand-in. */
export const CONTEXT_OVERFLOW_PROMPT_MARKER = "recover this overlong conversation";

/**
 * The first GM turn that carries the marker is refused as too long,
 * the way Anthropic's API refuses a conversation past its window. The
 * stand-in answers every later turn as usual.
 */
export const contextOverflow: Scenario = () => {
  let overflowed = false;
  return ({ isGm, latestUserTail }) => {
    if (overflowed || !isGm || !latestUserTail.includes(CONTEXT_OVERFLOW_PROMPT_MARKER))
      return undefined;
    overflowed = true;
    return {
      refusal: {
        status: 400,
        error: {
          type: "invalid_request_error",
          message: "prompt is too long: 321193 tokens > 300000 maximum",
        },
      },
    };
  };
};
