/** Moon Hop, the example game of the website: its story, its numbers and its decisions. */
import { openDatabase } from "../../src/core/storage/db";
import { StoryStore } from "../../src/core/story/storyStore";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import { emptyContent, type StoryContent } from "../../src/shared/story/types";

export const IDEA =
  "Moon Hop. A small hooded hero jumps across a sleeping valley, and has to be home before the moon goes down.";

const at = (path: string) => ({ "@path": path });
const json = (value: unknown) => JSON.stringify(value, null, 2);

/** A page that plays: the hero stands before the first jump of a night valley, drawn in blocks. */
const PAGE = `<!doctype html><html><head><title>Moon Hop</title><style>
html,body{margin:0;height:100%;background:#2b2358;overflow:hidden}canvas{width:100%;height:100%;object-fit:cover;object-position:left bottom;image-rendering:pixelated;display:block}
</style></head><body><canvas width="208" height="130"></canvas><script type="module">
const jumps = await (await fetch("data/jumps.json")).json();
const c = document.querySelector("canvas").getContext("2d");
const box = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
box("#2b2358", 0, 0, 208, 130);
for (let n = 0; n < 46; n++) box("#8f86d6", (n * 53) % 208, (n * 29) % 70, 1, 1);
box("#fff6e6", 168, 12, 16, 16);
for (let x = 0; x < 208; x += 8) { const h = 22 + ((x * 7) % 5) * 5; box("#4a3b93", x, 96 - h, 8, h + 40); }
let x = 0;
const ground = (w) => { box("#4fc79f", x, 92, w, 4); box("#b4532f", x, 96, w, 40); x += w; };
const pine = (left) => { box("#2f8f78", left + 3, 76, 2, 4); box("#2f8f78", left + 1, 80, 6, 5); box("#2f8f78", left, 85, 8, 5); box("#5b2f2a", left + 3, 90, 2, 2); };
ground(44); pine(6);
box("#fff6e6", 30, 82, 8, 8); box("#1b1030", 32, 84, 2, 3); box("#1b1030", 35, 84, 2, 3); box("#fff6e6", 31, 90, 2, 2); box("#fff6e6", 35, 90, 2, 2);
for (const jump of jumps) {
  const wide = jump.width * 4;
  if (jump.step) { box("#4fc79f", x + wide / 2 - 4, 98, 8, 3); box("#b4532f", x + wide / 2 - 4, 101, 8, 30); }
  for (let d = 0; d <= 6; d++) box("#ffc23a", x + (wide * d) / 6, 80 - Math.sin((Math.PI * d) / 6) * 16, 2, 2);
  x += wide; ground(28); pine(x - 16);
}
ground(208);
</script></body></html>`;

/** The game's files. The numbers and the rule are the ones the website's own example uses. */
export const FILES: Record<string, string> = {
  "index.html": PAGE,
  "data/jumps.json": json([
    { id: "first", name: "First gap", width: 6, step: true },
    { id: "bridge", name: "Old bridge", width: 7, step: false },
    { id: "pines", name: "Two pines", width: 8, step: false },
    { id: "river", name: "The river", width: 9, step: true },
  ]),
  "rules.js": `// How far players jump, in blocks: an average player makes 5.4, and most are near that.
export const lands = (jump, luck) => jump.step || 5.36 + 1.68 * luck >= jump.width;`,
  ".heygm/editors/jumps.json": json({
    version: 1,
    title: "Jumps",
    data: { jumps: "data/jumps.json" },
    components: [
      { id: "root", component: "Row", children: ["all", "try"] },
      {
        id: "all",
        component: "Collection",
        items: at("/jumps"),
        name: "name",
        fields: [
          { key: "width", label: "Width", kind: "number", min: 2, max: 12 },
        ],
      },
      {
        id: "try",
        component: "Try",
        run: "jumps.js",
        button: "Jump",
        label: "Players who land, of 100",
        pick: at("/jumps"),
        max: 100,
      },
    ],
  }),
  ".heygm/editors/jumps.js": `import { lands } from "../../rules.js";
const luck = (n) => { const p = (n + 0.5) / 1000; return Math.log(p / (1 - p)) / 1.7; };
const pick = (jumps, one) => jumps.find(({ id }) => id === (one?.id ?? one)) ?? jumps[0];
export const once = ({ jumps }, one) => ({ says: lands(pick(jumps, one), 0) ? "The hero lands!" : "The hero falls.", more: "An average player" });
export const many = ({ jumps }, one) => { let hits = 0; for (let n = 0; n < 1000; n++) if (lands(pick(jumps, one), luck(n))) hits++; return Math.round(hits / 10); };`,
  ".heygm/notebook/jumping.json": page("jumping", [
    ["The hero has one long jump.", "One button is easy to learn.", "person"],
    ["A fall costs three seconds, never a life.", "Starting over felt slow.", "helper"],
  ]),
  ".heygm/notebook/the-night.json": page("the-night", [
    ["The moon is the clock.", "No numbers on the screen.", "person"],
  ]),
};

