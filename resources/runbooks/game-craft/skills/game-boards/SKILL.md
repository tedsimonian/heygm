---
name: game-boards
description: "Make a HeyGM board: a screen where the person sees and edits one system of their game, such as powers, items, a skill tree, level curves, drops or a map. Use when they want to see, tune or arrange such a system by hand."
---

# Game boards

A board is one file, `.heygm/boards/<name>.json`, and holds no code. It is written in Google's A2UI 1.0 and puts ready parts over the game's own JSON data. The person clicks and edits in HeyGM under Game boards, and each change is written into those same data files.

1. **The game must read the data from JSON files.** If the values sit in code, move them into one first, such as `data/powers.json`, and make the game load it. Never keep a second copy for the board. Keep the game's own names and rules: point the parts at its keys, and add only what a part needs, such as `x` and `y`. Records are a list with an `id`, or an object by id. A Godot `.tres`, a CSV or a database does not work yet.
2. **Write the board.** `data` names the files. A value of the game is `{"@path": "/<name>/<key>/<key>"}`. Components are a flat list; the one with the id `root` is the whole board, and others are named by id.
3. **Use the narrowest part that shows the system as a player thinks of it,** and only the fields the game reads. One board for each system.
4. **Check it:** each `@path` and key is in the data, each component is used once, the game still runs. HeyGM names what is wrong when the person opens it.
5. **Tell the person** its title and that it is under Game boards.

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
Collection {items: @path, name: string, fields: [Field], picture?: string, group?: string}
  Many of one kind as cards: powers, items, enemies. Open one to edit, copy or remove it. group is a key to filter by, such as rarity.
Table {items: @path, name: string, fields: [Field]}
  Many of one kind as a sheet, to compare and edit numbers side by side.
SkillTree {nodes: @path, name: string, fields: [Field], x?: string = x, y?: string = y, links?: string = links, oneWay?: boolean = false, cost?: string, start?: string, size?: string, picture?: string, totals?: [{key: string, label: string}]}
  Points joined by lines: a passive tree, a level-up tree, a tech tree. Move, join, add and edit points, or try a build. links holds the ids a point is joined to, on either side; with oneWay a line leads only from the point that names it. start marks where a build begins (true). size is 1 to 3. totals adds up number fields of the points taken.
Curve {points: @path, label: string, y?: string, step?: string, min?: number = 0, max?: number, round?: boolean = true}
  One number for each step, drawn as a line to drag: experience per level, enemy health per wave. points is a list of numbers, or of records with y as the number's key. step names one step, such as Level.
Chances {items: @path, name: string, weight?: string = weight}
  A drop table: each item's weight, its real chance, and a test of many drops.
MapGrid {rows: @path, tiles: [{value: string|number, label: string, color?: string}]}
  A grid to paint: a level, a room, a bag. rows is a list of texts with one character for each tile, or a list of lists.
Field {key: string, label: string, kind?: text|long|number|yesno|choice|tags|picture = text, min?: number, max?: number, step?: number, unit?: string, options?: [{label: string, value: string|number|boolean}]}
```

A screen none of these can draw is a personal panel made of code; it can use the same parts from `@heygm/ui`, but cannot write a game's files yet. Say so before you start one.
