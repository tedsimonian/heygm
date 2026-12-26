import { describe, expect, it } from "vitest";
import {
  GAME_TOOLS,
  gameToolOf,
  isPaidTool,
  isPlainKey,
  needsFolder,
  toolStartsOff,
} from "./gameTools";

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

  it("wait for the person's own folder, and take only a key a program line cannot misread", () => {
    expect(needsFolder('unity mcp --project-path "<project folder>"')).toBe(true);
    expect(needsFolder('unity mcp --project-path "/home/me/My Game"')).toBe(false);
    expect(isPlainKey("sk_0aB-9.~+/=")).toBe(true);
    for (const key of ["", "two words", 'a"b', "$(x)", "a;b"]) expect(isPlainKey(key)).toBe(false);
  });
});
