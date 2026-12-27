import { renderMarkdown } from "@a2ui/markdown-it";
import { A2uiSurface, createBinderlessComponentImplementation, MarkdownContext } from "@a2ui/react";
import { Catalog, type ComponentApi, MessageProcessor, type SurfaceModel } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import type { Board, BoardData } from "@shared/boards/board";
import { type Json, numberOf, placeOf, sameValue, valueAt } from "@shared/boards/data";
import {
  type BoardComponent,
  type Bound,
  GAME_PARTS,
  GOOGLE_PARTS,
  type PartName,
} from "@shared/boards/parts";
import { type ComponentProps, createContext, useContext, useEffect, useMemo } from "react";
import { z } from "zod/v3";
import {
  Collection,
  DropChances,
  type GameEdit,
  GameSlider,
  GameTable,
  LevelCurve,
  MapGrid,
  type PictureReader,
  SkillTree,
} from "../design";

export type BoardSurfaceProps = {
  board: Board;
  data: BoardData;
  /** An edit at a place counted from the data's own names. */
  onEdit: GameEdit;
  readPicture: PictureReader;
};

const Shown = createContext<BoardSurfaceProps | null>(null);
const SURFACE = "board";

type GamePart = Extract<BoardComponent, { component: (typeof GAME_PARTS)[number] }>;
const isGamePart = (part: BoardComponent | undefined): part is GamePart =>
  !!part && (GAME_PARTS as readonly PartName[]).includes(part.component);

/** Google's surface asks for a component by its id; ours is drawn from the board already read. */
function GamePartOf({ id }: { id: string }) {
  const shown = useContext(Shown);
  const part = shown?.board.components.find((one) => one.id === id);
  return shown && isGamePart(part) ? (
    <div data-board-part={part.component}>
      <Drawn part={part} shown={shown} />
    </div>
  ) : null;
}

function Drawn({ part, shown }: { part: GamePart; shown: BoardSurfaceProps }) {
  const { data, onEdit, readPicture } = shown;
  const of = (bound: Bound) => valueAt(data, placeOf(bound["@path"]));
  const editing =
    (bound: Bound): GameEdit =>
    (at, now) =>
      onEdit([...placeOf(bound["@path"]), ...at], now);
  switch (part.component) {
    case "Stat":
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

// The library is typed for zod 3 and the app holds zod 4, so a part of ours
// goes in and a surface comes out under one name here; at run time the library
// uses its own zod 3.
type LibraryApi = Parameters<typeof createBinderlessComponentImplementation>[0];
const gamePart = (name: string): ComponentApi =>
  createBinderlessComponentImplementation(
    { name, schema: z.object({}).passthrough() } as unknown as LibraryApi,
    ({ context }) => <GamePartOf id={context.componentModel.id} />,
  ) as unknown as ComponentApi;
type LibrarySurface = ComponentProps<typeof A2uiSurface>["surface"];

/** Google's parts a board may name, and ours beside them. `readBoard` has checked every property. */
const boardCatalog = new Catalog<ComponentApi>("https://heygm.dev/boards/v1/catalog.json", "1.0", [
  ...GOOGLE_PARTS.flatMap((name) => basicCatalog.components.get(name) ?? []),
  ...GAME_PARTS.map(gamePart),
]);

/** Google's library holding this board: its components, with no data yet. */
export function surfaceOf(board: Board): SurfaceModel<ComponentApi> {
  const processor = new MessageProcessor([boardCatalog]);
  processor.processMessages([
    { version: "1.0", createSurface: { surfaceId: SURFACE, catalogId: boardCatalog.id } },
    {
      version: "1.0",
      updateComponents: { surfaceId: SURFACE, components: board.components },
    },
  ]);
  const surface = processor.model.getSurface(SURFACE);
  if (!surface) throw new Error("A2UI made no surface");
  return surface;
}

/** What a Google part wrote, as the game keeps it: its choice comes as a list, even of one. */
export function kept(was: Json | undefined, now: Json | undefined): Json | undefined {
  return typeof was === "string" && Array.isArray(now) ? now[0] : now;
}

/**
 * A board drawn by Google's A2UI library (docs/game-boards.md, "Google's
 * library"). The game's data stays with the board's owner: the library's own
 * copy follows it, and what one of Google's parts writes there becomes an edit.
 */
export function BoardSurface(props: BoardSurfaceProps) {
  const { board, data, onEdit } = props;
  const surface = useMemo(() => surfaceOf(board), [board]);
  useEffect(() => {
    for (const [name, value] of Object.entries(data))
      if (!sameValue(surface.dataModel.get(`/${name}`), value))
        surface.dataModel.set(`/${name}`, value);
    const heard = board.components.flatMap((part) => {
      if (isGamePart(part) || !("value" in part)) return [];
      const path = part.value["@path"];
      const at = placeOf(path);
      return surface.dataModel.subscribe<Json>(path, (now) =>
        onEdit(at, kept(valueAt(data, at), now)),
      );
    });
    return () => {
      for (const one of heard) one.unsubscribe();
    };
  }, [surface, board, data, onEdit]);
  return (
    <Shown.Provider value={props}>
      <MarkdownContext.Provider value={renderMarkdown}>
        <A2uiSurface surface={surface as unknown as LibrarySurface} />
      </MarkdownContext.Provider>
    </Shown.Provider>
  );
}
