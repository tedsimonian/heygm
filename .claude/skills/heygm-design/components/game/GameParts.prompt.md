The parts a game's board is built from (`docs/game-boards.md`), also in `@heygm/ui` for a panel made of code: `Collection`, `GameTable`, `SkillTree`, `LevelCurve`, `DropChances`, `MapGrid`, and the fields `GameField`, `GameRecord` and `GameSlider`.
Each draws the value it is given and tells its owner every edit through `onEdit(at, now)`; it keeps no copy of the game's data.
`--accent` marks what is chosen, taken or dragged, and nothing else; the rest of a drawing uses `--line-2`, `--fg-3` and `--bg-2`, so a big tree stays calm.
Color never says a thing alone: a taken point is filled, a one-way line has an arrow, a map's tile has its name.
Every part works from the keyboard: a drawing is one Tab stop, the arrow keys walk its points or tiles, and Enter or Space acts; Alt with an arrow moves a tree's point, and up and down change a curve's.
Styles are inline and use tokens alone, because a panel's page has no stylesheet of the app's.
```jsx
<SkillTree value={tree} name="name" fields={[{ key: "cost", label: "Cost", kind: "number" }]} onEdit={(at, now) => save(at, now)} />
```
