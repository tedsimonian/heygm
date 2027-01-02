import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as m from "@shared/i18n/messages.generated";
import { afterEach, describe, expect, it, vi } from "vitest";
import { allowIntegrationReads } from "../../../../../tests/helpers/integrationApprovals";
import { integrationKeys } from "../../../../../tests/helpers/integrationKeys";
import {
  closeOpened,
  opened,
  serviceIn,
  task,
} from "../../../../../tests/helpers/mcpIntegrationHome";
import {
  SAMPLE_NOTES,
  type StandInEra,
  serveNotesHttp,
} from "../../../../../tests/helpers/mcpStandIn";
import { scratchDir } from "../../../../../tests/helpers/scratchDirs";

vi.setConfig({ testTimeout: 10_000 });

afterEach(closeOpened);

const KEY = ["pk_live", "4Fq9sT2vXw8LmC3pRb7Y"].join("_");

/** A notes server that answers only requests carrying its key, as PixelLab's does. */
async function world(era: StandInEra) {
  const root = scratchDir("mcp-web-keys-");
  const secrets = integrationKeys();
  const taken = { key: KEY };
  const heard: (string | undefined)[] = [];
  const http = await serveNotesHttp(era, undefined, (request, reply) => {
    heard.push(request.headers.authorization);
    if (request.headers.authorization === `Bearer ${taken.key}`) return false;
    reply.writeHead(401, { "content-type": "application/json" });
    reply.end("{}");
    return true;
  });
  const home = serviceIn(root, secrets.keys);
  opened.push({ service: home.service, http, close: home.close });
  const add = (key: string) =>
    home.service.add(
      "mcp",
      { name: "Notes", runs: http.url },
      true,
      undefined,
      undefined,
      undefined,
      key,
    );
  const list = () =>
    home.service.call(task, "Notes", "list_notes", {}, "To read the notes for this task.");
  return { ...home, root, secrets, taken, heard, add, list };
}

const everyFile = (root: string) =>
  readdirSync(root)
    .map((name) => readFileSync(join(root, name), "utf8"))
    .join("\n");

describe.each(["legacy", "modern"] as const)("a key for a web address in the %s era", (era) => {
  it("goes into Secrets, and with every request to its own server", async () => {
    const at = await world(era);
    const { id, view } = await at.add(KEY);
    const row = view.integrations.find((one) => one.id === id);
    expect(row).toMatchObject({ name: "Notes", health: "ok" });
    expect(row?.signIn).toBeUndefined();
    expect(await at.secrets.entries()).toEqual([
      expect.objectContaining({ label: "Notes: key", discoverable: false }),
    ]);
    expect(everyFile(at.root)).not.toContain(KEY);
    expect(JSON.stringify([view, at.service.show("Notes")])).not.toContain(KEY);

    allowIntegrationReads(at.service);
    const answer = await at.list();
    expect(answer.refused).toBeUndefined();
    expect(answer.text).toContain(SAMPLE_NOTES[0]);
    expect(new Set(at.heard)).toEqual(new Set([`Bearer ${KEY}`]));
  });

  it("is forgotten with its server", async () => {
    const at = await world(era);
    const { id } = await at.add(KEY);
    await at.service.remove(id);
    expect(await at.secrets.entries()).toEqual([]);
    expect(existsSync(join(at.root, "mcp-web-keys.json"))).toBe(false);
  });

  it("the server refuses keeps neither the row nor the key", async () => {
    const at = await world(era);
    await expect(at.add("pk_wrong")).rejects.toThrow(
      m.integrationsMcpKeyRefused({ name: "Notes" }),
    );
    expect(at.service.view().integrations).toEqual([]);
    expect(await at.secrets.entries()).toEqual([]);
    expect(existsSync(join(at.root, "mcp-web-keys.json"))).toBe(false);
  });

  it("the server stops taking says so, and works again once it takes it", async () => {
    const at = await world(era);
    const { id } = await at.add(KEY);
    allowIntegrationReads(at.service);
    at.taken.key = "pk_another";
    expect((await at.list()).text).toContain("Notes did not accept its key.");
    const row = at.service.view().integrations.find((one) => one.id === id);
    expect(row?.health).toBe("unavailable");
    expect(row?.signIn).toBeUndefined();
    at.taken.key = KEY;
    await at.service.check(id);
    expect((await at.list()).text).toContain(SAMPLE_NOTES[0]);
  });
});
