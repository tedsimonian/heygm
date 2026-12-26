#!/usr/bin/env node
/**
 * Stands between a game and its server or host and makes the connection worse, whatever engine made
 * the game. Needs Node 20 or newer, nothing else, and no administrator rights.
 *
 *   node bad-network.mjs --listen 7001 --to 127.0.0.1:7000 --preset phone --seconds 60
 *   node bad-network.mjs --listen 7001 --to 127.0.0.1:7000 --ping 150 --jitter 30 --loss 5 --cut 20-25
 *   node bad-network.mjs --tcp --listen 7001 --to 127.0.0.1:7000 --preset bad       (WebSocket games)
 *
 * The game connects to the --listen port instead of the real one. UDP is the default. TCP never loses
 * data, so with --tcp a "lost" piece arrives late and holds back everything behind it.
 * Exits 0 when traffic passed, 1 when none did, and 2 when it cannot start.
 */
import { createSocket } from "node:dgram";
import { connect, createServer, isIPv6 } from "node:net";
import { parseArgs } from "node:util";

/** Ping and jitter in milliseconds, loss in percent. Ping is the whole trip there and back. */
const PRESETS = {
  good: { ping: 30, jitter: 5, loss: 0 },
  home: { ping: 125, jitter: 15, loss: 5 },
  phone: { ping: 250, jitter: 50, loss: 7 },
  bad: { ping: 500, jitter: 50, loss: 10 },
};
/** The shortest wait before Linux sends a lost TCP piece again. Others wait longer. */
const TCP_RESEND_MS = 200;
/** A UDP player who sends nothing for this long is forgotten, as a home router would. */
const QUIET_PLAYER_MS = 60_000;

class CannotStart extends Error {}

function numberIn(name, text, low, high) {
  const value = Number(text);
  if (text.trim() === "" || !Number.isFinite(value) || value < low || value > high)
    throw new CannotStart(`--${name} must be a number from ${low} to ${high}, not "${text}".`);
  return value;
}

function readTarget(text) {
  const cut = text.lastIndexOf(":");
  if (cut < 1) throw new CannotStart(`--to must look like 127.0.0.1:7000, not "${text}".`);
  const host = text.slice(0, cut).replace(/^\[|\]$/g, "");
  return { host, port: numberIn("to", text.slice(cut + 1), 1, 65_535) };
}

function readCuts(texts) {
  return texts.map((text) => {
    const [, from, to] = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(text) ?? [];
    if (from === undefined || Number(from) >= Number(to))
      throw new CannotStart(`--cut must look like 20-25 (seconds), not "${text}".`);
    return { from: Number(from) * 1000, to: Number(to) * 1000 };
  });
}

function readOptions(argv) {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        listen: { type: "string" },
        to: { type: "string" },
        preset: { type: "string", default: "home" },
        ping: { type: "string" },
        jitter: { type: "string" },
        loss: { type: "string" },
        cut: { type: "string", multiple: true, default: [] },
        seconds: { type: "string" },
        seed: { type: "string", default: "1" },
        tcp: { type: "boolean", default: false },
        open: { type: "boolean", default: false },
      },
    }));
  } catch (error) {
    throw new CannotStart(error.message);
  }
  if (!values.listen || !values.to)
    throw new CannotStart("Give --listen <port> and --to <address:port>.");
  if (!Object.hasOwn(PRESETS, values.preset))
    throw new CannotStart(`--preset must be one of ${Object.keys(PRESETS).join(", ")}.`);
  const preset = PRESETS[values.preset];
  return {
    listen: numberIn("listen", values.listen, 0, 65_535),
    target: readTarget(values.to),
    ping: values.ping === undefined ? preset.ping : numberIn("ping", values.ping, 0, 10_000),
    jitter:
      values.jitter === undefined ? preset.jitter : numberIn("jitter", values.jitter, 0, 10_000),
    loss: values.loss === undefined ? preset.loss : numberIn("loss", values.loss, 0, 100),
    cuts: readCuts(values.cut),
    seconds:
      values.seconds === undefined ? undefined : numberIn("seconds", values.seconds, 0.1, 86_400),
    seed: numberIn("seed", values.seed, 0, 4_294_967_295),
    tcp: values.tcp,
    // Only this computer can connect unless the person asks for more.
    address: values.open ? "0.0.0.0" : "127.0.0.1",
  };
}

/** The same seed gives the same run of numbers (mulberry32). */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function network(options) {
  const random = seededRandom(options.seed);
  const startedAt = performance.now();
  return {
    startedAt,
    lost: () => random() * 100 < options.loss,
    /** One way's delay: half the ping, moved up or down by as much as the jitter. */
    delay: () => Math.max(0, options.ping / 2 + (random() * 2 - 1) * options.jitter),
    /** When the current cut ends, in milliseconds from the start, or undefined while connected. */
    cutUntil() {
      const now = performance.now() - startedAt;
      return options.cuts.find((cut) => now >= cut.from && now < cut.to)?.to;
    },
  };
}

function newPlayer(number) {
  const way = () => ({ pieces: 0, bytes: 0, lost: 0 });
  return { number, up: way(), down: way(), firstAt: performance.now(), lastAt: performance.now() };
}

function count(player, way, size) {
  way.pieces += 1;
  way.bytes += size;
  player.lastAt = performance.now();
}

