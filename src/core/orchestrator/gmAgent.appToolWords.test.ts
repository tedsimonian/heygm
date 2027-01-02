import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import { describe, expect, it, vi } from "vitest";
import { setupWithFlagship } from "../../../tests/helpers/gmFlagship";
import { fakeClockEachTest, setup, tick } from "../../../tests/helpers/gmHarness";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { appToolCommandsOn } from "../axi/appToolSwitch";
import { withAppToolWords } from "../axi/appToolWords";
import { SEAT_TOOL_NAMES } from "../axi/seatRegistry";
import type { SessionSpec } from "../session/session";
import { AgentSql } from "../sql/agentSql";
import { seedProject } from "../workspace/seedProject";

// Intent: An approved plan, part 6 (`switch`): the GM keeps
// its tools. A wake reaching it from a call chain that began in a helper's
// command words, such as a helper's command answer, still names its tools.

fakeClockEachTest();

describe("the GM's words", () => {
  it("name its tools in a wake sent from a helper's command words", async () => {
    const { agent, session } = setup();
    withAppToolWords("commands", () =>
      agent.notifyOp(
        {
          facts: {
            kind: "checks-settled",
            outcome: "first-failure",
            change: "PR #23",
            checks: [{ name: "unit", state: "failure" }],
          },
        },
        "agent",
      ),
    );
    await tick();
    const woke = session.prompts.join("\n");
    expect(woke).toContain("The first failed check on PR #23");
    expect(woke).toContain("check_change");
    expect(woke).not.toContain("heygm-change-axi");
  });
});

