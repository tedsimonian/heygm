import { DISHES, GUESTS, HAPPENINGS, INGREDIENTS } from "./harbor.js";

const state = { day: 1, coins: 20, mood: 5, served: 0, line: [], stock: {} };
for (const [id, one] of Object.entries(INGREDIENTS)) state.stock[id] = one.stock;
const log = (words) => {
  const line = document.createElement("li");
  line.textContent = words;
  document.querySelector("#log").prepend(line);
};
const byId = (list, id) => list.find((one) => one.id === id);
const pick = (wants) => {
  let left = Math.random() * wants.reduce((sum, one) => sum + one.weight, 0);
  return wants.find((one) => (left -= one.weight) < 0) ?? wants[0];
};
function arrive(id) {
  const guest = byId(GUESTS, id);
  state.line.push({ guest, dish: byId(DISHES, pick(guest.wants).dish), left: guest.patience });
  log(`${guest.name} sits down.`);
}
const effects = {
  arrive: (it) => arrive(it.guest),
  mood: (it) => (state.mood = Math.max(0, state.mood + it.by)),
  stock: (it) => (state.stock[it.of] += it.n),
};
function happen(when, count) {
  for (const one of HAPPENINGS)
    if (one.when === when && count % one.every === 0) {
      log(`${one.name}!`);
      for (const it of one.does) effects[it.do](it);
    }
}
function serve(dish) {
  const first = state.line[0];
  if (!first) return;
  if (dish.uses.some((it) => state.stock[it.of] < it.n)) return log(`Not enough for ${dish.name}.`);
  for (const it of dish.uses) state.stock[it.of] -= it.n;
  state.line.shift();
  const right = dish.id === first.dish.id;
  state.coins += right ? dish.price + first.guest.tip : 0;
  state.mood += right ? 1 : -1;
  state.served += 1;
  log(right ? `${first.guest.name} loves it.` : `${first.guest.name} wanted ${first.dish.name}.`);
  happen("served", state.served);
  if (state.line.length === 0) nextDay();
  draw();
}
function nextDay() {
  state.day += 1;
  happen("day", state.day);
  arrive(GUESTS[state.day % GUESTS.length].id);
}
function draw() {
  document.querySelector("#top").textContent = `Day ${state.day} · ${state.coins} coins · mood ${state.mood}`;
  const first = state.line[0];
  document.querySelector("#guest").textContent = first ? `${first.guest.name} wants ${first.dish.name}` : "";
  document.querySelector("#kitchen").replaceChildren(
    ...DISHES.map((dish) => {
      const button = document.createElement("button");
      button.textContent = `${dish.name} (${dish.price})`;
      button.onclick = () => serve(dish);
      return button;
    }),
  );
}
arrive(GUESTS[0].id);
draw();
