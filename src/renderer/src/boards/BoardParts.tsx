import type { Board, BoardData } from "@shared/boards/board";
import { type Json, numberOf, placeOf, textOf, valueAt } from "@shared/boards/data";
import type { BoardComponent, Bound, Field } from "@shared/boards/parts";
import { useId, useState } from "react";
import {
  Collection,
  DropChances,
  type GameEdit,
  GameField,
  GameSlider,
  GameTable,
  LevelCurve,
  MapGrid,
  type PictureReader,
  SkillTree,
} from "../design";
import { TabStrip } from "../design/core/TabStrip";

type Shown = {
  board: Board;
  data: BoardData;
  /** An edit at a place counted from the data's own names. */
  onEdit: GameEdit;
  readPicture: PictureReader;
};

/** A board drawn from its components (docs/game-boards.md, "The parts"), from `root` down. */
export function BoardParts({ id = "root", ...shown }: Shown & { id?: string }) {
  const part = shown.board.components.find((one) => one.id === id);
  return part ? <Part part={part} shown={shown} /> : null;
}

function Part({ part, shown }: { part: BoardComponent; shown: Shown }) {
  const { data, onEdit, readPicture } = shown;
  const of = (bound: Bound) => valueAt(data, placeOf(bound["@path"]));
  const editing =
    (bound: Bound): GameEdit =>
    (at, now) =>
      onEdit([...placeOf(bound["@path"]), ...at], now);
  const children = (ids: readonly string[]) =>
    ids.map((id) => <BoardParts key={id} id={id} {...shown} />);
  const field = (
    { label, value }: { label: string; value: Bound },
    kind: Field["kind"],
    options?: Field["options"],
  ) => (
    <GameField
      field={{ label, kind, ...(options ? { options } : {}) }}
      value={of(value)}
      onChange={(now: Json) => editing(value)([], now)}
    />
  );
  switch (part.component) {
    case "Column":
      return <div data-board-column="">{children(part.children)}</div>;
    case "Row":
      return <div data-board-row="">{children(part.children)}</div>;
    case "Card":
      return (
        <section data-board-card="" aria-label={part.title}>
          {part.title && <h3>{part.title}</h3>}
          {children(part.children)}
        </section>
      );
    case "Tabs":
      return <PartTabs part={part} shown={shown} />;
    case "Text": {
      const words = typeof part.text === "string" ? part.text : textOf(of(part.text));
      return part.variant === "heading" ? (
        <h3>{words}</h3>
      ) : (
        <p data-board-text={part.variant}>{words}</p>
      );
    }
    case "TextField":
      return field(part, part.long ? "long" : "text");
    case "CheckBox":
      return field(part, "yesno");
    case "ChoicePicker":
      return field(part, "choice", part.options);
    case "Slider":
      return (
        <GameSlider
          label={part.label}
          value={numberOf(of(part.value))}
          min={part.min}
          max={part.max}
          step={part.step}
          unit={part.unit}
          onChange={(now) => editing(part.value)([], now)}
        />
      );
    case "Collection":
      return (
        <Collection
          value={of(part.items)}
          name={part.name}
          fields={part.fields}
          picture={part.picture}
          group={part.group}
          onEdit={editing(part.items)}
          readPicture={readPicture}
        />
      );
    case "Table":
      return (
        <GameTable
          value={of(part.items)}
          name={part.name}
          fields={part.fields}
          onEdit={editing(part.items)}
        />
      );
    case "SkillTree": {
      const { nodes, id: _id, component: _component, ...rest } = part;
      return (
        <SkillTree {...rest} value={of(nodes)} onEdit={editing(nodes)} readPicture={readPicture} />
      );
    }
    case "Curve":
      return (
        <LevelCurve
          value={of(part.points)}
          label={part.label}
          y={part.y}
          step={part.step}
          min={part.min}
          max={part.max}
          round={part.round}
          onEdit={editing(part.points)}
        />
      );
    case "Chances":
      return (
        <DropChances
          value={of(part.items)}
          name={part.name}
          weight={part.weight}
          onEdit={editing(part.items)}
        />
      );
    case "MapGrid":
      return <MapGrid value={of(part.rows)} tiles={part.tiles} onEdit={editing(part.rows)} />;
  }
}

function PartTabs({
  part,
  shown,
}: {
  part: Extract<BoardComponent, { component: "Tabs" }>;
  shown: Shown;
}) {
  const own = useId();
  const [chosen, setChosen] = useState(part.tabs[0]?.child ?? "");
  const tabId = (child: string) => `${own}-tab-${child}`;
  const panelId = (child: string) => `${own}-panel-${child}`;
  return (
    <div data-board-column="">
      <TabStrip
        label={shown.board.title}
        tabs={part.tabs.map(({ title, child }) => ({ id: child, label: title }))}
        chosen={chosen}
        onChoose={setChosen}
        tabId={tabId}
        panelId={panelId}
        data="data-board-tab"
      />
      <div role="tabpanel" id={panelId(chosen)} aria-labelledby={tabId(chosen)}>
        <BoardParts key={chosen} id={chosen} {...shown} />
      </div>
    </div>
  );
}
