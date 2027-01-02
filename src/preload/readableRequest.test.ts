import { describe, expect, it } from "vitest";
import { z } from "zod";
import { readableRequest } from "./readableRequest";

// A card's Save shows its refusal in the file's row, as act and reply show theirs.
const channels = ["gm:cards:act", "gm:cards:reply", "gm:cards:save-file"] as const;
const FALLBACKS = {
  "gm:cards:act": /^Could not use this choice\. Please try again\.$/,
  "gm:cards:reply": /^Could not send this reply\. Please try again\.$/,
  "gm:cards:save-file": /^Could not save this file\. Please try again\.$/,
} as const;

for (const channel of channels) {
  describe(channel, () => {
    it("passes the acceptance receipt through unchanged", async () => {
      const receipt = { effect: { kind: "open", target: "settings" } };
      expect(await readableRequest(channel, async () => receipt)).toBe(receipt);
    });

    it.each(["Error", "TypeError"])(
      "keeps the refusal reason without Electron or %s syntax",
      async (name) => {
        await expect(
          readableRequest(channel, async () => {
            throw new Error(
              `Error invoking remote method '${channel}': ${name}: This card is closed.`,
            );
          }),
        ).rejects.toThrow(/^This card is closed\.$/);
      },
    );

    it("preserves an undecorated reason, including its line breaks and quoted words", async () => {
      const reason = 'Choose "Keep" instead.\nYour work has not been merged.';
      await expect(
        readableRequest(channel, async () => {
          throw new Error(reason);
        }),
      ).rejects.toThrow(reason);
    });

    it.each([
      null,
      {},
      new Error(""),
      new Error(`Error invoking remote method '${channel}': Error: `),
      new Error(`Error invoking remote method '${channel}': Error`),
      new Error(`Error invoking remote method '${channel}': TypeError`),
      new Error(`Error invoking remote method '${channel}': [object Object]`),
      new Error(`Error invoking remote method '${channel}': null`),
      new Error(`Error invoking remote method '${channel}': undefined`),
      new Error(
        `Error invoking remote method '${channel}': ZodError: [{ "message": "invalid input" }]`,
      ),
      z.string().safeParse(1).error,
      new Error("Error invoking remote method 'another-method': Error: failed"),
      new Error(
        `Error invoking remote method '${channel}': Error: No handler registered for '${channel}'`,
      ),
    ])("uses readable fallback for a failure with no usable reason (%s)", async (failure) => {
      await expect(
        readableRequest(channel, async () => {
          throw failure;
        }),
      ).rejects.toThrow(FALLBACKS[channel]);
    });
  });
}

const settingsCases = [
  ["gm:accounts:custom:review", "Could not review this server address"],
  ["gm:quota:refresh", "Could not refresh your plan's allowance"],
  ["gm:models:slots", "Could not load models"],
  ["gm:accounts:add", "Could not add this account"],
  ["gm:accounts:sign-in", "Could not sign in to this account"],
  ["gm:settings:routing:set", "Could not save routing"],
  ["gm:settings:gm-account:set", "Could not change your GM's account"],
  ["gm:settings:dictation:set", "Could not save dictation"],
  ["gm:settings:notifications:set", "Could not save notifications"],
  ["gm:presence:set", "Could not save start-at-login and dock settings"],
  ["gm:models:slots:set", "Could not save model slots"],
  ["gm:models:slots:reset", "Could not reset model slots"],
  ["gm:settings:decisions:set", "Could not save the decision model"],
  ["gm:decisions:key:set", "Could not save the decision model key"],
  ["gm:decisions:key:remove", "Could not remove the decision model key"],
  ["gm:retention:purge", "Purge did not complete"],
  ["gm:settings:gm-model:set", "Could not change your GM's model"],
  ["gm:settings:appearance:set", "Could not save this setting"],
  ["gm:settings:panels:set", "Could not change your panels"],
  ["gm:settings:sharing:set", "Could not change sharing"],
  ["gm:settings:sharing:ask", "Could not save your answer"],
  ["gm:settings:sharing:viewed", "Could not save your answer"],
  ["gm:accounts:list", "Could not read your accounts"],
  ["gm:accounts:rename", "Could not rename this account"],
  ["gm:accounts:pin", "Could not change which account your helpers prefer"],
  ["gm:accounts:set-enabled", "Could not pause or resume this account"],
  ["gm:accounts:keep-going", "Could not change whether this account keeps going on credits"],
  ["gm:accounts:remove", "Could not disconnect this account"],
] as const;

for (const [channel, operation] of settingsCases) {
  describe(channel, () => {
    it("passes a successful response through unchanged", async () => {
      const result = { id: "acct_new", purgedTasks: 2 };
      expect(await readableRequest(channel, async () => result)).toBe(result);
    });

    it.each([
      "",
      `Error invoking remote method '${channel}': Error: `,
      `Error invoking remote method '${channel}': TypeError: `,
    ])("names the failed operation and preserves the useful reason (%s)", async (decoration) => {
      const reason = 'Try "Work" instead.\nThe service is unavailable.';
      await expect(
        readableRequest(channel, async () => {
          throw new Error(decoration + reason);
        }),
      ).rejects.toMatchObject({ message: `${operation}: ${reason}` });
    });

    it.each([
      undefined,
      "failed",
      {},
      new Error(""),
      new Error(`Error invoking remote method '${channel}': TypeError: `),
      new Error(`Error invoking remote method '${channel}': Error`),
      new Error(`Error invoking remote method '${channel}': TypeError`),
      new Error(`Error invoking remote method '${channel}': [object Object]`),
      new Error(`Error invoking remote method '${channel}': null`),
      new Error(`Error invoking remote method '${channel}': undefined`),
      new Error(`Error invoking remote method '${channel}': ZodError: invalid response`),
      z.string().safeParse(1).error,
      new Error("Error invoking remote method 'another-method': Error: failed"),
      new Error(`No handler registered for '${channel}'`),
    ])("falls back to the failed operation, not diagnostics (%s)", async (failure) => {
      await expect(
        readableRequest(channel, async () => {
          throw failure;
        }),
      ).rejects.toMatchObject({ message: `${operation}. Please try again.` });
    });
  });
}

// Outside report #508: Fetch from server showed Electron's wrapper around the address read's refusal.
describe("gm:accounts:custom:address", () => {
  const channel = "gm:accounts:custom:address";

  it("shows the refusal sentence alone, without Electron's wrapper", async () => {
    await expect(
      readableRequest(channel, async () => {
        throw new Error(
          `Error invoking remote method '${channel}': Error: devbox is out of reach, so nothing was sent.`,
        );
      }),
    ).rejects.toMatchObject({ message: "devbox is out of reach, so nothing was sent." });
  });

  it("falls back to Fetch's own failure words when no reason crossed", async () => {
    await expect(
      readableRequest(channel, async () => {
        throw new Error(`Error invoking remote method '${channel}': Error: `);
      }),
    ).rejects.toMatchObject({ message: "Could not reach this server." });
  });
});
