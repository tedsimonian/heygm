import { describe, expect, it } from "vitest";
import {
  GAME_TOOLS,
  gameToolOf,
  isPaidTool,
  isPlainKey,
  needsFolder,
  PLAYER_TOOLS,
  paidJobOf,
  toolStartsOff,
  withFolder,
} from "./gameTools";
import { paidJobEstimate } from "./paidJobs";

const idOf = (server: Parameters<typeof gameToolOf>[0]) => gameToolOf(server)?.id;

describe("the game tools", () => {
  it("know a server by its address, its package or the address its program passes requests to", () => {
    expect(idOf({ url: "https://api.pixellab.ai/mcp" })).toBe("pixellab");
    expect(idOf({ command: ["uvx", "elevenlabs-mcp==0.12.2"] })).toBe("elevenlabs");
    expect(idOf({ command: ["C:\\tools\\elevenlabs-mcp.exe"] })).toBe("elevenlabs");
    expect(idOf({ command: ["python", "-m", "elevenlabs_mcp"] })).toBe("elevenlabs");
    expect(idOf({ command: ["npx", "-y", "@meshy-ai/meshy-mcp-server@0.3.1"] })).toBe("meshy");
    expect(idOf({ command: ["npx", "mcp-remote", "https://mcp.meshy.ai/mcp"] })).toBe("meshy");
    expect(idOf({ command: ["uvx", "--from", "godot-ai==4.6.4", "godot-ai"] })).toBe("godot");
  });

  it("know no other server, nor a lookalike address", () => {
    expect(idOf(undefined)).toBeUndefined();
    expect(idOf({ url: "https://mcp.notion.com/mcp" })).toBeUndefined();
    expect(idOf({ url: "https://api.pixellab.ai.example.com/mcp" })).toBeUndefined();
    expect(idOf({ command: ["npx", "-y", "@example/notes"] })).toBeUndefined();
  });

  it("count every tool outside a paid service's free list as paid, one added later included", () => {
    const paid = (id: string, tool: string) =>
      isPaidTool(
        GAME_TOOLS.find((entry) => entry.id === id),
        tool,
      );
    expect(paid("elevenlabs", "text_to_speech")).toBe(true);
    expect(paid("elevenlabs", "search_voices")).toBe(false);
    expect(paid("pixellab", "create_character")).toBe(true);
    expect(paid("pixellab", "get_character")).toBe(false);
    expect(paid("tripo", "a_tool_added_later")).toBe(true);
    expect(paid("tripo", "tripo_get_task")).toBe(false);
    expect(paid("meshy", "get_balance")).toBe(false);
    expect(paid("unity", "anything")).toBe(false);
    expect(isPaidTool(undefined, "anything")).toBe(false);
  });

  it("start the actions no game needs switched off", () => {
    expect(
      toolStartsOff(gameToolOf({ url: "https://api.pixellab.ai/mcp" }), "delete_tileset"),
    ).toBe(true);
    expect(toolStartsOff(gameToolOf({ command: ["godot-ai"] }), "client_manage")).toBe(true);
    expect(toolStartsOff(gameToolOf({ command: ["godot-ai"] }), "scene_save")).toBe(false);
  });

  it("know the crash tools too, with the actions that write there switched off", () => {
    expect(PLAYER_TOOLS.map(({ id }) => id)).toEqual(["sentry", "bugsplat", "crashlytics"]);
    expect(idOf({ url: "https://mcp.sentry.dev/mcp" })).toBe("sentry");
    expect(idOf({ url: "https://api.bugsplat.com/mcp" })).toBe("bugsplat");
    expect(
      idOf({ command: ["npx", "-y", "firebase-tools@16.0.1", "mcp", "--only", "crashlytics"] }),
    ).toBe("crashlytics");
    expect(idOf({ url: "https://mcp.sentry.dev.example.com/mcp" })).toBeUndefined();
    for (const tool of PLAYER_TOOLS) expect(tool.startsOff?.length).toBeGreaterThan(0);
  });

  it("wait for the person's own folder, and take only a key a program line cannot misread", () => {
    expect(needsFolder('unity mcp --project-path "<project folder>"')).toBe(true);
    expect(needsFolder('unity mcp --project-path "/home/me/My Game"')).toBe(false);
    const unity = 'unity mcp --project-path "<project folder>"';
    expect(withFolder(unity, "/home/me/My Game")).toBe(
      'unity mcp --project-path "/home/me/My Game"',
    );
    expect(withFolder(unity, "C:\\Users\\me\\My Game")).toBe(
      'unity mcp --project-path "C:/Users/me/My Game"',
    );
    expect(isPlainKey("sk_0aB-9.~+/=")).toBe(true);
    for (const key of ["", "two words", 'a"b', "$(x)", "a;b"]) expect(isPlainKey(key)).toBe(false);
  });
});

describe("what a paid call buys", () => {
  const elevenLabs = GAME_TOOLS.find((tool) => tool.id === "elevenlabs");
  const usd = (name: string, input: unknown) => {
    const job = paidJobOf(elevenLabs, name, input);
    return job ? paidJobEstimate([job]) : null;
  };

  it("prices speech, sound effects and music from the call's own input", () => {
    expect(usd("text_to_speech", { text: "a".repeat(1000) })).toBe(0.08);
    expect(usd("text_to_sound_effects", { text: "a door", duration_seconds: 5 })).toBe(0.01);
    expect(usd("text_to_sound_effects", { text: "a door" })).toBe(0.004);
    expect(usd("compose_music", { prompt: "calm", music_length_ms: 120_000 })).toBe(0.3);
  });

  it("knows no price where the input leaves the amount open or the tool is not listed", () => {
    expect(usd("text_to_speech", {})).toBeNull();
    expect(usd("text_to_speech", { text: "" })).toBeNull();
    expect(usd("text_to_sound_effects", { duration_seconds: -1 })).toBeNull();
    expect(usd("compose_music", { prompt: "calm" })).toBeNull();
    expect(usd("compose_music", { composition_plan: {}, music_length_ms: 1000 })).toBeNull();
    expect(usd("speech_to_speech", { text: "hello" })).toBeNull();
    expect(usd("toString", { text: "hello" })).toBeNull();
    expect(usd("text_to_speech", null)).toBeNull();
  });
});
