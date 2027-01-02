/**
 * Issue #613 regression tests on a real booted core with the GitHub stand-in:
 * 1. When a project-setup clone fails with Not signed in to GitHub and the
 *    person completes sign-in from the GM's sign-in card, the clone
 *    retries once with the person's chosen settings and work, wakes the
 *    GM with the project-setup outcome (not a duplicate sign-in wake), and
 *    Activity records that sign-in succeeded.
 * 2. When a sign-in started from a GM card's open effect completes
 *    with no waiting project-setup, the GM wakes once with the typed
 *    forge-sign-in wake naming the card and host.
 */
import { rmSync } from "node:fs";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { type GitHubStub, startGitHubStub } from "../../../tests/e2e/githubStub";
import { GITLAB_STUB_KEY, type GitLabStub, startGitLabStub } from "../../../tests/e2e/gitlabStub";
import { fakeHost, quotaFixture, waitFor } from "../../../tests/helpers/bootedCore";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { type Core, startCore } from "../index";
import { renderWake } from "../orchestrator/wakes";
import { createAppTools } from "../pi/appTools";
import { catalogRefreshesSettled } from "../pi/modelRuntime";
import { InboxStore } from "../storage/inboxStore";

describe("forge sign-in resume (#613)", () => {
  let userDataDir: string;
  let core: Core;
  let github: GitHubStub;
  let gitlab: GitLabStub;
  const gmRows: { method: string; text: string }[] = [];

  beforeAll(async () => {
    github = await startGitHubStub();
    gitlab = await startGitLabStub("gitlab.com");
    for (const [k, v] of Object.entries({ ...github.env, ...gitlab.env })) vi.stubEnv(k, v);
    userDataDir = scratchDir("heygm-613-");
    vi.stubEnv("PI_OFFLINE", "1");
    quotaFixture("heygm-613-quota-", []);
    const original = InboxStore.prototype.enqueue;
    vi.spyOn(InboxStore.prototype, "enqueue").mockImplementation(function (
      this: InboxStore,
      ...args
    ) {
      if (args[0] === "gm") {
        let text: string;
        try {
          text = renderWake(args[1] as never);
        } catch {
          text = JSON.stringify(args[1]).slice(0, 400);
        }
        gmRows.push({ method: "enqueue", text });
      }
      return original.apply(this, args);
    });
    core = await startCore(fakeHost(userDataDir).host);
    delete process.env.HEYGM_QUOTA_FIXTURE_DIR;
    vi.unstubAllEnvs();
  }, 60_000);

  beforeEach(() => {
    for (const [k, v] of Object.entries({ ...github.env, ...gitlab.env })) vi.stubEnv(k, v);
    vi.stubEnv("PI_OFFLINE", "1");
  });

  afterAll(async () => {
    await core?.dispose();
    await core?.services.workspace.poolSettled();
    await core?.services.workspace.deletionsSettled();
    await catalogRefreshesSettled();
    await github?.close();
    await gitlab?.close();
    rmSync(userDataDir, { recursive: true, force: true });
  });

  afterEach(() => {
    delete process.env.HEYGM_QUOTA_FIXTURE_DIR;
    vi.unstubAllEnvs();
  });

  it("resumes a failed project-setup clone once after GitHub sign-in and records success in Activity", async () => {
    const feed: string[] = [];
    core.events.subscribe((channel, event) => {
      if (channel !== "gm:event") return;
      const e = event as { type: string; text?: string };
      if (e.text) feed.push(`${e.type}: ${e.text}`);
    });

    const originalSetup = core.services.repos.setup.bind(core.services.repos);
    let setupCalls = 0;
    const setup = vi.spyOn(core.services.repos, "setup").mockImplementation(async (spec) => {
      setupCalls++;
      if (setupCalls === 1) {
        throw new Error("fatal: could not read Username for 'https://github.com'");
      }
      return originalSetup({
        kind: "init",
        name: spec.kind === "clone" ? (spec.name ?? "alori") : "alori",
      });
    });

    try {
      expect(core.services.forges.isSignedIn("github.com")).toBe(false);

      const change = createAppTools({
        dispatch: core.dispatch,
        propose: async (_a, value) => (await core.services.projectSetups.propose(value)).text,
        actor: () => ({ kind: "gm", wake: "person" }),
      }).find((t) => t.name === "app_change");
      if (!change) throw new Error("no app_change");
      await change.run({
        action: "project-setup",
        value: {
          kind: "clone",
          origin: "https://github.com/octo/alori.git",
          work: "start on alori",
        },
        evidence: "work on alori",
      });
      const setupCard = core.services.supervisor.cards
        .snapshot()
        .find((c) => c.id.startsWith("card-project-setup-"));
      await core.dispatch("gm:cards:act", [
        setupCard?.id ?? "",
        "add",
        "chrome",
        {
          answers: [
            { name: "delivery", values: ["local-only"], changed: true },
            { name: "autonomy", values: ["merges"], changed: true },
            { name: "care", values: ["reviewed"], changed: true },
          ],
        },
      ]);
      await waitFor(() => gmRows.some((row) => row.text.includes("not-signed-in")), 10_000);

      const cardId = core.services.supervisor.cards.addGmCard({
        id: "alori-sign-in",
        title: "Sign in to GitHub to clone alori",
        body: "<p>Sign in to GitHub and try cloning again.</p>",
        actions: [
          { id: "not-now", label: "Not now", declines: true },
          {
            id: "sign-in",
            label: "Sign in to GitHub",
            default: true,
            effect: { kind: "open", target: "projects", signIn: "github.com" },
          },
        ],
      } as never);
      core.services.supervisor.cards.closeOut({ kind: "gm" }, "turn-end");
      const heardBeforeClick = gmRows.length;

      await core.dispatch("gm:cards:act", [cardId, "sign-in", "chrome"]);
      await core.dispatch("gm:forges:sign-in", ["github.com"]);
      github.device.approve();

      await waitFor(() => setupCalls === 2, 20_000);
      await waitFor(
        () =>
          gmRows
            .slice(heardBeforeClick)
            .some((r) => r.text.includes("the user added alori (repo_id ")),
        10_000,
      );

      const added = core.services.repos.list().find((r) => r.name === "alori");
      const heardAfter = gmRows.slice(heardBeforeClick).map((r) => r.text);
      expect(setupCalls).toBe(2);
      expect(added?.autonomy).toBe(true);
      expect(added?.rigor).toBe("reviewed");
      expect(heardAfter).toHaveLength(1);
      expect(heardAfter[0]).toContain("start on alori");
      expect(feed).toContain("gm_note: Signed in to GitHub.");
    } finally {
      setup.mockRestore();
    }
  }, 60_000);

  it("wakes the GM once when a non-setup gm sign-in card completes sign-in", async () => {
    core.services.forges.signOut("github.com");
    const cardId = core.services.supervisor.cards.addGmCard({
      id: "locate-sign-in",
      title: "Sign in to GitHub to list repositories",
      body: "<p>Sign in to GitHub so I can list your repositories.</p>",
      actions: [
        { id: "not-now", label: "Not now", declines: true },
        {
          id: "sign-in",
          label: "Sign in to GitHub",
          default: true,
          effect: { kind: "open", target: "projects", signIn: "github.com" },
        },
      ],
    } as never);
    core.services.supervisor.cards.closeOut({ kind: "gm" }, "turn-end");
    const heardBeforeClick = gmRows.length;

    await core.dispatch("gm:cards:act", [cardId, "sign-in", "chrome"]);
    await core.dispatch("gm:forges:sign-in", ["github.com"]);
    github.device.approve();

    await waitFor(
      () =>
        gmRows
          .slice(heardBeforeClick)
          .some((r) => r.text.includes("the user finished signing in to GitHub (github.com)")),
      20_000,
    );

    const heardAfter = gmRows.slice(heardBeforeClick).map((r) => r.text);
    expect(heardAfter).toEqual([
      `[gm-op] the user finished signing in to GitHub (github.com) after choosing Sign in to GitHub on card "Sign in to GitHub to list repositories" (${cardId}). Continue from where that card left off.`,
    ]);
  }, 60_000);

  it("wakes the GM and records Activity when a GitLab kind-name sign-in card completes sign-in", async () => {
    const feed: string[] = [];
    const unsubscribe = core.events.subscribe((channel, event) => {
      if (channel !== "gm:event") return;
      const e = event as { type: string; text?: string };
      if (e.text) feed.push(`${e.type}: ${e.text}`);
    });
    try {
      const cardId = core.services.supervisor.cards.addGmCard({
        id: "gitlab-sign-in",
        title: "Sign in to GitLab to list projects",
        body: "<p>Sign in to GitLab so I can list your projects.</p>",
        actions: [
          { id: "not-now", label: "Not now", declines: true },
          {
            id: "sign-in",
            label: "Sign in to GitLab",
            default: true,
            effect: { kind: "open", target: "projects", signIn: "gitlab" },
          },
        ],
      } as never);
      core.services.supervisor.cards.closeOut({ kind: "gm" }, "turn-end");
      const heardBeforeClick = gmRows.length;

      await core.dispatch("gm:cards:act", [cardId, "sign-in", "chrome"]);
      const signedIn = await core.dispatch("gm:forges:sign-in-key", [
        { kind: "gitlab", address: "gitlab.com", key: GITLAB_STUB_KEY },
      ]);
      expect(signedIn).toEqual({ ok: true, host: "gitlab.com" });

      await waitFor(
        () =>
          gmRows
            .slice(heardBeforeClick)
            .some((r) => r.text.includes("the user finished signing in to GitLab (gitlab.com)")),
        10_000,
      );

      const heardAfter = gmRows.slice(heardBeforeClick).map((r) => r.text);
      expect(heardAfter).toEqual([
        `[gm-op] the user finished signing in to GitLab (gitlab.com) after choosing Sign in to GitLab on card "Sign in to GitLab to list projects" (${cardId}). Continue from where that card left off.`,
      ]);
      expect(feed).toContain("gm_note: Signed in to GitLab.");
    } finally {
      unsubscribe();
      core.services.forges.signOut("gitlab.com");
    }
  }, 60_000);
});
