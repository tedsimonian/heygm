import {
  ASSETS_COMMAND,
  PAID_JOB_KINDS,
  PAID_JOB_PRICES,
  PAID_JOB_PRICES_CHECKED,
  type PaidJobKind,
  type PaidJobLimit,
  type PaidJobPart,
  paidJobAsks,
  paidJobEstimate,
} from "@shared/paidJobs";
import { encode } from "@toon-format/toon";
import { AxiError } from "axi-sdk-js";
import type { Finding } from "../gameAssets/checks";
import { ENGINE_IDS } from "../gameAssets/engines";
import { LICENSE_IDS } from "../gameAssets/licenses";
import {
  ASSET_KIND_NAMES,
  type AssetKind,
  AssetRefusal,
  ORIGINS,
  PLANS,
  STATUSES,
} from "../gameAssets/records";
import {
  addAsset,
  check,
  gameFolder,
  importReady,
  initAssets,
  updateAsset,
  writeCredits,
} from "../gameAssets/work";
import type { AxiArguments, AxiCommand, AxiFlagKind, TaskAxiCli } from "./cli";
import type { ChannelReply } from "./protocol";

/**
 * `heygm-assets-axi`, the assets command (docs/axi-commands/game-assets.md;
 * docs/game-assets.md): a game's art and sound, each file with a record of
 * where it came from, checked by measuring it, priced before it is bought
 * and copied into whichever engine the game uses. The app says only where
 * the task works and the person's limit on paid jobs; the work on files
 * happens here, in the command's own process.
 */

export type AssetsOp = "assets.place";
export type AssetsOpInput = { "assets.place": Record<string, never> };

/** Where a task's files are, and the person's limit on paid jobs. */
export type AssetsPlace = {
  workingCopy: string;
  /** The task's own folder, where a handed-over or made file may be. */
  taskFolder: string;
  limit: PaidJobLimit;
};
export type TaskAssets = { place(): AssetsPlace | undefined };
export type AssetsAnswer = { data?: AssetsPlace; text?: string; refused?: "refused" | "invalid" };
export type AssetsReply = ChannelReply<AssetsAnswer>;
export type AssetsConnection = {
  call: <Op extends AssetsOp>(
    command: string,
    op: Op,
    input: AssetsOpInput[Op],
  ) => Promise<AssetsReply>;
};

// i18n-exempt: every sentence below is read by a crewmate, in English

const DESCRIPTION =
  "A game's art and sound: one folder for every engine, a record of each file's source and license, checks that measure the files, a price before a paid job, and a copy into the game's engine.";

const HELP = [
  `Run \`${ASSETS_COMMAND} init\` in the game's folder to make its art folder`,
  `Run \`${ASSETS_COMMAND} add <file> --name <name> --kind <kind> --origin <origin> --license <license>\` for each new file`,
  `Run \`${ASSETS_COMMAND} price --job <service>:<kind>:<amount>\` before any paid job`,
  `Run \`${ASSETS_COMMAND} check\`, then \`${ASSETS_COMMAND} import\` to copy the good ones into the engine`,
  `Run \`${ASSETS_COMMAND} <command> --help\` for a command's flags`,
];

/** The most findings one answer lists; the counts above them are whole. */
const LISTED = 40;

function invalid(message: string, help: string[] = HELP): never {
  throw new AxiError(message, "VALIDATION_ERROR", help);
}

async function placeOf(connection: AssetsConnection, command: string): Promise<AssetsPlace> {
  const reply = await connection.call(command, "assets.place", {});
  if (reply.kind !== "answer" && reply.kind !== "earlier")
    throw new AxiError("The app did not answer in time. Run the same command again.", "BUSY");
  if (!reply.answer.data) throw new AxiError(reply.answer.text ?? "Refused.", "REFUSED");
  return reply.answer.data;
}

/** Runs one piece of work in the game's folder, printing a refusal as the command's own. */
async function inGame<T>(
  connection: AssetsConnection,
  command: string,
  cwd: string,
  work: (root: string, place: AssetsPlace) => Promise<T>,
): Promise<T> {
  const place = await placeOf(connection, command);
  try {
    return await work(await gameFolder(cwd, place.workingCopy), place);
  } catch (error) {
    if (error instanceof AssetRefusal) throw new AxiError(error.message, "REFUSED");
    throw error;
  }
}

