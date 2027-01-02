import { CONNECTION_PORT } from "@shared/connection";
import {
  type DeviceGrant,
  linkAddresses,
  PAIRING_LINK_ALSO_MAX,
  type ReachAtAnswer,
  typedDialAddress,
} from "@shared/devices";
import { HomeKeyMismatchError, probeHome } from "./dial";
import { type Gms, PRIMARY } from "./gms";
import { JoinedHome } from "./joinedHome";

/** How long Try it waits for the typed address to answer, in milliseconds. */
const REACH_AT_MS = 5_000;

/**
 * Try it for the GM the window shows: `reachAnother` with one
 * `probeHome` pinned to its key. An answer is kept in that GM's
 * grant, in the work grant when it is the GM this computer runs work
 * for, and in the live link, which then dials there and gives the home that
 * address once welcomed. With no GM shown there is no route.
 */
export function reachShown(
  text: string,
  gms: Pick<Gms, "store">,
  shown: { id: string; view: { reachAt(at: string): void } } | null,
  work: { dataDir: string } | undefined,
): Promise<ReachAtAnswer> {
  const store = shown ? gms.store(shown.id) : null;
  const record = store?.read();
  if (!shown || !store || !record) return Promise.resolve({ outcome: "no-route" });
  const workDir = shown.id === PRIMARY ? work?.dataDir : undefined;
  return reachAnother(
    text,
    record.grant,
    (at, homeKey) => probeHome({ at }, homeKey, { timeoutMs: REACH_AT_MS }),
    eachKept(
      (routes) => store.routes(routes.at, routes.also),
      (routes) => keepInWorkFolder(workDir, record.grant.homeKey, routes.at),
      (routes) => shown.view.reachAt(routes.at),
    ),
  );
}

/**
 * Try it under the Controlling row while the GM is out of reach
 * (docs/view.md, "Out of reach: another address"): the typed address is
 * dialed once, pinned to the GM's key, and kept only when the
 * GM answered there. Another computer's key, or no answer, keeps nothing.
 *
 * `probe` is that one pinned dial (`probeHome`), which rejects with
 * `HomeKeyMismatchError` when another computer answers. `keep` is told the
 * grant's new addresses: the one that answered first, then every address it
 * kept before, as many as a grant keeps.
 */
export async function reachAnother(
  text: string,
  grant: Pick<DeviceGrant, "at" | "also" | "homeKey" | "via">,
  probe: (at: string, homeKey: string) => Promise<void>,
  keep: Keep,
): Promise<ReachAtAnswer> {
  if (grant.via === "ssh") return { outcome: "no-route" };
  const at = typedDialAddress(text, CONNECTION_PORT);
  if (!at) return { outcome: "not-an-address" };
  try {
    await probe(at, grant.homeKey);
  } catch (error) {
    return { outcome: error instanceof HomeKeyMismatchError ? "other-key" : "no-answer", at };
  }
  keep(keptRoutes(grant, at));
  return { outcome: "reached", at };
}

type Keep = (routes: { at: string; also: string[] }) => void;

/**
 * Every place that keeps the address that answered, in order. A place whose
 * write fails is logged and the rest still keep it: the home did answer
 * there, so the live link moves and Try it says so, even when one file
 * could not be written (as on Windows, where the work reads its grant at
 * every try).
 */
export function eachKept(...steps: Keep[]): Keep {
  return (routes) => {
    for (const step of steps) {
      try {
        step(routes);
      } catch (error) {
        console.warn(`[devices] could not keep ${routes.at}: ${String(error)}`);
      }
    }
  };
}

/** The grant's addresses once `at` answered: it first, then every address kept before it. */
export function keptRoutes(
  grant: Pick<DeviceGrant, "at" | "also">,
  at: string,
): { at: string; also: string[] } {
  const also = linkAddresses({ at, also: [grant.at, ...(grant.also ?? [])] }).slice(
    1,
    1 + PAIRING_LINK_ALSO_MAX,
  );
  return { at, also };
}

/**
 * The work this computer runs for the same GM keeps `at` too, in the
 * grant its folder holds, so its next try dials there (docs/work-mode.md,
 * "Finding the home again"). A folder joined to another GM is left
 * as it was, and so is everything when this computer runs no work.
 */
export function keepInWorkFolder(dataDir: string | undefined, homeKey: string, at: string): void {
  if (!dataDir) return;
  const work = new JoinedHome(dataDir, () => {});
  const grant = work.read()?.grant;
  if (!grant || grant.homeKey !== homeKey || grant.via === "ssh") return;
  const kept = keptRoutes(grant, at);
  work.routes(kept.at, kept.also);
}
