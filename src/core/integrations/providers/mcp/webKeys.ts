import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as m from "@shared/i18n/messages.generated";
import { INTEGRATION_KIND_NAMES } from "@shared/integrations";
import { z } from "zod";
import { httpSecretBroker } from "../../../secrets/httpBroker";
import type { IntegrationKeys } from "../../secrets";
import type { McpFetch } from "./guardedFetch";
import { McpConnectError, unavailableWords } from "./mcpRefusals";

/** The broker that adds a kept key to one request to its own server, registered once with Secrets. */
const WEB_KEY_BROKER = "mcp-web-key";
/**
 * Which kept key each server at an address takes, by server id: a file of
 * its own beside `mcp.json`, as the sign-ins are, so a build that does not
 * know such keys still reads that file whole. It holds references, no key.
 */
const WEB_KEYS_FILE = "mcp-web-keys.json";
const fileSchema = z
  .object({
    servers: z.array(
      z.object({ id: z.string().min(1).max(48), key: z.string().min(1).max(256) }).strict(),
    ),
  })
  .strict();

/**
 * The keys of servers at an address that take one with each request in
 * place of a sign-in (docs/integrations.md, "A key for a web address"):
 * each is a hidden Secrets entry, added to a request inside Secrets as
 * `Authorization: Bearer`, so the binding never holds it once it is kept.
 * This is the file's only writer.
 */
