import { spawn, spawnSync } from "node:child_process";
import { createSocket, type Socket } from "node:dgram";
import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { type AddressInfo, connect, createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { scratchDir } from "./helpers/scratchDirs";

// Each case starts one plain Node process and passes traffic for about a second.
vi.setConfig({ testTimeout: 20_000 });

/**
 * The two tools the multiplayer and balance skills hand a helper, run as a
 * helper runs them: plain Node commands with nothing installed.
 */
const skills = "../resources/runbooks/game-craft/skills";
const BAD_NETWORK = fileURLToPath(
  new URL(`${skills}/game-multiplayer/scripts/bad-network.mjs`, import.meta.url),
);
const MATCH_RESULTS = fileURLToPath(
  new URL(`${skills}/game-balance/scripts/match-results.mjs`, import.meta.url),
);

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** Starts the tester in front of a port and answers the port the game should use. */
async function badNetwork(to: number, ...args: string[]) {
  const child = spawn(process.execPath, [
    BAD_NETWORK,
    ...["--listen", "0", "--to", `127.0.0.1:${to}`, ...args],
  ]);
  cleanups.push(() => child.kill("SIGKILL"));
  let said = "";
  child.stdout.on("data", (text) => {
    said += text;
  });
  const ended = once(child, "exit").then(([code]) => ({ code, said }));
  await vi.waitFor(() => expect(said).toMatch(/Listening on/), { timeout: 10_000 });
  return { port: Number(/Listening on 127\.0\.0\.1:(\d+)/.exec(said)?.[1]), ended };
}

/** A game server that sends every UDP message straight back, and notes who spoke. */
async function echoServer() {
  const speakers = new Set<number>();
  const server = createSocket("udp4");
  cleanups.push(() => server.close());
  server.on("message", (bytes, from) => {
    speakers.add(from.port);
    server.send(bytes, from.port, from.address);
  });
  server.bind(0, "127.0.0.1");
  await once(server, "listening");
  return { port: server.address().port, speakers };
}

function player(): Socket {
  const socket = createSocket("udp4");
  cleanups.push(() => socket.close());
  return socket;
}

describe("the bad internet tester", () => {
  it("adds the asked ping and keeps two players apart", async () => {
    const server = await echoServer();
    const net = await badNetwork(server.port, "--ping", "200", "--jitter", "0", "--loss", "0");
    for (const socket of [player(), player()]) {
      const sentAt = performance.now();
      socket.send("jump", net.port, "127.0.0.1");
      const [reply] = await once(socket, "message");
      expect(String(reply)).toBe("jump");
      // Node may fire a timer a millisecond early on each of the two ways.
      expect(performance.now() - sentAt).toBeGreaterThanOrEqual(198);
    }
    expect(server.speakers.size).toBe(2);
  });

  it("loses about as many messages as asked, and says how many", async () => {
    const server = await echoServer();
    const net = await badNetwork(
      server.port,
      ...["--ping", "0", "--jitter", "0", "--loss", "30", "--seconds", "2"],
    );
    const socket = player();
    let back = 0;
    socket.on("message", () => {
      back += 1;
    });
    for (let sent = 0; sent < 500; sent += 1) {
      socket.send("x", net.port, "127.0.0.1");
      if (sent % 50 === 0) await new Promise((resolve) => setTimeout(resolve, 5));
    }
    const { code, said } = await net.ended;
    expect(code).toBe(0);
    // Kept both ways: 0.7 x 0.7 of 500 is 245.
    expect(back).toBeGreaterThan(200);
    expect(back).toBeLessThan(290);
    expect(said).toMatch(/game to server: 500 pieces, 1[2-7]\d lost/);
  });

  it("holds a TCP game's bytes in order through a cut and loses none", async () => {
    const server = createServer((socket) => socket.pipe(socket));
    cleanups.push(() => server.close());
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const net = await badNetwork(
      (server.address() as AddressInfo).port,
      ...["--tcp", "--ping", "20", "--jitter", "10", "--loss", "20", "--cut", "0.1-0.8"],
    );
    const socket = connect(net.port, "127.0.0.1");
    cleanups.push(() => socket.destroy());
    let back = "";
    socket.on("data", (bytes) => {
      back += String(bytes);
    });
    let sent = "";
    for (let step = 0; step < 40; step += 1) {
      socket.write(`${step},`);
      sent += `${step},`;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    await vi.waitFor(() => expect(back).toBe(sent), { timeout: 15_000 });
  });

  it("fails when the game never connected, and explains a wrong option", async () => {
    const server = await echoServer();
    const net = await badNetwork(server.port, "--seconds", "0.2");
    const { code, said } = await net.ended;
    expect(code).toBe(1);
    expect(said).toContain("Nothing came through");
    const wrong = spawnSync(process.execPath, [BAD_NETWORK, "--listen", "0"], { encoding: "utf8" });
    expect(wrong.status).toBe(2);
    expect(wrong.stderr).toContain("--to");
  });
});

/** Matches between two picks, of which the first wins the given number. */
function duels(first: string, second: string, plays: number, wins: number, extra = "") {
  return Array.from({ length: plays }, (_, at) => {
    const won = at < wins ? 1 : 0;
    const id = `${first}-${second}${extra.replace(",", "-")}-${at}`;
    return `${id},${first},${won}${extra}\n${id},${second},${1 - won}${extra}\n`;
  }).join("");
}

function judge(csv: string, ...args: string[]) {
  const file = join(scratchDir("game-balance-"), "results.csv");
  writeFileSync(file, csv);
  const { status, stdout, stderr } = spawnSync(process.execPath, [MATCH_RESULTS, ...args, file], {
    encoding: "utf8",
  });
  return { status, stdout, stderr };
}

describe("the match results checker", () => {
  it("will not call seven wins in ten matches unfair", () => {
    const { status, stdout } = judge(`match,pick,won\n${duels("axe", "bow", 10, 7)}`);
    expect(status).toBe(0);
    expect(stdout).toMatch(/axe .* 70\.0% .* cannot tell yet/);
    expect(stdout).toMatch(/needs about 5\d0 matches/);
  });

  it("names the strong and the weak pick once there is proof, and passes a fair pair", () => {
    const unfair = judge(`match,pick,won\n${duels("axe", "bow", 1000, 600)}`);
    expect(unfair.status).toBe(1);
    expect(unfair.stdout).toMatch(/axe .*TOO STRONG/);
    expect(unfair.stdout).toMatch(/bow .*TOO WEAK/);
    const fair = judge(`match,pick,won\n${duels("axe", "bow", 2000, 1010)}`);
    expect(fair.status).toBe(0);
    expect(fair.stdout.match(/fair enough/g)).toHaveLength(2);
  });

  it("knows a fair share in a four player match is a quarter, and counts teammates once", () => {
    const four = Array.from({ length: 800 }, (_, at) =>
      ["red", "blue", "gold", "teal"]
        .map((pick, seat) => `${at},${pick},${at % 4 === seat ? 1 : 0}\n`)
        .join(""),
    ).join("");
    const free = judge(`match,pick,won\n${four}`);
    expect(free.status).toBe(0);
    expect(free.stdout).toMatch(/red +25\.0% +800 +25\.0% +25\.0%/);
    const teams = judge(
      "match,side,pick,won\n1,A,axe,1\n1,A,axe,1\n1,B,bow,0\n1,B,axe,0\n2,A,axe,1\n2,A,axe,1\n2,B,bow,0\n",
    );
    // Match 1 has an axe on both sides, so only match 2 says anything about it.
    expect(teams.stdout).toMatch(/axe +75\.0% +1 +100\.0%/);
  });

  it("judges who went first, each skill group and each pair", () => {
    const first = judge(
      `match,start,won\n${duels("first", "second", 1000, 600)}`,
      ...["--what", "start"],
    );
    expect(first.stdout).toMatch(/first .*TOO STRONG/);
    const groups = judge(
      `match,pick,won,skill\n${duels("axe", "bow", 1000, 600, ",new")}${duels("axe", "bow", 1000, 500, ",expert")}`,
      ...["--by", "skill", "--against"],
    );
    expect(groups.stdout).toMatch(/skill: new.*axe against bow .*TOO STRONG.*skill: expert/s);
    expect(groups.stdout.split("skill: expert")[1]).not.toContain("TOO");
  });

  it("refuses results it cannot trust", () => {
    expect(judge("match,pick,won\n1,axe,1\n1,bow,1\n").stderr).toContain("hands out 2 wins");
    expect(judge("match,pick,won\n1,axe,1\n").stderr).toContain("one side only");
    expect(judge("match,pick,won\n1,axe,\n").stderr).toContain("row 2");
    expect(judge("match,pick\n1,axe\n")).toMatchObject({ status: 2 });
  });
});
