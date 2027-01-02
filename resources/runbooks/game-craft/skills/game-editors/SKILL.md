---
name: game-editors
description: "Make a HeyGM editor: a screen where the person sees and edits one system of their game, such as powers, items, a skill tree, level curves, drops or a map. Use when they want to see, tune or arrange such a system by hand."
---

# Editors

An editor is one file, `.heygm/editors/<name>.json`, and holds no code. It is written in Google's A2UI 1.0 and puts ready parts over the game's own JSON data. The person clicks and edits in HeyGM under Editors, and when they press Save, everything they changed is written into those same data files.

1. **The game must read the data from JSON files.** If the values sit in code, move them into one first, such as `data/powers.json`, and make the game load it. Never keep a second copy for the editor. Keep the game's own names and rules: point the parts at its keys, and add only what a part needs, such as `x` and `y`. A web page opened from the disk cannot read JSON: there keep the data in `data/powers.data.js` as `globalThis.powers = [ ... ];`, one global set to plain JSON and nothing else, loaded by its own script tag before the game's code. Records are a list with an `id`, or an object by id. A Godot `.tres`, a CSV or a database does not work yet.
2. **Write the editor.** `data` names the files. A value of the game is `{"@path": "/<name>/<key>/<key>"}`. Components are a flat list; the one with the id `root` is the whole editor, and others are named by id.
3. **Use the narrowest part that shows the system as a player thinks of it,** and only the fields the game reads. One editor for each system. Label a field with the word players use, whatever the key: `wait` is Cooldown, `reach` is Range or Distance, `area` is Area of effect. Put a unit in `unit`, not in the label, and give a big number a `step` a player can feel, such as 10 for a speed of 150.
4. **Follow the game's own systems.** Read its data first: which lists there are, and what points at what. A key that holds the id of another list is a `pick`, never a text to type. A list inside a record is a `list`, and what its rows can be are the `kinds` this game's code knows, in its own words. Invent no system, kind or property the game does not have. Name every file a pick needs under `data`. From these picks HeyGM draws **How it connects** by itself: what leads to what, and what a change touches. Where a player can get a record only through another, such as an item only enemies drop, say on that Collection or Table what a player notices when nothing leads to one: `"unreached": "Players can never find it."` Leave it out where a record may stand alone, or where the game also reaches it by something that is no pick, such as any rare item.
5. **Check it:** each `@path` and key is in the data, each component is used once, the game still runs. HeyGM names what is wrong when the person opens it.
6. **When the person adds a property on an editor,** you are told, and the game does not use it yet. Build it into the game when they ask, and treat a record without the key as one that does not use it.
7. **Tell the person** its title and that it is under Editors once this job is added to the game.

```json
{
  "version": 1,
  "title": "Powers",
  "about": "What each power does and how often it drops.",
  "data": { "powers": "data/powers.json", "rules": "data/rules.json" },
  "components": [
    { "id": "root", "component": "Tabs", "tabs": [{ "title": "Powers", "child": "all" }, { "title": "Drops", "child": "drops" }] },
    { "id": "all", "component": "Collection", "items": { "@path": "/powers" }, "name": "name", "picture": "icon", "fields": [
      { "key": "name", "label": "Name" },
      { "key": "damage", "label": "Damage", "kind": "number", "min": 0 },
      { "key": "icon", "label": "Picture", "kind": "picture" }
    ] },
    { "id": "drops", "component": "Column", "children": ["luck", "odds"] },
    { "id": "luck", "component": "Stat", "label": "Luck", "value": { "@path": "/rules/luck" }, "min": 0, "max": 10 },
    { "id": "odds", "component": "Chances", "items": { "@path": "/powers" }, "name": "name" }
  ]
}
```

Links and rows, from a game where relics act when something happens and a chest draws one relic:

```json
{ "key": "acts", "label": "What it does", "kind": "list",
  "fields": [{ "key": "on", "label": "When", "kind": "choice", "options": [{ "label": "You are hit", "value": "hit" }] }],
  "kinds": [
    { "value": "heal", "label": "Heal", "fields": [{ "key": "amount", "label": "Health", "kind": "number" }] },
    { "value": "summon", "label": "Summon", "fields": [{ "key": "who", "label": "Ally", "kind": "pick", "from": { "@path": "/allies" } }] }
  ] }
{ "key": "chest", "label": "Chest", "kind": "list", "weight": "odds",
  "fields": [{ "key": "relic", "label": "Relic", "kind": "pick", "from": { "@path": "/relics" } }, { "key": "odds", "label": "Weight", "kind": "number" }] }
```

## Try it

When the numbers decide something a player feels, such as a drop, a fight or a lap, add one `Try` next to them, as in `{ "id": "root", "component": "Row", "children": ["sheet", "try"] }`. It shows what a change does before it is saved. Its `run` file sits beside the editor and exports two functions:

```js
// .heygm/editors/drops.js, for { "component": "Try", "run": "drops.js", "button": "Defeat Ash Knight", "label": "Cinder Fang, from 100 knights", "unit": "times", "max": 100 }
import { rollLoot } from "../../src/loot.js";
// One press, with new luck each time: a short result, and a small line if it helps, never an average.
export const once = ({ loot }) => ({ says: `${rollLoot(loot).name} dropped!`, more: "Your best weapon." });
// The bars: one number, the average over many tries, whole when it counts things; Infinity is shown as Never.
export const many = ({ loot }) => {
  let hits = 0;
  for (let n = 0; n < 10000; n++) if (rollLoot(loot).id === "fang") hits++;
  return hits / 100;
};
```

