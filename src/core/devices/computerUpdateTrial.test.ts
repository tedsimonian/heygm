import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { remoteLoginWords } from "@shared/remoteLogin";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bundle, HOME_APP, stops, world } from "../../../tests/helpers/computerUpdateWorld";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import * as platform from "../platform";
import {
  type BackgroundContext,
  launchctlAt,
  readInstalled,
  startInBackground,
} from "../workMode/background";
import { fetchedLauncher } from "../workMode/join";
import { setAsidePath } from "../workMode/updateTrial";
import { DeviceUpdateNudge } from "./deviceUpdateNudge";

// Integration budget (docs/test-cohorts.md): real TLS on loopback and the
// Mac's own tar, a computer's run started again on the real clock, and an
// update's watcher in the system's shell with a stand-in launchctl. A poll
// waits for a computer that crosses the connection and starts again, so it
// waits for the rest of the test's budget (tests/helpers/waitWindow.ts).
vi.setConfig({ testTimeout: 10_000 });

afterEach(async () => {
  for (const stop of stops.splice(0).reverse()) await stop();
});

/**
 * A copy that does not start (a plan, piece 3; docs/work-mode.md, "A
 * copy that does not start"): an update over the connection keeps the copy
 * it replaces until the new one has reached this Mac once, and goes back to
 * it by itself otherwise; this Mac then names the version that did not start
 * and does not send it there again. The background answers through a
 * stand-in launchctl that is a program of its own, as the watcher the old
 * run leaves behind runs it, writing down what it was asked; the test plays
 * launchd, starting each copy the agent names.
 */