// Intent: An approved plan, part `gm-commands`: the GM's tools become
// commands behind "the same per-runtime switch as helpers", with what it is served "unchanged
// with it off", and "served words name commands". Its first rule, checked over every runtime, build
// and setting below: it is served commands exactly when its runtime's switch is on. An earlier task's
// answer `switch-now`, "Switch Claude now; Pi after its title fix passes a rerun", turns it on in
// release builds for a Claude GM, and for a Pi one since an earlier task's rerun passed, so only
// the setting `none` still serves a GM its tools.
describe("a GM whose runtime's switch is on", () => {
  /** What the GM on `backend` is served by an app whose switch reads `build`. */
  async function served(
    backend: "claude" | "pi",
    build?: { version: string; env: Record<string, string> },
  ): Promise<SessionSpec> {
    const provider = backend === "claude" ? CLAUDE_PROVIDER_ID : "openai-codex";
    const model = backend === "claude" ? "claude-opus" : "gpt-5.5";
    const { agent, settings, specs } = setupWithFlagship({
      accounts: [{ id: "acct", providerId: provider, label: "One", enabled: true }],
      availableModels: [{ provider, id: model }],
      claudeSeat: true,
      ...(build ? { appToolCommands: (runtime) => appToolCommandsOn("gm", runtime, build) } : {}),
    });
    settings.setGmModel({ provider, id: model });
    await agent.converse("hello");
    expect(specs[0]?.binding.backend).toBe(backend);
    return specs[0] as SessionSpec;
  }

  const words = (spec: SessionSpec) => ({
    tools: spec.tools.map(({ name, description, parameters }) => ({
      name,
      description,
      parameters,
    })),
    base: spec.instructions.base,
    guides: spec.instructions.served?.text,
  });

  it("is served commands exactly then, and the same words as before the switch otherwise", async () => {
    const VERSIONS = ["0.8.19", "0.8.19-alpha.193", "0.8.19-beta.1"];
    const SETTINGS = ["", "all", "claude", "pi", "none"];
    for (const backend of ["claude", "pi"] as const) {
      const before = words(await served(backend));
      for (const version of VERSIONS)
        for (const setting of SETTINGS) {
          const env: Record<string, string> = setting ? { HEYGM_APP_TOOL_COMMANDS: setting } : {};
          const now = words(await served(backend, { version, env }));
          const at = `${backend} ${version} ${setting}`;
          if (setting !== "none") {
            expect(
              now.tools.map((tool) => tool.name),
              at,
            ).toEqual(["app_command", "read_more"]);
            expect(now.base, at).toContain("heygm-card-axi emit");
          } else expect(now, at).toEqual(before);
        }
    }
  });

  it("reads its wakes and its turn's state in commands", async () => {
    const { agent, session } = setup({ appToolCommands: () => true });
    await agent.notifyOp(
      {
        facts: {
          kind: "checks-settled",
          outcome: "first-failure",
          change: "PR #23",
          checks: [{ name: "unit", state: "failure" }],
        },
      },
      "agent",
    );
    await agent.converse("what is open?");
    await tick();
    expect(session.prompts.join("\n")).not.toMatch(
      /\b(?:emit_card|close_card|update_task|create_task|steer_helper|open_work|app_state|app_change)\b/,
    );
  });

  it("reads no bare tool name in its instructions, a verb's help or a refusal", async () => {
    const { agent, specs } = setup({ appToolCommands: () => true });
    await agent.converse("what is open?");
    const spec = specs[0] as SessionSpec;
    const run = async (command: string) => {
      const tool = spec.tools.find((entry) => entry.name === "app_command");
      try {
        return (await tool?.run({ command }))?.text ?? "";
      } catch (error) {
        return (error as Error).message;
      }
    };
    const refused = {
      "heygm-studio-axi steer --task-id HGM-9 --message 'go on'": "heygm-studio-axi status",
      "heygm-task-axi update --task HGM-9 --title 'New name'": "heygm-task-axi tasks",
      "heygm-card-axi emit --title 'Done' --body '<p>Done.</p>' --task-id HGM-9":
        "heygm-task-axi tasks",
      "heygm-studio-axi spawn --title 'A page' --goal 'Add it' --user-words 'what is open?' --shape '{\"runs_on_ask\":\"nowhere\"}'":
        "heygm-app-axi state",
    };
    const refusals: string[] = [];
    for (const [line, way] of Object.entries(refused)) {
      const refusal = await run(line);
      expect(refusal, line).toContain(way);
      refusals.push(refusal);
    }
    const help = await run("heygm-task-axi update --help");
    expect(help).toContain("heygm-task-axi tasks with projects");
    // A name with an underscore is never an ordinary word; the others count only in a tool's wording.
    const names = SEAT_TOOL_NAMES.filter((name) => name.includes("_")).join("|");
    // The instructions' list gives each command beside its tool's name, as "tool: `command`".
    const bare = new RegExp(
      `(?<!-axi )\\b(?:(?:tasks|knowledge|integrations) (?:tool|query)|tasks (?:by key|with projects)|(?:one|never|[Uu]se) personalize|${names})\\b(?!: \`)`,
      "g",
    );
    for (const text of [spec.instructions.base, help, ...refusals])
      expect(
        [...text.matchAll(bare)].map((m) => text.slice(Math.max(0, m.index - 60), m.index + 60)),
      ).toEqual([]);
  });

  it("starts a helper on the brief it would have had", async () => {
    const start = async (commands: boolean) => {
      const { agent, specs, studioSpecs, tasks } = setup({ appToolCommands: () => commands });
      await agent.converse("start the color work");
      const call = {
        title: "Color audit",
        goal: "Audit the colors with emit_card",
        user_words: "start the color work",
      };
      const [name, args] = commands
        ? [
            "app_command",
            {
              command: `heygm-studio-axi spawn --title "Color audit" --goal "${call.goal}" --user-words '${call.user_words}'`,
            },
          ]
        : ["spawn_helper", call];
      await specs[0]?.tools.find((tool) => tool.name === name)?.run(args);
      await vi.waitFor(() => expect(studioSpecs).toHaveLength(1));
      const task = tasks.list().find((entry) => entry.title === call.title);
      return JSON.stringify([words(studioSpecs[0] as SessionSpec), task?.goal])
        .replaceAll(task?.id ?? "", "<task>")
        .replaceAll(/heygm-agent-\w+/g, "<home>");
    };
    expect(await start(true)).toBe(await start(false));
  });
});

