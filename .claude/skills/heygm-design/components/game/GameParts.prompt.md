The parts a game's editor is built from (`docs/game-editors.md`; the screen around them is `EditorsAndStory.prompt.md`), also in `@heygm/ui` for a panel made of code: `Collection`, `GameTable`, `SkillTree`, `LevelCurve`, `DropChances`, `MapGrid`, and the fields `GameField`, `GameRecord` and `GameSlider`.
Each draws the value it is given and tells its owner every edit through `onEdit(at, now)`; it keeps no copy of the game's data.
`--accent` edges what is chosen or taken, and `--hot` the dots, the line being dragged and the keyboard's place; the rest of a drawing uses `--control-line`, `--control-edge` and `--bg-2`, so a big tree stays calm.
All of a kind stands at the left, and the fields of the one that is picked beside it, 290 wide, or under it in a narrow window.
Buttons carry words; only − and + on a map's row or column, × on a tree's line and × in a table's cell stand alone, each with a name for a screen reader.
Color never says a thing alone: a taken point has a thick edge and the points used are counted, a one-way line has an arrow, a map's tile has its name.
Every part works from the keyboard: a drawing is one Tab stop, the arrow keys walk its points or tiles, and Enter or Space acts; Alt with an arrow moves a tree's point, J starts a line to another, Shift+F10 opens a map's rows and columns, and up and down change a curve's bar.
What a pointer finds by resting on it follows drawing apps such as Miro: dots on a point's edge to drag a line from, a × on a line, + and − at the row and column under it, with the change shown before the press.
A tree is moved and zoomed like every view (`components/core/ViewControls.prompt.md`), except that the arrows walk its points; a map always shows whole.
A field of the kind `pick` is a dropdown of the game's own records with **Open** beside its name; give `OpenLink` to say where that goes, and one whose record is gone has a `--danger` edge and says so in words.
A field of the kind `list` is a stack of framed rows, each headed by its number or its real chance, with ↑, ↓ and × at the end; in a table's cell it is its rows in a few words, and a press opens them in a `QuestionSheet`.
`properties` lets the person add, rename, switch off and remove the fields themselves, in a `QuestionSheet`; leave it out where the owner cannot keep them.
Words are the ones players use: cooldown, range, drop chance, never a phrase that explains them.
Styles are inline and use tokens alone, because a panel's page has no stylesheet of the app's.
```jsx
<SkillTree value={tree} name="name" fields={[{ key: "cost", label: "Cost", kind: "number" }]} onEdit={(at, now) => save(at, now)} />
```
