export const keys = {};

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
});
window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});