function text(args: AxiArguments, flag: string): string | undefined {
  const value = args.flags[flag];
  return typeof value === "string" ? value : undefined;
}

function oneOf<T extends string>(
  args: AxiArguments,
  flag: string,
  values: readonly T[],
): T | undefined {
  const value = text(args, flag);
  if (value === undefined) return undefined;
  if (!(values as readonly string[]).includes(value))
    invalid(`${flag} is one of ${values.join(", ")}.`);
  return value as T;
}

function onePositional(args: AxiArguments, usage: string): string {
  const [first, extra] = args.positional;
  if (!first || extra !== undefined) invalid(`Usage: ${ASSETS_COMMAND} ${usage}`);
  return first;
}

function nonePositional(args: AxiArguments, usage: string): void {
  if (args.positional.length > 0) invalid(`Usage: ${ASSETS_COMMAND} ${usage}`);
}

/** The facts `add` and `set` both take. */
const FACT_FLAGS = {
  "--license": "value",
  "--license-url": "value",
  "--source-url": "value",
  "--credit": "value",
  "--tool": "value",
  "--plan": "value",
  "--status": "value",
  "--prompt": "value",
  "--reference": "values",
  "--cost-usd": "value",
  "--human-edits": "value",
  "--frame": "value",
  "--timing": "value",
  "--mood": "value",
  "--loop": "boolean",
  "--no-ai": "boolean",
  "--person-confirmed": "boolean",
} as const satisfies Record<string, AxiFlagKind>;

function factsFrom(args: AxiArguments): Record<string, unknown> {
  const facts: Record<string, unknown> = {};
  const put = (key: string, value: unknown) => {
    if (value !== undefined) facts[key] = value;
  };
  put("license", text(args, "--license"));
  put("license_url", text(args, "--license-url"));
  put("source_url", text(args, "--source-url"));
  put("credit", text(args, "--credit"));
  put("tool", text(args, "--tool"));
  put("plan_when_made", oneOf(args, "--plan", PLANS));
  put("status", oneOf(args, "--status", STATUSES));
  put("prompt", text(args, "--prompt"));
  put("mood", text(args, "--mood"));
  put("human_edits", text(args, "--human-edits"));
  const references = args.flags["--reference"];
  if (Array.isArray(references)) put("references", references);
  const cost = text(args, "--cost-usd");
  if (cost !== undefined) {
    if (!/^\d+(\.\d+)?$/.test(cost)) invalid("--cost-usd is dollars, such as 0.30.");
    facts.cost_usd = Number(cost);
  }
  const frame = text(args, "--frame");
  if (frame !== undefined) {
    const size = /^([1-9]\d{0,4})x([1-9]\d{0,4})$/.exec(frame);
    if (!size) invalid("--frame is one frame's width and height, such as 32x32.");
    facts.frame = { w: Number(size[1]), h: Number(size[2]) };
  }
  const timing = text(args, "--timing");
  if (timing !== undefined) {
    const at = /^(\d{1,6}):(\d{1,6}):(\d{1,6})$/.exec(timing);
    if (!at)
      invalid(
        "--timing is when a move starts, hits and gives control back, in milliseconds, such as 0:120:350.",
      );
    facts.timing = { start: Number(at[1]), hit: Number(at[2]), control: Number(at[3]) };
  }
  for (const [flag, key] of [
    ["--loop", "loop"],
    ["--no-ai", "no_ai"],
    ["--person-confirmed", "person_confirmed"],
  ] as const)
    if (typeof args.flags[flag] === "boolean") facts[key] = args.flags[flag];
  return facts;
}

const listed = (findings: readonly Finding[]) =>
  findings.length > LISTED
    ? { shown: `${LISTED} of ${findings.length}`, rows: findings.slice(0, LISTED) }
    : findings;

function jobPart(value: string): PaidJobPart {
  const [service = "", kind = "", amount = "1", extra] = value.split(":");
  if (!/^[a-z0-9-]+$/.test(service) || extra !== undefined || !/^\d+(\.\d+)?$/.test(amount))
    invalid(`--job is <service>:<kind>:<amount>, such as tripo:model:1, not ${value}.`);
  if (!(PAID_JOB_KINDS as readonly string[]).includes(kind))
    invalid(`A job makes one of ${PAID_JOB_KINDS.join(", ")}.`);
  if (Number(amount) <= 0) invalid("A job's amount is more than 0.");
  return { service, kind: kind as PaidJobKind, amount: Number(amount) };
}

