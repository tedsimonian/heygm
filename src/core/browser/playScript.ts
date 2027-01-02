/**
 * What runs inside the page that a script plays (docs/task-browser.md, "A
 * whole play in one script"). It is kept as text: a function's own source
 * would lose its helpers in the built app (`scripts/minify-main.ts`).
 */

/** What a helper's script is given as `play`. */
// i18n-exempt: runs in the page; its errors are read by the helper that wrote the script
const KIT = `
  function kit(tellName) {
      const page = globalThis;
      const tell = page[tellName];
      const waiting = new Map();
      let last = 0;
      const ask = (told) => new Promise((done, fail) => {
          last += 1;
          waiting.set(last, { done, fail });
          tell(JSON.stringify({ id: last, ...told }));
      });
      page.heygmPlayAnswer = (id, failed) => {
          const one = waiting.get(id);
          waiting.delete(id);
          if (failed)
              one?.fail(new Error(failed));
          else
              one?.done();
      };
      // Asked for at each use, so a faster clock counts here too.
      const wait = (seconds) => new Promise((done) => void setTimeout(done, seconds * 1000));
      const shown = (element) => {
          const box = element.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== "hidden";
      };
      const find = (what) => {
          let found = [];
          try {
              found = [...document.querySelectorAll(what)];
          }
          catch {
              // Words on the page, not a selector.
          }
          const visible = found.find(shown);
          if (visible)
              return visible;
          const words = [...document.querySelectorAll("body *")].filter((element) => shown(element) && element.textContent?.trim() === what);
          const deepest = words.at(-1);
          if (!deepest)
              throw new Error(\`nothing shown matches \${what}\`);
          return deepest;
      };
      const at = async (x, y) => {
          await ask({ op: "pointer", x, y, down: true });
          await wait(0.08);
          await ask({ op: "pointer", x, y, down: false });
          await wait(0.05);
      };
      page.heygmPlay = {
          wait,
          key: async (key, seconds = 0.08) => {
              await ask({ op: "key", key, down: true });
              await wait(seconds);
              await ask({ op: "key", key, down: false });
              await wait(0.05);
          },
          click: async (what, y) => {
              if (typeof what === "number")
                  return at(what, y ?? 0.5);
              const element = find(what);
              element.scrollIntoView({ block: "nearest", behavior: "instant" });
              const box = element.getBoundingClientRect();
              const [left, top] = [box.left + box.width / 2, box.top + box.height / 2];
              const hit = document.elementFromPoint(left, top);
              if (hit && !element.contains(hit) && !hit.contains(element))
                  throw new Error(\`\${what} is covered by <\${hit.tagName.toLowerCase()}\${hit.id ? \` id=\${hit.id}\` : ""}>\`);
              return at(left / (innerWidth - 1), top / (innerHeight - 1));
          },
          fill: (what, text) => {
              const field = find(what);
              field.focus();
              field.value = text;
              for (const name of ["input", "change"])
                  field.dispatchEvent(new Event(name, { bubbles: true }));
          },
          until: async (true_, seconds = 10) => {
              const ends = performance.now() + seconds * 1000;
              while (!(await true_())) {
                  if (performance.now() > ends)
                      throw new Error(\`waited \${seconds} s for \${String(true_).slice(0, 160)}\`);
                  await wait(0.05);
              }
          },
          check: async (name, passed, saw) => ask({
              op: "check",
              name: String(name).slice(0, 200),
              passed: Boolean(await (typeof passed === "function" ? passed() : passed)),
              ...(saw === undefined
                  ? {}
                  : { saw: (typeof saw === "string" ? saw : JSON.stringify(saw))?.slice(0, 200) }),
          }),
          photo: async (name) => {
              page.heygmPlayHolds = true;
              try {
                  await ask({ op: "photo", name: String(name) });
              }
              finally {
                  page.heygmPlayHolds = false;
              }
          },
      };
  }`;

/**
 * A faster clock that stays true: each real frame plays several whole steps of
 * a sixtieth of a second, so the game's own sums see the steps they always see.
 */
const FAST_CLOCK = `
  function fastClock(speed) {
      const page = globalThis;
      const RealDate = Date;
      const frame = requestAnimationFrame.bind(globalThis);
      const step = 1000 / 60;
      let time = performance.now();
      const origin = RealDate.now() - time;
      let last = 0;
      const timers = new Map();
      // A game may take back a step while this frame plays, so each is looked up as it comes.
      const frames = new Map();
      const safely = (run) => {
          try {
              run();
          }
          catch (error) {
              reportError(error);
          }
      };
      const later = (every) => (run, ms, ...more) => {
          last += 1;
          const wait = Math.max(every ? 1 : 0, Number(ms) || 0);
          timers.set(last, {
              at: time + wait,
              ...(every ? { every: wait } : {}),
              run: () => void (typeof run === "function" ? run(...more) : new Function(String(run))()),
          });
          return last;
      };
      const due = () => {
          for (const [id, timer] of [...timers].sort(([, a], [, b]) => a.at - b.at)) {
              if (timer.at > time || !timers.has(id))
                  continue;
              if (timer.every)
                  while (timer.at <= time && timers.has(id)) {
                      timer.at += timer.every;
                      safely(timer.run);
                  }
              else {
                  timers.delete(id);
                  safely(timer.run);
              }
          }
      };
      const tick = () => {
          frame(tick);
          for (let n = 0; n < speed && !page.heygmPlayHolds; n++) {
              time += step;
              due();
              for (const id of [...frames.keys()]) {
                  const run = frames.get(id);
                  frames.delete(id);
                  if (run)
                      safely(() => run(time));
              }
          }
      };
      Object.assign(globalThis, {
          setTimeout: later(false),
          setInterval: later(true),
          clearTimeout: (id) => void timers.delete(id),
          clearInterval: (id) => void timers.delete(id),
          requestAnimationFrame: (run) => {
              last += 1;
              frames.set(last, run);
              return last;
          },
          cancelAnimationFrame: (id) => void frames.delete(id),
          Date: new Proxy(RealDate, {
              construct: (target, given, as) => Reflect.construct(target, given.length > 0 ? given : [origin + time], as),
              get: (target, name) => name === "now" ? () => Math.floor(origin + time) : Reflect.get(target, name),
          }),
      });
      performance.now = () => time;
      frame(tick);
  }`;

/** Runs before the game. The page tells through `globalThis[tell]`. */
export function playScript(tell: string, speed: number): string {
  const clock = speed > 1 ? `(${FAST_CLOCK})(${speed});` : "";
  return `(${KIT})(${JSON.stringify(tell)});${clock}`;
}