function startUdp(options, net, players, ready, fail) {
  const front = createSocket(options.address.includes(":") ? "udp6" : "udp4");
  const links = new Map();
  const send = (player, way, bytes, deliver) => {
    count(player, way, bytes.length);
    if (net.cutUntil() !== undefined || net.lost()) {
      way.lost += 1;
      return;
    }
    setTimeout(deliver, net.delay());
  };
  front.on("message", (bytes, from) => {
    const key = `${from.address}:${from.port}`;
    let link = links.get(key);
    if (!link) {
      // Each player gets a socket of their own, so the server sees them as separate players.
      const back = createSocket(isIPv6(options.target.host) ? "udp6" : "udp4");
      link = { back, player: newPlayer(players.length + 1), open: true };
      players.push(link.player);
      links.set(key, link);
      const { player } = link;
      back.on("message", (reply) =>
        send(player, player.down, reply, () => front.send(reply, from.port, from.address)),
      );
      back.on("error", (error) => console.error(`Player ${player.number}: ${error.message}`));
    }
    link.heardAt = performance.now();
    const { back, player } = link;
    send(player, player.up, bytes, () => {
      if (link.open) back.send(bytes, options.target.port, options.target.host);
    });
  });
  const tidy = setInterval(() => {
    for (const [key, link] of links) {
      if (performance.now() - link.heardAt < QUIET_PLAYER_MS) continue;
      link.open = false;
      link.back.close();
      links.delete(key);
    }
  }, 5_000);
  tidy.unref();
  front.on("error", fail);
  front.bind(options.listen, options.address, () => ready(front.address().port));
}

/** Passes one direction on in order. A lost or cut-off piece holds back every piece behind it. */
function delayInOrder(net, options, player, way, from, to) {
  const waiting = [];
  let readyAt = 0;
  let timer;
  let ended = false;
  // One timer for the whole queue: two timers may fire out of order, and TCP never does.
  const pump = () => {
    timer = undefined;
    while (waiting.length > 0 && waiting[0].at <= performance.now()) {
      const { bytes } = waiting.shift();
      if (to.writable) to.write(bytes);
    }
    if (waiting.length > 0) timer = setTimeout(pump, waiting[0].at - performance.now() + 1);
    else if (ended) to.end();
  };
  from.on("data", (bytes) => {
    count(player, way, bytes.length);
    let wait = net.delay();
    if (net.lost()) {
      way.lost += 1;
      wait += Math.max(TCP_RESEND_MS, options.ping);
    }
    const cutUntil = net.cutUntil();
    if (cutUntil !== undefined) wait += cutUntil - (performance.now() - net.startedAt);
    readyAt = Math.max(readyAt, performance.now() + wait);
    waiting.push({ at: readyAt, bytes });
    timer ??= setTimeout(pump, wait);
  });
  from.on("end", () => {
    ended = true;
    timer ??= setTimeout(pump, 0);
  });
}

function startTcp(options, net, players, ready, fail) {
  const front = createServer({ allowHalfOpen: true }, (near) => {
    const player = newPlayer(players.length + 1);
    players.push(player);
    const far = connect({ ...options.target, allowHalfOpen: true });
    near.setNoDelay(true);
    far.setNoDelay(true);
    delayInOrder(net, options, player, player.up, near, far);
    delayInOrder(net, options, player, player.down, far, near);
    far.on("error", (error) => {
      console.error(`Player ${player.number}: ${error.message}`);
      near.destroy();
    });
    near.on("error", () => far.destroy());
    near.on("close", () => far.destroy());
  });
  front.on("error", fail);
  front.listen(options.listen, options.address, () => ready(front.address().port));
}

function report(options, players) {
  const word = options.tcp ? "held up" : "lost";
  for (const player of players) {
    const seconds = Math.max(1, (player.lastAt - player.firstAt) / 1000);
    const line = (name, way) =>
      `  ${name}: ${way.pieces} pieces, ${way.lost} ${word}, ${(way.bytes / 1024 / seconds).toFixed(1)} KB a second`;
    console.log(`Player ${player.number}, ${seconds.toFixed(0)} seconds`);
    console.log(line("game to server", player.up));
    console.log(line("server to game", player.down));
  }
  const passed = players.some((player) => player.up.pieces > 0);
  if (!passed) console.log("Nothing came through. Is the game connecting to the --listen port?");
  return passed ? 0 : 1;
}

function main() {
  const options = readOptions(process.argv.slice(2));
  const net = network(options);
  const players = [];
  const finish = () => process.exit(report(options, players));
  const fail = (error) => {
    console.error(`Cannot listen on port ${options.listen}: ${error.message}`);
    process.exit(2);
  };
  const ready = (port) => {
    console.log(
      `Listening on ${options.address}:${port}, passing to ${options.target.host}:${options.target.port} (${options.tcp ? "TCP" : "UDP"})`,
    );
    console.log(`Adds ${options.ping} ms ping, ${options.jitter} ms jitter, ${options.loss}% loss`);
    if (options.seconds !== undefined) setTimeout(finish, options.seconds * 1000);
  };
  process.on("SIGINT", finish);
  process.on("SIGTERM", finish);
  (options.tcp ? startTcp : startUdp)(options, net, players, ready, fail);
}

try {
  main();
} catch (error) {
  if (!(error instanceof CannotStart)) throw error;
  console.error(error.message);
  process.exit(2);
}
