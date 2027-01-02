import type { SEAT_COMMAND_TOOL_NAME } from "@core/axi/seatCommands";
import type { ClaudeCodingBuiltinCall } from "@core/claude/claudeTaskTools";
import type { buildGmTools } from "@core/orchestrator/gmTools";
import type { HELPER_TOOLS } from "@core/pi/helperTaskTools";
import type { PiCodingBuiltinCall } from "@core/pi/session";
import type { ToolCallOf } from "@core/session/tools";
import type { ActionName, ActionValue } from "@shared/actions";

/**
 * A tool call a stand-in model scripts, typed against the live tool set:
 * the GM's tools as `buildGmTools` builds them, every helper
 * tool in `HELPER_TOOLS`, and the coding builtins of Pi and of the
 * Claude client. Each call's
 * arguments are the static type of that tool's own parameter schema, and
 * an `app_change` value is the one its action-catalog line accepts. A
 * script that names a retired tool, argument or action fails `pnpm
 * typecheck` in the PR checks instead of only the Mac e2e run.
 */
export type ScriptedCall =
  | GmCall
  | SeatCommandCall
  | HelperCall
  | PiCodingBuiltinCall
  | ClaudeCodingBuiltinCall;

type GmTool = ReturnType<typeof buildGmTools>[number];
type HelperBoundTool = NonNullable<ReturnType<(typeof HELPER_TOOLS)[number]["bind"]>>;

/** app_change's value is an open object on the wire; the catalog line types it per action. */
type AppChangeCall = {
  [A in ActionName]: {
    name: "app_change";
    args: { action: A; value: ActionValue<A>; evidence: string; on_words?: boolean };
  };
}[ActionName];

export type GmCall = Exclude<ToolCallOf<GmTool>, { name: "app_change" }> | AppChangeCall;
/** A line of commands as a GM served commands writes it (docs/axi-commands.md). */
export type SeatCommandCall = {
  name: typeof SEAT_COMMAND_TOOL_NAME;
  args: { command: string };
};
export type HelperCall = ToolCallOf<HelperBoundTool>;

export type ScriptedArgs<N extends ScriptedCall["name"]> = Extract<
  ScriptedCall,
  { name: N }
>["args"];

/** A helper's emit_card arguments: each scripted merge card is a helper's. */
export type HelperCardArgs = Extract<HelperCall, { name: "emit_card" }>["args"];

export type ScriptedCardAction = NonNullable<HelperCardArgs["actions"]>[number];

/** A GM call in Ollama's native wire shape, for a local-model stand-in. */
export function nativeCall(id: string, call: GmCall) {
  return { id, function: { name: call.name, arguments: call.args } };
}
