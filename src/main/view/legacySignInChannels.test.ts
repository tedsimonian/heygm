import type { DeviceSignIns } from "@shared/signIns";
import { describe, expect, it } from "vitest";
import { signInRequestForHome } from "./legacySignInChannels";

const MINI_SIGN_INS: DeviceSignIns = {
  deviceId: "mini",
  name: "Mac mini",
  onThisMac: false,
  reach: "in-reach",
  signIns: {
    providers: [],
    accounts: [
      {
        id: "acct-1",
        providerId: "openai-codex",
        kind: "subscription_oauth",
        label: "Work",
        enabled: true,
        connected: false,
        pinned: false,
        createdAt: 1,
      },
      {
        id: "acct-key",
        providerId: "openrouter",
        kind: "api_key",
        label: "Key",
        enabled: true,
        connected: false,
        pinned: false,
        createdAt: 1,
      },
    ],
    quota: null,
  },
};

describe("signInRequestForHome", () => {
  it("passes requests unchanged when the home lists computer-sign-in-channels", async () => {
    const changes = ["computer-sign-in-channels"];
    await expect(
      signInRequestForHome("gm:accounts:custom:profiles", ["mini"], changes),
    ).resolves.toEqual({
      channel: "gm:accounts:custom:profiles",
      args: ["mini"],
    });
    await expect(
      signInRequestForHome(
        "gm:accounts:add",
        ["github-copilot", "oauth", { deviceId: "mini", enterpriseHost: "acme.ghe.com" }],
        changes,
      ),
    ).resolves.toEqual({
      channel: "gm:accounts:add",
      args: ["github-copilot", "oauth", { deviceId: "mini", enterpriseHost: "acme.ghe.com" }],
    });
  });

  it("rewrites unified calls to gm:devices:* aliases for an older home", async () => {
    await expect(
      signInRequestForHome("gm:accounts:custom:profiles", ["mini"], []),
    ).resolves.toEqual({
      channel: "gm:devices:custom:profiles",
      args: ["mini"],
    });
    await expect(
      signInRequestForHome(
        "gm:accounts:custom:review",
        ["https://a.example", "public", null, "mini"],
        [],
      ),
    ).resolves.toEqual({
      channel: "gm:devices:custom:review",
      args: ["mini", "https://a.example", "public"],
    });
    await expect(
      signInRequestForHome("gm:accounts:add", ["openai-codex", "oauth", { deviceId: "mini" }], []),
    ).resolves.toEqual({
      channel: "gm:devices:sign-in",
      args: ["mini", "openai-codex", "oauth"],
    });
    await expect(
      signInRequestForHome(
        "gm:accounts:sign-in",
        ["acct-1", { deviceId: "mini" }],
        [],
        async () => [MINI_SIGN_INS],
      ),
    ).resolves.toEqual({
      channel: "gm:devices:sign-in",
      args: ["mini", "openai-codex", "oauth", "acct-1"],
    });
    await expect(
      signInRequestForHome(
        "gm:accounts:sign-in",
        ["acct-key", { deviceId: "mini" }],
        [],
        async () => [MINI_SIGN_INS],
      ),
    ).resolves.toEqual({
      channel: "gm:devices:sign-in",
      args: ["mini", "openrouter", "api_key", "acct-key"],
    });
    await expect(
      signInRequestForHome("gm:auth:prompt-reply", ["p1", "code", "si1"], []),
    ).resolves.toEqual({
      channel: "gm:devices:sign-in:answer",
      args: ["si1", "p1", "code"],
    });
    await expect(signInRequestForHome("gm:auth:cancel", ["si1"], [])).resolves.toEqual({
      channel: "gm:devices:sign-in:cancel",
      args: ["si1"],
    });
    await expect(
      signInRequestForHome("gm:forges:sign-in", ["github.com", "mini"], []),
    ).resolves.toEqual({
      channel: "gm:devices:forge-sign-in",
      args: ["mini", "github.com"],
    });
  });

  it("refuses calls an older home cannot answer in words", async () => {
    await expect(
      signInRequestForHome(
        "gm:accounts:add",
        ["github-copilot", "oauth", { deviceId: "mini", enterpriseHost: "acme.ghe.com" }],
        [],
      ),
    ).rejects.toThrow("Update HeyGM");
    await expect(
      signInRequestForHome(
        "gm:accounts:sign-in",
        ["missing", { deviceId: "mini" }],
        [],
        async () => [MINI_SIGN_INS],
      ),
    ).rejects.toThrow("Mac mini has no account with that id");
    await expect(signInRequestForHome("gm:forges:cancel", ["mini"], [])).rejects.toThrow(
      "Update HeyGM",
    );
  });
});
