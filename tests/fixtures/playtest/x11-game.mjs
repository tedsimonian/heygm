#!/usr/bin/env node
// A small Linux game for the playtester's own tests: one window, one square
// moved by the arrow keys, spoken straight to the screen so it needs no
// library. FAULT breaks it on purpose.
import { connect } from "node:net";

const fault = process.env.FAULT ?? "";
const [W, H] = [400, 300];
const socket = connect(`/tmp/.X11-unix/X${process.env.DISPLAY.slice(1)}`);
const request = (opcode, detail, ...words) => {
  const body = Buffer.alloc(4 + words.length * 4);
  body.set([opcode, detail]);
  body.writeUInt16LE(1 + words.length, 2);
  words.forEach((word, index) => {
    body.writeUInt32LE(word >>> 0, 4 + index * 4);
  });
  socket.write(body);
};
const pair = (a, b) => (a & 0xffff) | (b << 16);
const hello = Buffer.alloc(12);
hello[0] = 0x6c;
hello.writeUInt16LE(11, 2);
socket.write(hello);

const LEFT = 113;
const RIGHT = 114;
const ESCAPE = 9;
const held = new Set();
let base = 0;
let setup = Buffer.alloc(0);
socket.on("data", (chunk) => {
  if (base) {
    for (let at = 0; at + 32 <= chunk.length; at += 32) {
      if (chunk[at] === 2) held.add(chunk[at + 1]);
      if (chunk[at] === 3) held.delete(chunk[at + 1]);
    }
    if (held.has(ESCAPE)) process.exit(0);
    return;
  }
  setup = Buffer.concat([setup, chunk]);
  if (setup.length < 8 || setup.length < 8 + setup.readUInt16LE(6) * 4) return;
  base = setup.readUInt32LE(12);
  const screen = 40 + ((setup.readUInt16LE(24) + 3) & ~3) + setup[29] * 8;
  const [window, gc, canvas] = [base + 1, base + 2, base + 3];
  request(
    1,
    24,
    window,
    setup.readUInt32LE(screen),
    pair(20, 20),
    pair(W, H),
    pair(0, 1),
    0,
    0x800,
    3,
  );
  request(8, 0, window);
  request(55, 0, gc, window, 0);
  request(53, 24, canvas, window, pair(W, H));
  let x = 200;
  let frame = 0;
  const kept = [];
  const fill = (color, left, top, width, height) => {
    request(56, 0, gc, 4, color);
    request(70, 0, canvas, gc, pair(left, top), pair(width, height));
  };
  console.log(`seed ${process.env.HEYGM_SEED}`);
  const timer = setInterval(
    () => {
      frame++;
      if (frame > 60) {
        if (fault === "crash") process.kill(process.pid, "SIGSEGV");
        if (fault === "exception") throw new Error("broken on purpose");
        if (fault === "freeze") clearInterval(timer);
        if (fault === "leak") kept.push(Buffer.alloc(1_000_000, 1));
      }
      if (fault !== "deaf") {
        if (held.has(LEFT)) x = Math.max(20, x - 4);
        if (held.has(RIGHT)) x = Math.min(W - 20, x + 4);
      }
      fill(0x112233, 0, 0, W, H);
      if (fault !== "blank") fill(0x00ff00, x - 20, 250, 40, 20);
      // Shown in one go, as games do: a picture taken between two draws would miss the square.
      request(62, 0, canvas, window, gc, 0, 0, pair(W, H));
    },
    fault === "slow" ? 100 : 16,
  );
});
