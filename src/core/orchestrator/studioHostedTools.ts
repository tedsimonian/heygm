import type { SessionBinding } from "../session/session";
import { studioImages } from "./studioImages";
import type { HelperSpec } from "./studioSession";
import type { StudioSupervisorOptions } from "./studioSupervisorOptions";
import { studioWebSearch } from "./studioWebSearch";

/**
 * The hosted-tool calls a helper session opening now is served, each by
 * its own list in Settings > Intelligence: web search (`studioWebSearch`,
 * docs/web-search.md) and pictures (`studioImages`, docs/image-generation.md).
 */
export function studioHostedTools(
  options: Pick<StudioSupervisorOptions, "webSearch" | "images" | "machines">,
  taskId: string,
  helper: HelperSpec,
  binding: SessionBinding,
): ReturnType<typeof studioWebSearch> & ReturnType<typeof studioImages> {
  return {
    ...studioWebSearch(options, taskId, helper, binding),
    ...studioImages(options, taskId, helper, binding),
  };
}
