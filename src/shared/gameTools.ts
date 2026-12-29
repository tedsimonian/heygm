import * as m from "./i18n/messages.generated";
import { type McpServerFacts, wildcardMatches } from "./mcpPolicy";
import type { PaidJobKind, PaidJobPart } from "./paidJobs";

/**
 * The game tools Settings → Integrations offers beside the MCP picks
 * (docs/integrations.md, "Game tools"), each an MCP server like any other:
 * what it runs, how its button starts it, which of its actions cost the
 * person money and which start switched off. A server the person added by
 * hand is the same tool when it reaches the same address or program, so its
 * paid actions ask there too.
 */
export type GameTool = {
  id: string;
  name: string;
  /** What it runs, with a `<…>` word where the person's own folder goes. */
  runs: string;
  /**
   * How its button starts it: `connect` at once, its sign-in opening in the
   * browser; `form`, filled in for the person to finish; `key`, the form
   * with a field for the key of the person's own account.
   */
  setup: "connect" | "form" | "key";
  /** The variable its key goes in on a program's line; absent, the key goes with each request to its address. */
  keyVariable?: string;
  /** What to have ready first, said in its form. */
  hint?: () => string;
  /** The hosts and program packages it is known by. */
  hosts?: readonly string[];
  packages?: readonly string[];
  /**
   * It charges the person's account. The tools named here cost nothing; any
   * other tool, one the server adds later included, counts as paid, whatever
   * the server says of it: ElevenLabs marks its paid tools read-only. A `*`
   * in a name stands for any characters.
   */
  paid?: {
    free: readonly string[];
    /**
     * What a call of a tool buys, where its input alone says so and a
     * listed price covers it (`PAID_JOB_PRICES`). A tool not here, or an
     * input that leaves the amount open, has no known price and always asks.
     */
    jobs?: Readonly<Record<string, (input: Record<string, unknown>) => PaidJobPart | undefined>>;
  };
  /** Tools that start switched off when the server is added. */
  startsOff?: readonly string[];
};

const elevenLabs = (kind: PaidJobKind, amount: number): PaidJobPart => ({
  service: "elevenlabs",
  kind,
  amount,
});

// i18n-exempt: product names, what they run and their tools' own names
export const GAME_TOOLS: readonly GameTool[] = [
  {
    id: "unity",
    name: "Unity",
    runs: 'unity mcp --project-path "<project folder>"',
    setup: "form",
    hint: () => m.integrationsGameUnity(),
  },
  {
    id: "unreal",
    name: "Unreal Engine",
    runs: "http://127.0.0.1:8000/mcp",
    setup: "form",
    hint: () => m.integrationsGameUnreal(),
  },
  {
    id: "godot",
    name: "Godot",
    runs: "uvx --from godot-ai==4.6.4 godot-ai attach --disable-telemetry",
    setup: "form",
    hint: () => m.integrationsGameGodot(),
    packages: ["godot-ai"],
    // It edits the settings of other AI apps on the computer.
    startsOff: ["client_manage"],
  },
  {
    id: "blender",
    name: "Blender",
    runs: 'uv --directory "<mcp folder>" run blender-mcp',
    setup: "form",
    hint: () => m.integrationsGameBlender(),
  },
  {
    id: "pixellab",
    name: "PixelLab",
    runs: "https://api.pixellab.ai/mcp",
    setup: "key",
    hosts: ["api.pixellab.ai"],
    packages: ["pixellab-mcp"],
    paid: { free: ["get_*", "list_*"] },
    startsOff: ["delete_*"],
  },
  {
    id: "tripo",
    name: "Tripo",
    runs: "https://msapi.tripo3d.ai/mcp",
    setup: "connect",
    hosts: ["msapi.tripo3d.ai"],
    packages: ["tripo-cli", "tripo-mcp"],
    paid: { free: ["tripo_get_*", "tripo_list_*"] },
  },
  {
    id: "elevenlabs",
    name: "ElevenLabs",
    runs: "uvx elevenlabs-mcp==0.12.2",
    setup: "key",
    keyVariable: "ELEVENLABS_API_KEY",
    hint: () => m.integrationsGameElevenLabs(),
    hosts: ["api.elevenlabs.io"],
    packages: ["elevenlabs-mcp"],
    paid: {
      free: [
        "check_subscription",
        "get_agent",
        "get_conversation",
        "get_voice",
        "list_agents",
        "list_conversations",
        "list_models",
        "list_phone_numbers",
        "play_audio",
        "search_voice_library",
        "search_voices",
      ],
      jobs: {
        text_to_speech: ({ text }) =>
          typeof text === "string" ? elevenLabs("voice", text.length / 1000) : undefined,
        // It makes 2 seconds when the call names no length.
        text_to_sound_effects: ({ duration_seconds: seconds = 2 }) =>
          typeof seconds === "number" ? elevenLabs("sound", seconds / 60) : undefined,
        // With no length the service picks one, so the price is open.
        compose_music: ({ music_length_ms: ms, composition_plan: plan }) =>
          typeof ms === "number" && !plan ? elevenLabs("music", ms / 60_000) : undefined,
      },
    },
    startsOff: ["make_outbound_call", "voice_clone"],
  },
  {
    id: "meshy",
    name: "Meshy",
    runs: "https://mcp.meshy.ai/mcp",
    setup: "connect",
    hosts: ["mcp.meshy.ai"],
    packages: ["meshy-mcp-server"],
    paid: { free: ["get_*", "list_*", "create_upload", "show_model", "open_meshy_studio"] },
  },
];

