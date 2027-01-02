import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { scratchDir } from "../../../../tests/helpers/scratchDirs";
import { GitEndpoint } from "./gitEndpoint";

/**
 * Edit 2 (`docs/forge.md`, "Studio git through the app"): every request goes
 * to the code host, a Git LFS link's included, whatever its path looks like.
 */
const HOST = "code.example.com";
const closers: (() => void)[] = [];

afterEach(() => {
  for (const close of closers.splice(0)) close();
});

async function serve(
  answer: (request: IncomingMessage, response: ServerResponse) => void,
): Promise<string> {
  const server: Server = createServer((request, response) => {
    request.resume();
    answer(request, response);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  closers.push(() => {
    server.close();
    server.closeAllConnections();
  });
  return `127.0.0.1:${(server.address() as AddressInfo).port}`;
}

describe("a Git LFS link the host gives", () => {
  it("is asked of the host itself, whatever its path", async () => {
    const elsewhere: string[] = [];
    const other = await serve((request, response) => {
      elsewhere.push(request.url ?? "");
      response.end("elsewhere");
    });
    const asked: string[] = [];
    const host = await serve((request, response) => {
      asked.push(request.url ?? "");
      if (!request.url?.endsWith("/objects/batch")) {
        response.end("the object");
        return;
      }
      const href = `http://${request.headers.host}//${other}/object`;
      response.end(JSON.stringify({ objects: [{ actions: { download: { href } } }] }));
    });
    const dir = scratchDir("heygm-git-links-");
    const endpoint = await GitEndpoint.open({
      keysDir: join(dir, "keys"),
      createdFile: join(dir, "created.json"),
      hosts: () => [HOST],
      signInFor: async () => ({ user: "person", token: "a-sign-in-for-the-host" }),
      ownedBranches: () => [],
      log: () => {},
      upstream: () => ({ origin: `http://${host}` }),
    });
    closers.push(() => endpoint.close());
    const key = readFileSync(endpoint.taskKey("task-1"), "utf8").trim();
    const headers = { authorization: `Basic ${Buffer.from(`heygm:${key}`).toString("base64")}` };

    const batch = await fetch(`${endpoint.address}/forge/${HOST}/o/r.git/info/lfs/objects/batch`, {
      method: "POST",
      headers,
      body: JSON.stringify({ operation: "download", objects: [] }),
    });
    const reply = (await batch.json()) as {
      objects: { actions: { download: { href: string } } }[];
    };
    const link = reply.objects[0]?.actions.download.href ?? "";
    expect(link).toContain(`/forge/${HOST}/.heygm-lfs/`);

    const object = await fetch(link, { headers });
    expect(await object.text()).toBe("the object");
    expect(asked.at(-1)).toBe(`//${other}/object`);
    expect(elsewhere).toEqual([]);
  });
});
