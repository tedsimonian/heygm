// A small game for the playtester's own tests. ?fault= breaks it on purpose.
const fault = new URLSearchParams(location.search).get("fault") ?? globalThis.FAULT ?? "";
const canvas = document.getElementById("c");
const draw = canvas.getContext("2d");
const held = new Set();
const drops = [];
const kept = [];
let x = 320;
let frame = 0;
addEventListener("keydown", (event) => held.add(event.code));
addEventListener("keyup", (event) => held.delete(event.code));
canvas.addEventListener("pointerdown", () => held.add("pointer"));

function step() {
  frame++;
  if (frame > 45) {
    if (fault === "throw") throw new Error("broken on purpose");
    if (fault === "freeze") for (;;);
    if (fault === "stall") return; // The page lives on, the game does not.
    if (fault === "outside") {
      if (frame === 46) fetch("https://example.com/score").catch(() => {});
    }
    if (fault === "leak") kept.push(new Array(40_000).fill(frame));
  }
  if (fault === "slow") for (const until = performance.now() + 90; performance.now() < until; );
  if (fault !== "deaf") {
    if (held.has("ArrowLeft")) x = Math.max(20, x - 5);
    if (held.has("ArrowRight")) x = Math.min(620, x + 5);
  }
  if (frame % 30 === 0) drops.push({ x: Math.random() * 640, y: 0 });
  draw.fillStyle = "#112233";
  draw.fillRect(0, 0, 640, 360);
  if (fault !== "blank") {
    draw.fillStyle = "#ffcc00";
    for (const drop of drops) {
      drop.y += 2;
      draw.fillRect(drop.x, drop.y, 10, 10);
    }
    draw.fillStyle = "#00ff00";
    draw.fillRect(x - 20, 320, 40, 20);
    if (held.has("pointer")) {
      draw.fillStyle = "#ff00ff";
      draw.fillRect(0, 0, 640, 100);
    }
  }
  requestAnimationFrame(step);
}
// A splash screen that stands still while the world "loads".
if (fault === "loads" || fault === "never-loads") {
  draw.fillStyle = "#223344";
  draw.fillRect(0, 0, 640, 360);
  draw.fillStyle = "#ffffff";
  draw.fillRect(220, 160, 200, 40);
  if (fault === "loads") setTimeout(() => requestAnimationFrame(step), 2_500);
} else requestAnimationFrame(step);