/** What a scene of the game looks like, as blocks on a night valley: its picture in the story. */
const blocks = (extra: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="270" viewBox="0 0 160 45" shape-rendering="crispEdges">
<path fill="#2b2358" d="M0 0h160v45H0z"/><path fill="#4a3b93" d="M0 24h14v-5h12v-4h16v6h20v-7h18v5h22v6h16v-9h20v5h22v24H0z"/>
<path fill="#8f86d6" d="M12 6h1v1h-1zM34 11h1v1h-1zM58 4h1v1h-1zM83 9h1v1h-1zM104 5h1v1h-1zM151 13h1v1h-1z"/>${extra}</svg>`;
const ground = (left: number, wide: number) =>
  `<path fill="#4fc79f" d="M${left} 36h${wide}v2h-${wide}z"/><path fill="#b4532f" d="M${left} 38h${wide}v7h-${wide}z"/>`;
const pip = (left: number, up = 28) =>
  `<path fill="#fff6e6" d="M${left} ${up}h6v6h-6zM${left + 1} ${up + 6}h1v2h-1zM${left + 4} ${up + 6}h1v2h-1z"/><path fill="#1b1030" d="M${left + 1} ${up + 2}h1v2h-1zM${left + 4} ${up + 2}h1v2h-1z"/>`;
const moon = `<path fill="#fff6e6" d="M132 5h9v9h-9z"/>`;
export const SCENES: Record<string, string> = {
  "art/lamp.png": blocks(
    `${moon}${ground(0, 160)}${pip(66)}<path fill="#5b2f2a" d="M88 22h2v14h-2z"/><path fill="#8f86d6" d="M86 17h6v5h-6z"/>`,
  ),
  "art/owl.png": blocks(
    `${moon}${ground(0, 160)}${pip(60)}<path fill="#5b2f2a" d="M84 20h3v16h-3zM82 20h20v2H82z"/><path fill="#ffc23a" d="M92 11h8v9h-8z"/><path fill="#1b1030" d="M93 13h2v2h-2zM97 13h2v2h-2z"/><path fill="#e8432f" d="M95 15h2v2h-2z"/>`,
  ),
  "art/bridge.png": blocks(
    `${moon}${ground(0, 58)}${ground(102, 58)}<path fill="#5b2f2a" d="M58 36h11v2H58zM94 36h8v2h-8z"/>${pip(77, 18)}<path fill="#ffc23a" d="M62 29h1v1h-1zM68 24h1v1h-1zM88 23h1v1h-1zM95 28h1v1h-1z"/>`,
  ),
};

function page(area: string, facts: [string, string, string][]): string {
  return json({
    version: 1,
    revision: 1,
    files: [],
    facts: facts.map(([says, why, from], n) => ({
      id: `${area}-${n}`,
      says,
      why,
      from,
      task: "",
      at: "2026-12-29T08:00:00.000Z",
    })),
  });
}

/** Pip's way home, in two chapters and an end. */
export function tellStory(userDataDir: string, project: string): void {
  const db = openDatabase(userDataDir);
  try {
    const store = new StoryStore(db);
    const now = Date.now();
    const add = (draft: StoryContent) => store.addPage(project, draft, now);
    const scene = (title: string, synopsis: string, leadsTo: string) => {
      const empty = emptyContent("scene", title);
      return add({ ...empty, scene: { ...empty.scene, synopsis, leadsTo } as StoryContent["scene"] });
    };
    const people = [
      add({ ...emptyContent("character", "Pip"), body: "A small hero who is late, again." }),
      add({ ...emptyContent("character", "The owl"), body: "Knows the way, and wants something for it." }),
      add({ ...emptyContent("place", "The valley"), body: "It sleeps until the moon goes down." }),
    ];
    const lamp = scene("The lamp goes out", "Pip wakes up far from home.", "");
    const owl = scene("The owl's advice", "The owl points across The valley.", "Pip has to cross the river");
    const bridge = scene("The old bridge", "Half of it is gone. Pip has to jump.", "The lights of home");
    const home = scene("Home before the moon", "The window is still warm.", "");
    for (const id of [...people, lamp, owl, bridge]) store.approve(id, 1, now);
    const tasks = new TaskService({ db, strict: true });
    const built = (id: string, title: string, pageId: string, picture: string, place: string) => {
      seedTask(tasks, { id, title, repoId: project, status: "idle" });
      store.notePlaced(project, { pageId, taskId: id, place, picture, lines: [], version: 1, at: now });
    };
    built("lamp", "Build the first night", lamp, "art/lamp.png", "Level 1, at the start");
    built("owl", "Build the owl's tree", owl, "art/owl.png", "Level 1, at the big tree");
    for (const id of ["lamp", "owl"]) tasks.close(id, { status: "done", reason: "merged", actor: "person" });
    built("bridge", "Build the old bridge", bridge, "art/bridge.png", "Level 2, at the gap");
    store.saveOutline(
      project,
      {
        title: "",
        parts: ["chapters", "people", "places"],
        chapters: [
          { id: "one", title: "Lost", scenes: [lamp, owl] },
          { id: "two", title: "The way back", scenes: [bridge] },
          { id: "end", title: "Home", scenes: [home], end: true },
        ],
        variables: [],
      },
      0,
      now,
    );
  } finally {
    db.close();
  }
}
