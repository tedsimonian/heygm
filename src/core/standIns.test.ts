import { describe, expect, it } from "vitest";
import { readStandIns } from "./standIns";

/**
 * The stand-ins the app wiring reads, held in one module when the wiring was
 * split into its owners (a plan), and the rule that module states
 * (src/core/standIns.ts): a packaged app reads none of them, whatever the
 * environment says, so a build anyone runs cannot be pointed anywhere else.
 * An unpackaged run reads each by its environment name, and drops what is
 * blank or out of range.
 */

/** Every stand-in this run can name, each set to a value the read keeps. */
const NAMED = {
  HEYGM_EARLY_LAUNCH_MS: "2500",
  HEYGM_OPEN_FOR_MS: "3600000",
  HEYGM_INBOX_GRACE_MS: "40",
  HEYGM_DISK_FREE_GIB: "200",
  HEYGM_QUOTA_FIXTURE_DIR: " /fixtures/quota ",
  HEYGM_AWS_CLI: " /fixtures/aws ",
  HEYGM_PLACED_CLAUDE_POLICY_FIXTURE: " /fixtures/policy.json ",
  HEYGM_CLAUDE_POLICY_FIXTURE: " /fixtures/claude-policy.json ",
  HEYGM_MANAGED_CLAUDE_SETTINGS_FIXTURE: " /fixtures/managed-settings.json ",
  HEYGM_MANAGED_POLICY_DIR: " /fixtures/managed-policy ",
  HEYGM_CLAUDE_USAGE_URL: "http://127.0.0.1:9/claude",
  HEYGM_GROK_USAGE_URL: "http://127.0.0.1:9/grok",
  HEYGM_GROK_KEY_URL: "http://127.0.0.1:9/grok-key",
  HEYGM_KIMI_USAGE_URL: "http://127.0.0.1:9/kimi",
  HEYGM_COPILOT_USAGE_URL: "http://127.0.0.1:9/copilot",
  HEYGM_OPENCODE_GO_USAGE_URL: "http://127.0.0.1:9/opencode-go",
  HEYGM_STARTERS_URL: "http://127.0.0.1:9/starters.json",
  HEYGM_LISTINGS_URL: "http://127.0.0.1:9/index.json",
  HEYGM_PI_CATALOG_URL: "http://127.0.0.1:9/pi-dev",
  HEYGM_CONNECTION_LOOPBACK_PORT: "40123",
  HEYGM_STAND_IN_ADDRESSES: " 192.168.1.20 , ,fd00::20",
  HEYGM_JOINS_FROM_ANOTHER_MAC: "1",
  HEYGM_STAND_IN_NETWORK_NAME: "studio",
  HEYGM_PUBLISHED_TAP: "example/tap",
  HEYGM_SSH: "/stand-ins/ssh",
  HEYGM_DNS_SD: "/stand-ins/dns-sd",
  HEYGM_PRIVACY_LOG: "/stand-ins/log",
  HEYGM_STAND_IN_INTEGRATION: "/stand-ins/events",
  HEYGM_INBOX_LINK_DIR: "/stand-ins/bin",
  HEYGM_JEV_URL: "http://127.0.0.1:9/jev",
  HEYGM_GEMINI_DECISIONS_URL: "http://127.0.0.1:9/gemini",
  HEYGM_OPENROUTER_DECISIONS_BASE_URL: "http://127.0.0.1:9/openrouter",
  HEYGM_OPENCODE_GO_DECISIONS_BASE_URL: "http://127.0.0.1:9/opencode-go-decisions",
  HEYGM_RELEASE_NOTES_DIR: "/stand-ins/notes",
};

describe("readStandIns", () => {
  it("reads nothing in a packaged app, whatever the environment names", () => {
    expect(readStandIns(true, NAMED)).toEqual({ joinsFromAnotherMac: false });
  });

  it("reads every stand-in an unpackaged run names, trimmed", () => {
    expect(readStandIns(false, NAMED)).toEqual({
      earlyLaunchMs: 2500,
      openForMs: 3_600_000,
      inboxGraceMs: 40,
      diskFreeBytes: 214_748_364_800,
      quotaFixtureDir: "/fixtures/quota",
      awsCli: "/fixtures/aws",
      placedClaudePolicy: "/fixtures/policy.json",
      claudePolicy: "/fixtures/claude-policy.json",
      managedClaudeSettings: "/fixtures/managed-settings.json",
      policyDir: "/fixtures/managed-policy",
      quotaEndpoints: {
        claudeUsageUrl: "http://127.0.0.1:9/claude",
        grokUsageUrl: "http://127.0.0.1:9/grok",
        grokKeyUrl: "http://127.0.0.1:9/grok-key",
        kimiUsageUrl: "http://127.0.0.1:9/kimi",
        copilotUsageUrl: "http://127.0.0.1:9/copilot",
        openCodeGoUsageUrl: "http://127.0.0.1:9/opencode-go",
      },
      startersUrl: "http://127.0.0.1:9/starters.json",
      listingsUrl: "http://127.0.0.1:9/index.json",
      piCatalogUrl: "http://127.0.0.1:9/pi-dev",
      loopbackPort: 40123,
      addresses: ["192.168.1.20", "fd00::20"],
      joinsFromAnotherMac: true,
      networkName: "studio",
      publishedTap: "example/tap",
      ssh: "/stand-ins/ssh",
      dnsSd: "/stand-ins/dns-sd",
      privacyLog: "/stand-ins/log",
      integrationDir: "/stand-ins/events",
      inboxLinkDir: "/stand-ins/bin",
      jevUrl: "http://127.0.0.1:9/jev",
      geminiUrl: "http://127.0.0.1:9/gemini",
      openRouterDecisionsBaseUrl: "http://127.0.0.1:9/openrouter",
      openCodeGoDecisionsBaseUrl: "http://127.0.0.1:9/opencode-go-decisions",
      releaseNotesDir: "/stand-ins/notes",
    });
  });

  it("names nothing for a run that sets nothing", () => {
    const read = readStandIns(false, {});
    expect(read.joinsFromAnotherMac).toBe(false);
    expect(Object.values(read.quotaEndpoints ?? {}).filter(Boolean)).toEqual([]);
    expect(
      Object.entries(read).filter(
        ([name, value]) =>
          name !== "joinsFromAnotherMac" && name !== "quotaEndpoints" && value !== undefined,
      ),
    ).toEqual([]);
  });

  it("drops a blank text, a number out of range and a join that is not 1", () => {
    const read = readStandIns(false, {
      HEYGM_EARLY_LAUNCH_MS: "0",
      HEYGM_INBOX_GRACE_MS: "soon",
      HEYGM_DISK_FREE_GIB: "0",
      HEYGM_CONNECTION_LOOPBACK_PORT: "65536",
      HEYGM_STAND_IN_ADDRESSES: " , ",
      HEYGM_JOINS_FROM_ANOTHER_MAC: "true",
      HEYGM_SSH: "   ",
      HEYGM_RELEASE_NOTES_DIR: "",
    });
    expect(read).not.toHaveProperty("earlyLaunchMs");
    expect(read).not.toHaveProperty("inboxGraceMs");
    expect(read).not.toHaveProperty("diskFreeBytes");
    expect(read).not.toHaveProperty("loopbackPort");
    expect(read).not.toHaveProperty("addresses");
    expect(read.joinsFromAnotherMac).toBe(false);
    expect(read.ssh).toBeUndefined();
    expect(read.releaseNotesDir).toBeUndefined();
  });
});