// Intent: An approved plan, part `gm-reads`: "two read-only commands inside the
// project, read a file and search", built "as command verbs, not typed tools"; "where the
// GM's commands are off it hands reads to a helper as today, and no typed tool is added".
describe("the GM's reads of a project", () => {
  it("are verbs of its command tool that read the project's folder, and absent without commands", async () => {
    const on = setup({ appToolCommands: () => true });
    const repo = seedProject(on.db, {
      id: "repo-meterlab",
      name: "meterlab",
      path: scratchDir("heygm-meterlab-"),
    });
    writeFileSync(join(repo.path, "README.md"), "# meterlab\n\nReads a water meter's pulses.\n");
    await on.agent.converse("what does meterlab's README say?");
    const spec = on.specs[0] as SessionSpec;
    expect(spec.instructions.base).toContain("`heygm-project-axi read --");
    expect(spec.instructions.base).toContain("`heygm-project-axi search --");
    const command = spec.tools.find((tool) => tool.name === "app_command");
    const read = await command?.run({
      command: "heygm-project-axi read --project meterlab --path README.md",
    });
    expect(read?.text).toContain("3\tReads a water meter's pulses.");
    const search = await command?.run({
      command: `heygm-project-axi search --project ${repo.id} --text 'water meter'`,
    });
    expect(search?.text).toContain("README.md,3,Reads a water meter's pulses.");

    const off = setup({ appToolCommands: () => false });
    await off.agent.converse("what does meterlab's README say?");
    const typed = off.specs[0] as SessionSpec;
    expect(typed.tools.map((tool) => tool.name)).not.toContain("read_project_file");
    expect(typed.tools.map((tool) => tool.name)).not.toContain("search_project");
    expect(typed.instructions.base).not.toContain("heygm-project-axi");
  });
});

// Intent: A plan, part 1 (`agent-sql`): the GM holds `heygm-task-axi sql`
// only where its seat serves commands, with no `--out` and no typed tool.
describe("the GM's record query", () => {
  const agentSql = new AgentSql({
    service: {
      query: async () => ({
        columns: ["project_key", "merged"],
        rows: [
          { project_key: "HGM", merged: 41 },
          { project_key: "MTR", merged: 3 },
        ],
        truncated: false,
        elapsedMs: 9,
      }),
    },
    holds: () => ({ held: {}, mark: "" }),
  });

  it("is a verb of its command tool that answers a table, and absent without commands", async () => {
    const on = setup({ appToolCommands: () => true, agentSql });
    await on.agent.converse("how many tasks merged last week in each project?");
    const spec = on.specs[0] as SessionSpec;
    expect(spec.instructions.base).toContain("`heygm-task-axi sql --query");
    expect(spec.tools.map((tool) => tool.name)).not.toContain("sql");
    const command = spec.tools.find((tool) => tool.name === "app_command");
    const answer = await command?.run({
      command:
        "heygm-task-axi sql --query \"SELECT project_key, COUNT(*) AS merged FROM v_tasks_v1 WHERE closed_reason = 'merged' GROUP BY project_key\"",
    });
    expect(answer?.text).toContain("row_count: 2");
    expect(answer?.text).toContain("rows[2]{project_key,merged}:");
    expect(answer?.text).toContain("HGM,41");
    await expect(
      command?.run({ command: "heygm-task-axi sql --query 'SELECT 1 AS n' --out rows.jsonl" }),
    ).rejects.toThrow("Unknown flag: --out");

    const off = setup({ appToolCommands: () => false, agentSql });
    await off.agent.converse("how many tasks merged last week in each project?");
    const typed = off.specs[0] as SessionSpec;
    expect(typed.tools.map((tool) => tool.name)).not.toContain("sql");
    expect(typed.instructions.base).not.toContain("heygm-task-axi sql");
  });
});
