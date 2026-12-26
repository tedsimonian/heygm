import * as m from "./i18n/messages.generated";
import { type McpServerFacts, wildcardMatches } from "./mcpPolicy";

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
  paid?: { free: readonly string[] };
  /** Tools that start switched off when the server is added. */
  startsOff?: readonly string[];
};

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

/** The game tool a server is, by the address it reaches or a package its program line names. */
export function gameToolOf(server: McpServerFacts | undefined): GameTool | undefined {
  if (!server) return undefined;
  const words = "url" in server ? [server.url] : server.command;
  // A program may only pass requests on to the address its line names.
  const hosts = new Set(words.flatMap((word) => hostOf(word) ?? []));
  const packages = new Set("url" in server ? [] : words.map(packageOf));
  return GAME_TOOLS.find(
    (tool) =>
      tool.hosts?.some((host) => hosts.has(host)) ||
      tool.packages?.some((name) => packages.has(name)),
  );
}

/** Whether a call of this tool may cost the person money. */
export function isPaidTool(tool: GameTool | undefined, name: string): boolean {
  return tool?.paid !== undefined && !named(tool.paid.free, name);
}

/** Whether this tool starts switched off when its server is added. */
export function toolStartsOff(tool: GameTool | undefined, name: string): boolean {
  return named(tool?.startsOff ?? [], name);
}

/** Whether a line still holds a `<…>` word the person has to replace. */
export function needsFolder(runs: string): boolean {
  return /<[^<>]+>/.test(runs);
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