Both get the editor's `data` by name with the person's changes in it, then the picked id when there is a `pick`. Import the game's own rule, never write it a second time; if it is mixed with drawing or input, move it into a file of its own first. A game of plain script tags exports nothing: let that file end with `globalThis.rollLoot = rollLoot;`, give it its own script tag, and here `import "../../loot.js";` and call `globalThis.rollLoot`. It runs alone, without the page, the network or packages, in under 3 seconds, and `Math.random` works. In an engine that is not JavaScript or TypeScript, copy the rule exactly, say in a comment which file it copies, and change both together. Show one thing: no small game. Measure what can still move both ways: "100 of 100 caught" cannot show that a change helps.

## The parts

Column to ChoicePicker are A2UI's own; the rest are HeyGM's, for games. No others work. `?` is optional, `= x` the usual value. A key such as `effect/damage` reaches inside a record. A picture is a path in the game.

```
Column {children: [string]}
  Its children, one under another.
Row {children: [string]}
  Its children, side by side; they wrap.
Tabs {tabs: [{title: string, child: string}]}
  One child at a time, picked by its title.
Card {child: string}
  A frame around one child.
Divider {}
  A line between two children.
Text {text: string|@path, variant?: body|caption = body}
  Words, or a value of the game shown as words. Markdown: ### starts a heading.
TextField {label: string, value: @path, variant?: shortText|longText = shortText}
  Edits one text.
CheckBox {label: string, value: @path}
  Edits one yes or no.
ChoicePicker {label: string, value: @path, options: [{label: string, value: string}], variant?: mutuallyExclusive|multipleSelection = mutuallyExclusive, displayStyle?: checkbox|chips = chips}
  Edits one text picked from a few, or with multipleSelection a list of texts.
Stat {label: string, value: @path, min: number, max: number, step?: number, unit?: string}
  Edits one number, by sliding or typing.
Collection {items: @path, name: string, fields: [Field], picture?: string, group?: string, unreached?: string}
  Many of one kind as cards: powers, items, enemies. Open one to edit, copy or remove it, or add a property to all. group is a key to filter by, such as rarity. unreached is what a player notices when nothing leads to a record, see step 4.
Record {value: @path, fields: [Field]}
  The fields of one thing that is in no list of its kind: the player, the rules of a game.
Table {items: @path, name: string, fields: [Field], unreached?: string}
  Many of one kind as a sheet, to compare and edit numbers side by side. unreached as in Collection.
SkillTree {nodes: @path, name: string, fields: [Field], x?: string = x, y?: string = y, links?: string = links, oneWay?: boolean = false, cost?: string, start?: string, size?: string, picture?: string, totals?: [{key: string, label: string}]}
  Points joined by lines: a passive tree, a level-up tree, a tech tree. Move, join, add and edit points, or try a build. links holds the ids a point is joined to, on either side; with oneWay a line leads only from the point that names it. start marks where a build begins (true). size is 1 to 3. totals adds up number fields of the points taken.
Curve {points: @path, label: string, y?: string, step?: string, min?: number = 0, max?: number, round?: boolean = true}
  One number for each step, drawn as bars to drag: experience per level, enemy health per wave. points is a list of numbers, or of records with y as the number's key. step names one step, such as Level. It has its own frame and heading, so it needs no Card.
Chances {items: @path, name: string, weight?: string = weight}
  A drop table: each item's weight, its real chance, and a test of many drops. It has its own frame and heading, so it needs no Card.
MapGrid {rows: @path, tiles: [{value: string|number, label: string, color?: string, picture?: string}]}
  A grid to paint: a level, a room, a bag. rows is a list of texts with one character for each tile, or a list of lists. A tile's picture is the path of the game's own tile picture.
Try {run: string, button: string, label: string, unit?: string, max?: number, pick?: @path, name?: string = name}
  Tries the numbers as they stand, saved or not: a button that does one thing once, and bars that compare one number before and with the change. run is a file with the game's own rule, see Try it. label says what the bars measure, unit follows the number, max is a full bar. pick is a list the person picks one of to try.
Field {key: string, label: string, kind?: text|long|number|yesno|choice|tags|picture|pick|list = text, min?: number, max?: number, step?: number, unit?: string, options?: [{label: string, value: string|number|boolean}], optional?: boolean, from?: @path, name?: string, fields?: [Field], kinds?: [{value: string, label: string, fields?: [Field]}], by?: string, weight?: string}
  With optional a record may lack the key, and the person switches it on or off for each: only where the game copes without it.
  pick links to a record of another list: from is that list, name the key its records are called by (= name). It holds the record's id, or the word itself in a list of words. The person can press it to open that record in the editor that shows it.
  list holds rows: effects, loot, waves, a deck, a recipe, what happens when. Each row has fields, and with kinds also those of its own kind, whose value is under the key by (= type). The key "/" is the row itself, for a list of words, numbers or ids. weight names a number each row has, and shows its real chance. A list inside a row works once.
```

A screen none of these can draw is a personal panel made of code; it can use the same parts from `@heygm/ui`, but cannot write a game's files yet. Say so before you start one.