/**
 * The crash tools a game's player messages can be gathered from
 * (docs/integrations.md, "Player messages and crash reports"), each an MCP
 * server like the game tools above. HeyGM only reads there, so every action
 * that writes starts switched off.
 */
// i18n-exempt: product names, what they run and their tools' own names
export const PLAYER_TOOLS: readonly GameTool[] = [
  {
    id: "sentry",
    name: "Sentry",
    runs: "https://mcp.sentry.dev/mcp",
    setup: "connect",
    hosts: ["mcp.sentry.dev"],
    startsOff: ["create_*", "update_*", "add_*", "delete_*"],
  },
  {
    id: "bugsplat",
    name: "BugSplat",
    runs: "https://api.bugsplat.com/mcp",
    setup: "connect",
    hint: () => m.integrationsGameBugSplat(),
    hosts: ["api.bugsplat.com"],
    packages: ["bugsplat-mcp"],
    startsOff: ["create-*", "add-*", "remove-*", "set-*", "post-*", "reprocess-*"],
  },
  {
    id: "crashlytics",
    name: "Firebase Crashlytics",
    runs: "npx -y firebase-tools@16.0.1 mcp --only crashlytics",
    setup: "form",
    hint: () => m.integrationsGameCrashlytics(),
    packages: ["firebase-tools"],
    startsOff: ["crashlytics_create_*", "crashlytics_update_*", "crashlytics_delete_*"],
  },
];

/** The game tool a server is, by the address it reaches or a package its program line names. */
export function gameToolOf(server: McpServerFacts | undefined): GameTool | undefined {
  if (!server) return undefined;
  const words = "url" in server ? [server.url] : server.command;
  // A program may only pass requests on to the address its line names.
  const hosts = new Set(words.flatMap((word) => hostOf(word) ?? []));
  const packages = new Set("url" in server ? [] : words.map(packageOf));
  return [...GAME_TOOLS, ...PLAYER_TOOLS].find(
    (tool) =>
      tool.hosts?.some((host) => hosts.has(host)) ||
      tool.packages?.some((name) => packages.has(name)),
  );
}

/** The tools that make art and sound, which Settings lists apart from what else is connected. */
const ART_TOOL_IDS: ReadonlySet<string> = new Set([
  "blender",
  "pixellab",
  "tripo",
  "elevenlabs",
  "meshy",
]);

/** Whether a connection's row, by what it runs or the host it reaches, is one of the art and sound tools. */
export function isArtConnection(row: {
  runs?: string | undefined;
  runsAt?: { kind: "program" } | { kind: "address"; host: string } | undefined;
}): boolean {
  const tool = gameToolOf(
    row.runsAt?.kind === "address"
      ? { url: `https://${row.runsAt.host}` }
      : { command: (row.runs ?? "").split(/[\s"']+/).filter(Boolean) },
  );
  return tool !== undefined && isArtTool(tool);
}

export function isArtTool(tool: Pick<GameTool, "id">): boolean {
  return ART_TOOL_IDS.has(tool.id);
}

/** Whether a call of this tool may cost the person money. */
export function isPaidTool(tool: GameTool | undefined, name: string): boolean {
  return tool?.paid !== undefined && !named(tool.paid.free, name);
}

/** What a call of a paid tool buys, or undefined when no listed price covers it. */
export function paidJobOf(
  tool: GameTool | undefined,
  name: string,
  input: unknown,
): PaidJobPart | undefined {
  const jobs = tool?.paid?.jobs;
  if (!jobs || !Object.hasOwn(jobs, name)) return undefined;
  if (typeof input !== "object" || input === null || Array.isArray(input)) return undefined;
  return jobs[name]?.(input as Record<string, unknown>);
}

/** Whether this tool starts switched off when its server is added. */
export function toolStartsOff(tool: GameTool | undefined, name: string): boolean {
  return named(tool?.startsOff ?? [], name);
}

/** Whether a line still holds a `<…>` word the person has to replace. */
export function needsFolder(runs: string): boolean {
  return /<[^<>]+>/.test(runs);
}

/**
 * A tool's line with the folder the person chose in place of its `<…>` word,
 * which the line holds in double quotes. A Windows path's backslashes become
 * the slashes its programs read too, so none reads as an escape.
 */
export function withFolder(runs: string, folder: string): string {
  const windows = /^([a-z]:)?\\/i.test(folder);
  const path = windows ? folder.replaceAll("\\", "/") : folder.replace(/["\\$`]/g, "\\$&");
  return runs.replace(/<[^<>]+>/, () => path);
}

/** A key as an account page gives it: one word, with nothing a program line reads as more than a value. */
export function isPlainKey(key: string): boolean {
  return /^[\w.:~+/=-]{1,4096}$/.test(key);
}

function named(patterns: readonly string[], name: string): boolean {
  return patterns.some((pattern) => wildcardMatches(pattern, name));
}

function hostOf(word: string): string | undefined {
  if (!/^https?:\/\//i.test(word)) return undefined;
  try {
    return new URL(word).hostname;
  } catch {
    return undefined;
  }
}

/** `@scope/name@1.2`, `name==1.2`, `C:\bin\name.exe` and `py_name` as the package's plain name. */
function packageOf(word: string): string {
  return (word.split(/[\\/]/).pop() ?? "")
    .replace(/(?:[=<>~!]=|@).*$/, "")
    .replace(/\.(?:exe|cmd)$/i, "")
    .toLowerCase()
    .replaceAll("_", "-");
}
