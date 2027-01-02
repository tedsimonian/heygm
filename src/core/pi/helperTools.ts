import type { ToolDefinition } from "@earendil-works/pi-coding-agent";
import { bindTools, type HelperTool, type HelperToolDelegate } from "../session/tools";
import { helperToolsFor } from "./helperTaskTools";
import { piToolsOf } from "./toolSpec";

/**
 * The Pi placement of the shared helper spec. Keep the SDK generator
 * here, not in the spec: Claude reads that same spec without loading Pi.
 */
export function createHelperTools(
  delegate: HelperToolDelegate,
  tools: readonly HelperTool[] = helperToolsFor(),
): ToolDefinition[] {
  return piToolsOf(bindTools(tools, delegate));
}