describe("a computer whose update brought a copy that does not start", () => {
  /** A background whose launchctl is a stand-in program of the test's, writing down each ask. */
  function standInBackground(dataDir: string) {
    const dir = scratchDir("heygm-update-launchctl-");
    const log = join(dir, "asked.log");
    const program = join(dir, "launchctl");
    // Once `loggedOut` runs, launchd knows no session there: agents start at the next login.
    const away = join(dir, "logged-out");
    writeFileSync(
      program,
      `#!/bin/sh\necho "$*" >> "${log}"\nif [ -e "${away}" ]; then case "$1" in bootstrap|print) exit 113;; esac; fi\n`,
      { mode: 0o755 },
    );
    const context: BackgroundContext = {
      flavor: "release",
      dataDir,
      homeDir: scratchDir("heygm-update-agents-"),
      uid: 502,
      launchctl: launchctlAt(program),
    };
    const asked = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : []);
    return { context, asked, loggedOut: () => writeFileSync(away, "") };
  }

  it("goes back to the copy it kept when the new one exits at start, and this Mac names that version and does not send it again", async () => {
    const at = await world({
      kept: true,
      app: bundle("the home's own copy"),
      waitMs: 200,
    });
    const { context, asked } = standInBackground(at.dataDir);
    const service = readInstalled(at.dataDir).service;
    if (!service) throw new Error("no agent");
    const appDir = join(at.dataDir, "app");
    const kept = join(appDir, "HeyGM.app");

    const before = at.start({ appVersion: "0.1.20", trialSeconds: 2 }, context);
    await expect.poll(() => at.view()?.otherVersion?.updateBy).toBe("connection");
    const updating = at.computers.update(at.deviceId);
    expect(await before.ended).toBe("updated");
    expect(at.kept()).toBe("the home's own copy");
    expect(
      readFileSync(join(`${kept}.previous`, "Contents", "Resources", "marker"), "utf8").trim(),
    ).toBe("the copy it kept");

    // As launchd would, the new copy starts, and exits at once: it never reaches this Mac.
    const program = join(kept, "Contents", "MacOS", "HeyGM");
    expect(spawnSync(program, ["work", "run"]).status).toBe(1);
    const updated = await updating;
    if ("asks" in updated) throw new Error("Update asked for a password.");

    // The watcher put the previous copy back and had launchd start the agent again.
    await expect.poll(() => at.kept(), { timeout: 8_000 }).toBe("the copy it kept");
    await expect.poll(asked, { timeout: 8_000 }).toEqual([`kickstart -k gui/502/${service.label}`]);
    expect(readdirSync(appDir).sort()).toEqual(["HeyGM.app", "went-back.json"]);

    // That copy's run tells this Mac, which says once which version did not
    // start there: its own, the one it sent. Once heard, it is not said again.
    const builder = { name: "Mac mini", user: "builder", onThisMac: true };
    at.start({ appVersion: "0.1.20" }, context);
    await expect
      .poll(() => at.feed().slice(-2))
      .toEqual(remoteLoginWords.wentBack(builder, HOME_APP));
    expect(at.computers.failedHere(at.deviceId)).toBe(true);
    await expect.poll(() => readdirSync(appDir)).toEqual(["HeyGM.app"]);

    // Nothing sends that version there by itself and no update card asks
    // for it, where any other gap is updated by itself.
    const nudged = (failedHere: (deviceId: string) => boolean) => {
      const done = { cards: [] as string[], updates: [] as string[] };
      new DeviceUpdateNudge({
        devices: () => at.computers.list(),
        homeApp: () => HOME_APP,
        failedHere,
        // Started and never answered: what it began is all this reads.
        update: (deviceId) => {
          done.updates.push(deviceId);
          return new Promise(() => {});
        },
        cards: {
          raise: (card) => void done.cards.push(card.id),
          withdraw: () => undefined,
          has: () => false,
          chosenAction: () => undefined,
        },
        broadcastEvent: () => undefined,
      }).refresh(at.deviceId);
      return done;
    };
    expect(nudged((deviceId) => at.computers.failedHere(deviceId))).toEqual({
      cards: [],
      updates: [],
    });
    expect(nudged(() => false)).toEqual({ cards: [], updates: [at.deviceId] });
    const said = at.said.length;
    await expect(at.computers.update(at.deviceId)).rejects.toThrow(
      remoteLoginWords.failedHere(builder, HOME_APP).join(" "),
    );
    expect(at.said.length).toBe(said);
    expect(at.kept()).toBe("the copy it kept");
  });

  it("keeps the new copy and lets the previous one go once the new one reaches this Mac", async () => {
    const at = await world({
      kept: true,
      app: bundle("the home's own copy"),
    });
    const { context, asked } = standInBackground(at.dataDir);
    const appDir = join(at.dataDir, "app");

    // Its wait outlasts any start here; the watcher ends as soon as the trial does.
    const before = at.start({ appVersion: "0.1.20", trialSeconds: 60 }, context);
    await expect.poll(() => at.view()?.otherVersion?.updateBy).toBe("connection");
    const updating = at.computers.update(at.deviceId);
    expect(await before.ended).toBe("updated");
    expect(readdirSync(appDir)).toContain("HeyGM.app.previous");

    // The new copy's run reaches this Mac: the trial ends, and the previous copy goes.
    at.start({ appVersion: HOME_APP }, context);
    const updated = await updating;
    if ("asks" in updated) throw new Error("Update asked for a password.");
    expect(updated.otherVersion).toBeUndefined();
    await expect.poll(() => readdirSync(appDir)).toEqual(["HeyGM.app"]);
    expect(at.kept()).toBe("the home's own copy");
    expect(at.computers.failedHere(at.deviceId)).toBe(false);
    // The watcher found the trial ended, so it went back on nothing.
    expect(asked()).toEqual([]);
  });

  // A Mac's first update and an update across the rename keep the trial too
  // (a plan, piece 2): what they rewrote is put back, not only the copy.
  it("on a Mac's first update, takes the copy away and has the agent start the Mac's own app again", async () => {
    const runnerPlatform = vi.spyOn(platform, "hostPlatform").mockReturnValue("linux");
    stops.push(() => {
      runnerPlatform.mockRestore();
    });
    const at = await world({ fromAnotherMac: true, waitMs: 200 });
    const { context, asked } = standInBackground(at.dataDir);
    const installedApp = bundle("the Mac's own app");
    const ownLauncher = fetchedLauncher(installedApp);
    if (!ownLauncher) throw new Error("no launcher");
    await startInBackground({ ...context }, { launcher: ownLauncher, env: {}, app: null });
    const service = readInstalled(at.dataDir).service;
    if (!service) throw new Error("no agent");
    const agentBefore = readFileSync(service.file, "utf8");
    const record = readFileSync(join(at.dataDir, "installed.json"), "utf8");

    const setUp = asked().length;
    const before = at.start({ appVersion: "0.1.20", trialSeconds: 2 }, context);
    await expect.poll(() => at.view()?.otherVersion?.updateBy).toBe("connection");
    const updating = at.computers.update(at.deviceId);
    expect(await before.ended).toBe("updated");
    const kept = join(at.dataDir, "app", "HeyGM.app");
    expect(readInstalled(at.dataDir)).toEqual({ service, app: kept });
    expect(readFileSync(service.file, "utf8")).not.toBe(agentBefore);

    // The kept copy exits at start: it never reaches this Mac.
    expect(spawnSync(join(kept, "Contents", "MacOS", "HeyGM"), ["work", "run"]).status).toBe(1);
    const updated = await updating;
    if ("asks" in updated) throw new Error("Update asked for a password.");

    await expect.poll(() => existsSync(kept), { timeout: 8_000 }).toBe(false);
    // launchd read it once for the new copy, then once more for the one put back.
    const readAnew = [`bootout gui/502/${service.label}`, `bootstrap gui/502 ${service.file}`];
    await expect
      .poll(() => asked().slice(setUp), { timeout: 8_000 })
      .toEqual([...readAnew, ...readAnew]);
    expect(readFileSync(service.file, "utf8")).toBe(agentBefore);
    expect(readFileSync(join(at.dataDir, "installed.json"), "utf8")).toBe(record);
    expect(readdirSync(join(at.dataDir, "app"))).toEqual(["went-back.json"]);
    expect(readFileSync(join(installedApp, "Contents", "Resources", "marker"), "utf8").trim()).toBe(
      "the Mac's own app",
    );
  });

  // A computer running the home's source is brought back to a release when the
  // home runs one (docs/devices.md, "Matching the home's build"): the release
  // replaces the copy kept at the same path, and the trial puts the build back.
  it("brings a computer running the home's source back to the release, and goes back to its build when the release does not start", async () => {
    // On another Mac: another account on this Mac is compared by version alone, never by build.
    const at = await world({
      kept: true,
      app: bundle("the home's own copy"),
      waitMs: 200,
      fromAnotherMac: true,
    });
    const { context, asked } = standInBackground(at.dataDir);
    const kept = join(at.dataDir, "app", "HeyGM.app");
    // Its agent starts a build of the home's source, as a source match leaves it.
    const build = scratchDir("heygm-update-source-build-");
    await startInBackground(
      { ...context },
      { launcher: { executable: "/bin/sh", args: [build] }, env: {}, app: kept },
    );
    const service = readInstalled(at.dataDir).service;
    if (!service) throw new Error("no agent");
    const agentBefore = readFileSync(service.file, "utf8");
    expect(agentBefore).toContain(build);
    const record = readFileSync(join(at.dataDir, "installed.json"), "utf8");

    const setUp = asked().length;
    const before = at.start(
      {
        appVersion: HOME_APP,
        trialSeconds: 2,
        sourceRun: build,
        build: { commit: "a".repeat(40), source: true },
      },
      context,
    );
    // The home runs a release, so the computer's own source run is not the same build.
    await expect.poll(() => at.view()?.otherVersion?.source).toBeUndefined();
    await expect.poll(() => at.view()?.otherVersion?.updateBy).toBe("connection");
    const updating = at.computers.update(at.deviceId);
    expect(await before.ended).toBe("updated");
    // The home's copy replaced the one kept there, which is set aside whole, and the agent starts it.
    expect(at.kept()).toBe("the home's own copy");
    expect(readFileSync(service.file, "utf8")).not.toContain(build);
    expect(
      readFileSync(
        join(setAsidePath(at.dataDir), "2-HeyGM.app", "Contents", "Resources", "marker"),
        "utf8",
      ).trim(),
    ).toBe("the copy it kept");

    // The release exits at start: it never reaches this Mac.
    expect(spawnSync(join(kept, "Contents", "MacOS", "HeyGM"), ["work", "run"]).status).toBe(1);
    const updated = await updating;
    if ("asks" in updated) throw new Error("Update asked for a password.");

    // The kept copy, the agent's file and the record are back, and launchd read the agent anew.
    await expect.poll(() => at.kept(), { timeout: 8_000 }).toBe("the copy it kept");
    await expect
      .poll(() => asked().slice(setUp).includes(`bootstrap gui/502 ${service.file}`), {
        timeout: 8_000,
      })
      .toBe(true);
    expect(readFileSync(service.file, "utf8")).toBe(agentBefore);
    expect(readFileSync(join(at.dataDir, "installed.json"), "utf8")).toBe(record);
    expect(existsSync(build)).toBe(true);
  });
});