export function mcpWebKeys(
  options: { root: string; keys?: IntegrationKeys },
  nameOf: (id: string) => string,
) {
  const file = join(options.root, WEB_KEYS_FILE);
  // Undefined when the file is there but cannot be read: then it is never written over.
  const launched = read(file);
  let saved = launched ?? [];
  /** A key kept for a server that is still being added. */
  const adding = new Map<string, string>();
  /** Each server's own address and the guarded way there, which the broker sends to and nowhere else. */
  const reaches = new Map<string, { origin: string; fetch: McpFetch }>();
  /** Servers that answered their key with 401 since it last worked. */
  const refused = new Set<string>();
  let registered = false;

  const refOf = (id: string) => adding.get(id) ?? saved.find((entry) => entry.id === id)?.key;
  const write = (next: typeof saved) => {
    if (launched === undefined) throw new McpConnectError(m.integrationsMcpKeysUnreadable());
    saved = next;
    if (next.length === 0) return rmSync(file, { force: true });
    mkdirSync(options.root, { recursive: true, mode: 0o700 });
    const temp = `${file}.${process.pid}.tmp`;
    writeFileSync(temp, `${JSON.stringify({ servers: next })}\n`, { mode: 0o600 });
    renameSync(temp, file);
  };

  const register = (keys: IntegrationKeys) => {
    if (registered) return;
    registered = true;
    keys.registerBroker(
      httpSecretBroker({
        id: WEB_KEY_BROKER,
        label: INTEGRATION_KIND_NAMES.mcp,
        // The person typed the key for this server in Settings, which is the consent to each use.
        signIn: true,
        resolve: (input) => {
          if (!input || typeof input !== "object" || Array.isArray(input)) return undefined;
          const { server: id, url, method, headers, body } = input;
          if (typeof id !== "string" || typeof url !== "string" || typeof method !== "string")
            return undefined;
          const ref = refOf(id);
          if (!ref || reaches.get(id)?.origin !== new URL(url).origin) return undefined;
          const name = nameOf(id);
          return {
            url,
            method,
            headers: z.record(z.string(), z.string()).parse(headers),
            ...(typeof body === "string" ? { body } : {}),
            credentials: {
              key: {
                ref,
                // i18n-exempt: the HTTP authorization scheme
                delivery: { kind: "header" as const, name: "authorization", prefix: "Bearer " },
              },
            },
            operation: m.integrationsMcpKeyOperation({ name }),
            read: false,
            result: m.integrationsMcpKeyResult({ name }),
          };
        },
        send: (url, init) => {
          const reach = [...reaches.values()].find(({ origin }) => origin === new URL(url).origin);
          if (!reach) throw new Error("No server is reached at that address.");
          return reach.fetch(url, init);
        },
      }),
    );
  };

  return {
    has: (id: string) => refOf(id) !== undefined,
    refused: (id: string) => refused.has(id),

    /** Keep a typed key for a server being added; `settle` saves or forgets it. */
    keep: async (id: string, name: string, key: string): Promise<void> => {
      const keys = options.keys;
      // i18n-exempt: the saved name of a hidden Secrets entry, the same in every language
      const ref = keys?.shown()
        ? await keys.keepHidden({ label: `${name}: key`, value: Buffer.from(key, "utf8") })
        : undefined;
      if (!ref) throw new McpConnectError(m.integrationsMcpEditSecretsLocked());
      adding.set(id, ref);
    },
    /** Names the kept key in the file, before the server itself is saved. */
    save: (id: string): void => {
      const key = adding.get(id);
      if (key) write([...saved.filter((entry) => entry.id !== id), { id, key }]);
    },
    /** The addition ended: a key whose server was not `added` is forgotten. */
    settle: async (id: string, added: boolean): Promise<void> => {
      const ref = adding.get(id);
      adding.delete(id);
      if (!ref || added) return;
      reaches.delete(id);
      refused.delete(id);
      if (saved.some((entry) => entry.id === id)) write(saved.filter((entry) => entry.id !== id));
      await options.keys?.forgetHidden(ref).catch(() => false);
    },
    forget: async (id: string): Promise<void> => {
      const ref = refOf(id);
      if (!ref) return;
      write(saved.filter((entry) => entry.id !== id));
      reaches.delete(id);
      refused.delete(id);
      await options.keys?.forgetHidden(ref).catch(() => false);
    },

    /** The server's requests, each sent by the broker with its key added. */
    fetchOf: (id: string, address: string, guarded: McpFetch): McpFetch => {
      reaches.set(id, { origin: new URL(address).origin, fetch: guarded });
      return async (url, init) => {
        const keys = options.keys;
        const name = nameOf(id);
        if (!keys?.shown()) throw new McpConnectError(m.integrationsMcpKeyNoSecrets({ name }));
        register(keys);
        const signal = init?.signal ?? undefined;
        signal?.throwIfAborted();
        const using = keys.use({
          id: randomUUID(),
          reason: m.integrationsMcpKeyReason({ name }),
          broker: WEB_KEY_BROKER,
          input: {
            server: id,
            url: String(url),
            method: init?.method ?? "GET",
            headers: Object.fromEntries(new Headers(init?.headers)),
            ...(typeof init?.body === "string" ? { body: init.body } : {}),
          },
        });
        const used = await until(using, signal, ({ result }) => {
          if (result instanceof Response) void result.body?.cancel().catch(() => undefined);
        });
        if (used.state === "unavailable")
          throw new McpConnectError(unavailableWords(used.why, name, "remove"));
        const response = used.result;
        if (used.state !== "completed" || !(response instanceof Response))
          throw new TypeError(`The request to ${name} failed on its way.`);
        if (response.status === 401) refused.add(id);
        else if (response.ok) refused.delete(id);
        if (!signal || !response.body) return response;
        // The signal never crossed the broker, so it ends the answer's stream here, as fetch's own does.
        return new Response(response.body.pipeThrough(new TransformStream(), { signal }), {
          status: response.status,
          headers: response.headers,
        });
      };
    },
  };
}

/** `work`'s answer, or the signal's end if that comes first, when `late` gets the answer nobody waits for. */
function until<T>(
  work: Promise<T>,
  signal: AbortSignal | undefined,
  late: (answer: T) => void,
): Promise<T> {
  if (!signal) return work;
  return new Promise((accept, reject) => {
    const ended = () => {
      reject(signal.reason);
      void work.then(late, () => undefined);
    };
    signal.addEventListener("abort", ended, { once: true });
    work.then(accept, reject).finally(() => signal.removeEventListener("abort", ended));
  });
}

function read(file: string): z.infer<typeof fileSchema>["servers"] | undefined {
  try {
    return fileSchema.parse(JSON.parse(readFileSync(file, "utf8"))).servers;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    console.warn("[integrations] the MCP web keys file could not be read; leaving it as it is");
    return undefined;
  }
}