const ASK_WORDS = {
  "unknown-price": "No price is known. Say so and ask the person before it runs.",
  "new-model": "The person wants to be asked before every new 3D model.",
  "over-limit": "It passes the person's limit for paid jobs.",
} as const;

function commands(cwd: string): Record<string, AxiCommand<AssetsConnection>> {
  return {
    init: {
      usage: "init",
      description:
        "Make the art folder in the game's folder: style, refs, source, ready, LICENSES, the project's rules and an empty record. What is there stays.",
      run: async (args, connection) => {
        nonePositional(args, "init");
        const made = await inGame(connection, "init", cwd, (root) => initAssets(root));
        return { made: made.length > 0 ? made : "nothing; it was all there", help: HELP.slice(1) };
      },
    },
    add: {
      usage:
        "add <file> --name <name> --kind <kind> --origin <origin> --license <license> [--replace] [facts]",
      description: `Check a file, copy it to art/ready and record it. Kinds: ${ASSET_KIND_NAMES.join(", ")}. Origins: ${ORIGINS.join(", ")}. Licenses: ${LICENSE_IDS.join(", ")}. Use tool-terms for what an AI tool made, with --tool, --plan and --license-url. A file that fails its check is not added.`,
      flags: {
        "--name": "value",
        "--kind": "value",
        "--origin": "value",
        "--replace": "switch",
        ...FACT_FLAGS,
      },
      run: async (args, connection) => {
        const from = onePositional(args, "add <file> --name <name> --kind <kind> ...");
        const kind = oneOf<AssetKind>(args, "--kind", ASSET_KIND_NAMES);
        const origin = oneOf(args, "--origin", ORIGINS);
        const id = text(args, "--name");
        const facts = factsFrom(args);
        if (!id || !kind || !origin || !facts.license)
          invalid("add needs --name, --kind, --origin and --license.");
        const added = await inGame(connection, "add", cwd, (root, place) =>
          addAsset(root, {
            from,
            cwd,
            roots: [place.workingCopy, place.taskFolder],
            replace: args.flags["--replace"] === true,
            record: { status: "draft", ...facts, id, kind, origin },
          }),
        );
        return {
          added: added.record.id,
          file: added.record.file,
          status: added.record.status,
          measured: added.facts,
          ...(added.warnings.length ? { warnings: added.warnings } : {}),
        };
      },
    },
    set: {
      usage: "set <name> [facts]",
      description:
        "Change an asset's record, such as --status approved once the person picks it. After its file was edited by hand, say what changed with --human-edits, which records the new file.",
      flags: FACT_FLAGS,
      run: async (args, connection) => {
        const id = onePositional(args, "set <name> [facts]");
        const facts = factsFrom(args);
        if (Object.keys(facts).length === 0) invalid("Name at least one fact to change.");
        const record = await inGame(connection, "set", cwd, (root) => updateAsset(root, id, facts));
        return { updated: id, changed: Object.keys(facts), status: record.status };
      },
    },
    check: {
      usage: "check [--release]",
      description:
        "Measure every asset: its name, format, size, transparency, palette, triangles, sound and record. With --release, a placeholder, a draft, a missing license text or a license that does not allow it stops the release, and the command exits 1.",
      flags: { "--release": "switch" },
      run: async (args, connection) => {
        nonePositional(args, "check [--release]");
        const release = args.flags["--release"] === true;
        const { records, result } = await inGame(connection, "check", cwd, (root) =>
          check(root, release),
        );
        if (result.errors.length > 0) process.exitCode = 1;
        return {
          assets: records.assets.length,
          errors: result.errors.length ? listed(result.errors) : 0,
          warnings: result.warnings.length ? listed(result.warnings) : 0,
          ...(release
            ? { release: result.errors.length ? "stopped by the errors above" : "nothing stops it" }
            : {}),
        };
      },
    },
    price: {
      usage: "price --job <service>:<kind>:<amount> [--job ...] [--spent-usd <dollars>]",
      description: `Estimate a paid job from listed prices and say whether to ask the person first. Services: ${Object.keys(PAID_JOB_PRICES).join(", ")}. Kinds: ${PAID_JOB_KINDS.join(", ")}. The amount is a count, minutes of sound or music, or thousands of characters of voice. Put the whole batch in one call, and give --spent-usd what was already spent since the person last said yes.`,
      flags: { "--job": "values", "--spent-usd": "value" },
      run: async (args, connection) => {
        nonePositional(args, "price --job <service>:<kind>:<amount>");
        const jobs = args.flags["--job"];
        if (!Array.isArray(jobs) || jobs.length === 0) invalid("Name at least one --job.");
        const parts = jobs.map(jobPart);
        const spent = text(args, "--spent-usd") ?? "0";
        if (!/^\d+(\.\d+)?$/.test(spent)) invalid("--spent-usd is dollars, such as 0.40.");
        const { limit } = await placeOf(connection, "price");
        const usd = paidJobEstimate(parts);
        const answer = paidJobAsks(limit, {
          kinds: parts.map((part) => part.kind),
          usd,
          unaskedUsd: Number(spent),
        });
        return {
          estimate: usd === null ? "unknown" : `about $${usd.toFixed(2)}`,
          pricesChecked: PAID_JOB_PRICES_CHECKED,
          limit: limit.usd === null ? "none" : `$${limit.usd}`,
          ask: answer.ask,
          ...(answer.ask
            ? {
                why: ASK_WORDS[answer.because],
                say: "Give the count, the price and the free way to do it, and wait for a yes. One yes covers this batch alone.",
              }
            : { say: "Tell the person the likely cost and go on." }),
        };
      },
    },
    import: {
      usage:
        "import [--engine <engine>] [--project <folder>] [--to <folder>] [--dry-run] [--force]",
      description: `Copy every asset that passes its check into the game's engine, which is found from its project files. Engines: ${ENGINE_IDS.join(", ")}. For any other, use --engine other --to <folder>. A file changed there since the last import is left alone unless --force.`,
      flags: {
        "--engine": "value",
        "--project": "value",
        "--to": "value",
        "--dry-run": "switch",
        "--force": "switch",
      },
      run: async (args, connection) => {
        nonePositional(args, "import [--engine <engine>]");
        const engine = text(args, "--engine");
        const project = text(args, "--project");
        const to = text(args, "--to");
        const dryRun = args.flags["--dry-run"] === true;
        const done = await inGame(connection, "import", cwd, (root) =>
          importReady(root, {
            ...(engine ? { engine } : {}),
            ...(project ? { project } : {}),
            ...(to ? { to } : {}),
            force: args.flags["--force"] === true,
            dryRun,
          }),
        );
        if (done.skipped.length > 0) process.exitCode = 1;
        return {
          engine: done.engine,
          [dryRun ? "wouldCopy" : done.staged ? "laidReady" : "copied"]: done.copied,
          unchanged: done.unchanged,
          ...(done.skipped.length ? { skipped: listed(done.skipped) } : {}),
          ...(done.left.length ? { leftFromAssetsNowGone: done.left } : {}),
          ...(done.next.length ? { next: done.next } : {}),
        };
      },
    },
    credits: {
      usage: "credits",
      description:
        "Write art/CREDITS.md from the records, and list the AI-made assets that store forms ask about.",
      run: async (args, connection) => {
        nonePositional(args, "credits");
        return inGame(connection, "credits", cwd, (root) => writeCredits(root));
      },
    },
  };
}

export function assetsAxi(
  version: string,
  connect: () => Promise<AssetsConnection>,
  cwd: string,
): TaskAxiCli<AssetsConnection> {
  return {
    name: ASSETS_COMMAND,
    description: DESCRIPTION,
    version,
    connect,
    index: true,
    bare: "the game's assets by kind and status, and what is wrong with them",
    home: async (connection) => {
      const place = await placeOf(connection, "assets");
      try {
        const root = await gameFolder(cwd, place.workingCopy);
        const { records, result } = await check(root, false);
        const count = (key: "kind" | "status") => {
          const counts: Record<string, number> = {};
          for (const asset of records.assets) counts[asset[key]] = (counts[asset[key]] ?? 0) + 1;
          return counts;
        };
        return `${encode({
          assets: records.assets.length,
          ...(records.assets.length ? { kinds: count("kind"), status: count("status") } : {}),
          errors: result.errors.length,
          warnings: result.warnings.length,
          help: HELP.slice(1),
        })}\n`;
      } catch (error) {
        if (error instanceof AssetRefusal)
          return `${encode({ assets: error.message, help: HELP })}\n`;
        throw error;
      }
    },
    commands: commands(cwd),
  };
}
