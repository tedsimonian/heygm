const canvas = document.getElementById("game");
const pen = canvas.getContext("2d");
const line = document.getElementById("line");
const keys = new Set();
const walker = { x: 100, y: 200, points: 3, taken: ["root"], ready: {} };
let foe = { x: 480, y: 200, life: 60 };

const bonus = (what) => walker.taken.reduce((sum, id) => sum + TALENTS[id][what], 0);
const open = () =>
  [...new Set(walker.taken.flatMap((id) => TALENTS[id].next))].filter((id) => !walker.taken.includes(id));

addEventListener("keydown", (event) => {
  keys.add(event.key);
  const power = POWERS[Number(event.key) - 1];
  if (power) use(power);
  const pick = "qwe".indexOf(event.key);
  if (pick >= 0) take(open()[pick]);
});
addEventListener("keyup", (event) => keys.delete(event.key));

function take(id) {
  const talent = TALENTS[id];
  if (!talent || talent.points > walker.points) return;
  walker.points -= talent.points;
  walker.taken.push(id);
  line.textContent = `You took ${talent.title}.`;
}

function use(power) {
  const now = performance.now() / 1000;
  if ((walker.ready[power.id] ?? 0) > now) return;
  walker.ready[power.id] = now + power.wait;
  if (Math.hypot(foe.x - walker.x, foe.y - walker.y) > power.range) {
    line.textContent = `${power.name} does not reach.`;
    return;
  }
  foe.life -= power.damage + bonus("power");
  line.textContent = `${power.name} hits.`;
  if (foe.life <= 0) {
    walker.points += 1;
    foe = { x: 80 + Math.random() * 480, y: 60 + Math.random() * 280, life: 60 };
  }
}

function frame() {
  const step = 3;
  if (keys.has("ArrowLeft")) walker.x -= step;
  if (keys.has("ArrowRight")) walker.x += step;
  if (keys.has("ArrowUp")) walker.y -= step;
  if (keys.has("ArrowDown")) walker.y += step;
  pen.clearRect(0, 0, canvas.width, canvas.height);
  pen.fillStyle = "#e2734a";
  pen.fillRect(walker.x - 10, walker.y - 10, 20, 20);
  pen.fillStyle = "#6fa8dc";
  pen.fillRect(foe.x - 12, foe.y - 12, 24, 24);
  pen.fillStyle = "#f3e9dc";
  pen.fillText(`Life ${100 + bonus("life")}   Points ${walker.points}   Enemy ${foe.life}`, 12, 20);
  open().forEach((id, n) => pen.fillText(`${"QWE"[n]} ${TALENTS[id].title} (${TALENTS[id].points})`, 12, 380 - n * 16));
  requestAnimationFrame(frame);
}
frame();
