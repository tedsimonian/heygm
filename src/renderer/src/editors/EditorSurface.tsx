import { renderMarkdown } from "@a2ui/markdown-it";
import { A2uiSurface, createBinderlessComponentImplementation, MarkdownContext } from "@a2ui/react";
import { Catalog, type ComponentApi, MessageProcessor, type SurfaceModel } from "@a2ui/web_core";
import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import {
  entriesOf,
  firstValue,
  isObject,
  type Json,
  numberOf,
  placeOf,
  sameValue,
  valueAt,
} from "@shared/editors/data";
import {
  EDITOR_FILE,
  type Editor,
  type EditorData,
  listOf,
  placeShown,
  sourceOf,
  type TryScript,
} from "@shared/editors/editor";
import {
  type Bound,
  childrenOf,
  type EditorComponent,
  GAME_PARTS,
  GOOGLE_PARTS,
  type PartName,
} from "@shared/editors/parts";
import { withPicks } from "@shared/editors/rows";
import {
  type ComponentProps,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { z } from "zod/v3";
import {
  Collection,
  DropChances,
  type GameEdit,
  GameRecord,
  GameSlider,
  GameTable,
  LevelCurve,
  MapGrid,
  OpenLink,
  type PictureReader,
  type PropertyEdits,
  SkillTree,
} from "../design";
import type { GameInPlace } from "../design/game/Showcase";
import { RunningGame } from "./RunningGame";
import { TryIt } from "./TryIt";

export type EditorSurfaceProps = {
  editor: Editor;
  data: EditorData;
  /** The game's files without the person's changes, which a test compares with. */
  saved: EditorData;
  /** The script behind each test, by its file's name, and who hears when one is broken. */
  tries: Record<string, TryScript>;
  onBroken?: ((why: string) => void) | undefined;
  /** The editor's own file, where its properties are changed. */
  file: Json | undefined;
  /** The game and the editor by their ids, where the game can run in the picture's place. */
  game?: { repoId: string; id: string } | undefined;
  /** An edit at a place counted from the data's own names. */
  onEdit: GameEdit;
  readPicture: PictureReader;
  /** The record to open, asked for from another editor or by a link in this one. */
  goTo?: LinkTo | undefined;
  /** Opens a record of a list, in whichever editor shows it; null where none does. */
  openLink?: ((path: string, id: string) => (() => void) | null) | undefined;
  /** Names the editor, so its tabs stand as the person left them when they come back. */
  place?: string | undefined;
  /** Hears which record of which list is open. */
  onOpen?: ((at: LinkTo | null) => void) | undefined;
};
/** A record of the game: its list, by the game's own file (`sourceOf`), and its id. */
export type LinkTo = { source: string; id: string };

type ShownProps = EditorSurfaceProps & { opened: LinkTo | null };
const Shown = createContext<ShownProps | null>(null);
const SURFACE = "editor";
const noLink = () => null;

type GamePart = Extract<EditorComponent, { component: (typeof GAME_PARTS)[number] }>;
const isGamePart = (part: EditorComponent | undefined): part is GamePart =>
  !!part && (GAME_PARTS as readonly PartName[]).includes(part.component);

/** Google's surface asks for a component by its id; ours is drawn from the editor already read. */
function GamePartOf({ id }: { id: string }) {
  const shown = useContext(Shown);
  const part = shown?.editor.components.find((one) => one.id === id);
  return shown && isGamePart(part) ? (
    <div data-editor-part={part.component}>
      <Drawn part={part} shown={shown} />
    </div>
  ) : null;
}

/** Changes to the properties of a list: in every record, and in every part of the editor that shows it. */
function propertiesOf(
  part: Extract<GamePart, { name: string; fields: unknown }>,
  { data, file, onEdit }: EditorSurfaceProps,
): PropertyEdits {
  const pathOf = (one: Json | undefined) => {
    const bound = isObject(one) ? (one.nodes ?? one.items) : undefined;
    return isObject(bound) ? bound["@path"] : undefined;
  };
  const path = (part.component === "SkillTree" ? part.nodes : part.items)["@path"];
  const place = placeOf(path);
  const components = valueAt(file, ["components"]);
  const setFields = (to: (fields: Json[]) => Json[]) => {
    for (const [n, one] of (Array.isArray(components) ? components : []).entries()) {
      const fields = valueAt(one, ["fields"]);
      if (pathOf(one) === path && Array.isArray(fields))
        onEdit([EDITOR_FILE, "components", String(n), "fields"], to(fields));
    }
  };
  const records = entriesOf(valueAt(data, place));
  const isKey = (field: Json, key: string) => valueAt(field, ["key"]) === key;
  return {
    needed: [
      part.name,
      ...(part.component === "Collection" ? [part.group ?? "", part.picture ?? ""] : []),
      ...(part.component === "SkillTree"
        ? [part.x, part.y, part.links, part.cost, part.start, part.size, part.picture].map(
            (key) => key ?? "",
          )
        : []),
    ],
    records: records.map(({ value }) => value),
    add: (field, on) => {
      for (const { key, value } of records) {
        const uses = on === "all" || on === value;
        // A yes or no says no where it is off; anything else is left out.
        if (field.kind === "yesno") onEdit([...place, key, field.key], uses);
        else if (uses) onEdit([...place, key, field.key], firstValue(field));
      }
      setFields((fields) => [...fields, field as Json]);
    },
    change: (key, to) =>
      setFields((fields) =>
        fields.map((field) => (isObject(field) && isKey(field, key) ? { ...field, ...to } : field)),
      ),
    remove: (key) => {
      const at = placeOf(key);
      for (const record of records)
        if (valueAt(record.value, at) !== undefined)
          onEdit([...place, record.key, ...at], undefined);
      setFields((fields) => fields.filter((field) => !isKey(field, key)));
    },
  };
}

function Drawn({ part, shown }: { part: GamePart; shown: ShownProps }) {
  const { editor, data, onEdit, readPicture, goTo, onOpen } = shown;
  const list = listOf(part);
  const source = list && sourceOf(editor, list["@path"]);
  const opening = {
    goTo: goTo && goTo.source === source ? goTo : undefined,
    onOpen: (id: string | null) =>
      source !== undefined && onOpen?.(id === null ? null : { source, id }),
  };
  const fields = "fields" in part ? withPicks(part.fields, data) : [];
  const of = (bound: Bound) => valueAt(data, placeOf(bound["@path"]));
  const was = (bound: Bound) => valueAt(shown.saved, placeOf(bound["@path"]));
  const game = shown.game && runsGame(editor, part) ? inPlace(shown.game, data) : undefined;
  const tries = triedIn(editor, part).map((one) => (
    <div key={one.id} data-editor-part="Try">
      <Tried part={one} shown={shown} inside />
    </div>
  ));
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
          was={numberOf(was(part.value))}
          onChange={(now) => editing(part.value)([], now)}
        />
      );
    case "Collection":
      return (
        <Collection
          value={of(part.items)}
          name={part.name}
          fields={fields}
          {...opening}
          picture={part.picture}
          group={part.group}
          onEdit={editing(part.items)}
          readPicture={readPicture}
          properties={propertiesOf(part, shown)}
          saved={was(part.items)}
          game={game}
          after={tries}
        />
      );
    case "Record":
      return (
        <div style={{ display: "grid", gap: "var(--space-4)", maxWidth: 480 }}>
          <GameRecord
            fields={fields}
            value={of(part.value) ?? {}}
            saved={was(part.value)}
            name={part.id}
            onEdit={editing(part.value)}
            readPicture={readPicture}
          />
        </div>
      );
    case "Table":
      return (
        <GameTable
          value={of(part.items)}
          name={part.name}
          fields={fields}
          goTo={opening.goTo}
          onEdit={editing(part.items)}
          properties={propertiesOf(part, shown)}
        />
      );
    case "SkillTree": {
      const { nodes, id: _id, component: _component, ...rest } = part;
      return (
        <SkillTree
          {...rest}
          {...opening}
          fields={fields}
          value={of(nodes)}
          saved={was(nodes)}
          onEdit={editing(nodes)}
          readPicture={readPicture}
          properties={propertiesOf(part, shown)}
        />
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
          readPicture={readPicture}
          saved={was(part.items)}
          game={game}
        />
      );
    case "MapGrid":
      return (
        <MapGrid
          value={of(part.rows)}
          tiles={part.tiles}
          onEdit={editing(part.rows)}
          readPicture={readPicture}
        />
      );
    case "Try":
      return <Tried part={part} shown={shown} />;
  }
}

/** The editors whose person went back from the running game to the picture, while the window runs. */
const pictured = new Set<string>();
const inPlace = (game: { repoId: string; id: string }, data: EditorData): GameInPlace => {
  const key = `${game.repoId}/${game.id}`;
  return {
    view: (picture) => (
      <RunningGame repoId={game.repoId} id={game.id} data={data} picture={picture} />
    ),
    off: pictured.has(key),
    onShow: (shown) => void (shown ? pictured.delete(key) : pictured.add(key)),
  };
};
/** One game at a time: it runs in the first part of each tab that has a big picture. */
function runsGame(editor: Editor, part: GamePart): boolean {
  const tab = (id: string) => JSON.stringify(tabsTo(editor, id));
  const first = editor.components.find(
    (one) =>
      (one.component === "Collection" || one.component === "Chances") &&
      tab(one.id) === tab(part.id),
  );
  return first?.id === part.id;
}

type TryPart = Extract<GamePart, { component: "Try" }>;
function Tried({ part, shown, inside }: { part: TryPart; shown: ShownProps; inside?: boolean }) {
  const { editor, data, saved, opened, tries, onBroken } = shown;
  const { run, id: _id, component: _component, ...rest } = part;
  const of = part.pick && sourceOf(editor, part.pick["@path"]);
  return (
    <TryIt
      {...rest}
      inside={inside}
      script={tries[run]}
      saved={saved}
      data={data}
      opened={opened && opened.source === of ? opened.id : undefined}
      onBroken={(why) => onBroken?.(`${run}: ${why}`)}
    />
  );
}

/** The tests of the very list a part shows, standing beside it: they move under the fields of the one that is open. */
function triedIn(editor: Editor, part: GamePart): TryPart[] {
  if (part.component !== "Collection") return [];
  const beside = editor.components.find((one) => childrenOf(one).includes(part.id));
  if (!beside || beside.component === "Tabs") return [];
  return editor.components.filter(
    (one): one is TryPart =>
      one.component === "Try" &&
      one.pick?.["@path"] === part.items["@path"] &&
      childrenOf(beside).includes(one.id),
  );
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

/** Google's parts an editor may name, and ours beside them. `readEditor` has checked every property. */
const editorCatalog = new Catalog<ComponentApi>(
  "https://heygm.dev/editors/v1/catalog.json",
  "1.0",
  [
    ...GOOGLE_PARTS.flatMap((name) => basicCatalog.components.get(name) ?? []),
    ...GAME_PARTS.map(gamePart),
  ],
);

/** Google's library holding this editor: its components, with no data yet. */
export function surfaceOf(editor: Editor): SurfaceModel<ComponentApi> {
  const moved = new Set(
    editor.components
      .flatMap((part) => (isGamePart(part) ? triedIn(editor, part) : []))
      .map(({ id }) => id),
  );
  const components = editor.components.map((part) =>
    "children" in part ? { ...part, children: part.children.filter((id) => !moved.has(id)) } : part,
  );
  const processor = new MessageProcessor([editorCatalog]);
  processor.processMessages([
    { version: "1.0", createSurface: { surfaceId: SURFACE, catalogId: editorCatalog.id } },
    {
      version: "1.0",
      updateComponents: { surfaceId: SURFACE, components },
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

/** The tabs to press, outermost first, before a part is on the screen. */
function tabsTo(editor: Editor, id: string): { titles: string[]; n: number }[] {
  const from = editor.components.find((part) => childrenOf(part).includes(id));
  if (!from) return [];
  const above = tabsTo(editor, from.id);
  if (from.component !== "Tabs") return above;
  const titles = from.tabs.map(({ title }) => title);
  return [...above, { titles, n: from.tabs.findIndex(({ child }) => child === id) }];
}

/** Google's tabs keep which one is open to themselves, so a link presses it as a person would. */
function pressTabs(within: HTMLElement, tabs: ReturnType<typeof tabsTo>, looks = 60): void {
  const [next, ...rest] = tabs;
  if (!next || looks === 0 || !within.isConnected) return;
  const bar = [...within.querySelectorAll("[role=tablist]")].find((one) => {
    const titles = [...one.querySelectorAll("[role=tab]")].map((tab) => tab.textContent?.trim());
    return titles.join("\n") === next.titles.map((title) => title.trim()).join("\n");
  });
  bar?.querySelectorAll<HTMLElement>("[role=tab]")[next.n]?.click();
  requestAnimationFrame(() => pressTabs(within, bar ? rest : tabs, looks - 1));
}

/** The tabs left open in each editor while the window runs. */
const tabsLeft = new Map<string, ReturnType<typeof tabsTo>>();
const openTabs = (within: HTMLElement): ReturnType<typeof tabsTo> =>
  [...within.querySelectorAll("[role=tablist]")].map((bar) => {
    const tabs = [...bar.querySelectorAll("[role=tab]")];
    return {
      titles: tabs.map((tab) => tab.textContent?.trim() ?? ""),
      n: Math.max(
        0,
        tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true"),
      ),
    };
  });

/**
 * An editor drawn by Google's A2UI library (docs/game-editors.md, "Google's
 * library"). The game's data stays with the editor's owner: the library's own
 * copy follows it, and what one of Google's parts writes there becomes an edit.
 */
export function EditorSurface(props: EditorSurfaceProps) {
  const { editor, data, onEdit, goTo, openLink, place, onOpen } = props;
  const [opened, setOpened] = useState<LinkTo | null>(null);
  const shown = {
    ...props,
    opened,
    onOpen: (at: LinkTo | null) => {
      setOpened(at);
      onOpen?.(at);
    },
  };
  const whole = useRef<HTMLDivElement>(null);
  // A changed property leaves the editor's shape as it was, so an open tab and an open card stay open.
  const shape = JSON.stringify(editor.components.map((part) => ({ ...part, fields: undefined })));
  // biome-ignore lint/correctness/useExhaustiveDependencies: the editor as far as the library draws it
  const surface = useMemo(() => surfaceOf(editor), [shape]);
  useEffect(() => {
    for (const [name, value] of Object.entries(data))
      if (!sameValue(surface.dataModel.get(`/${name}`), value))
        surface.dataModel.set(`/${name}`, value);
    const heard = editor.components.flatMap((part) => {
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
  }, [surface, editor, data, onEdit]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a link is followed once, when it is pressed
  useEffect(() => {
    const part = editor.components.find((one) => {
      const path = placeShown(one);
      return goTo && path !== undefined && sourceOf(editor, path) === goTo.source;
    });
    if (part && whole.current) pressTabs(whole.current, tabsTo(editor, part.id));
  }, [goTo]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: where the person was, read as they come and kept as they go
  useEffect(() => {
    const here = whole.current;
    if (!here || !place) return;
    if (!goTo) pressTabs(here, tabsLeft.get(place) ?? []);
    return () => void tabsLeft.set(place, openTabs(here));
  }, [place]);
  return (
    <Shown.Provider value={shown}>
      <OpenLink.Provider value={openLink ?? noLink}>
        <MarkdownContext.Provider value={renderMarkdown}>
          <div ref={whole} style={{ display: "contents" }}>
            <A2uiSurface surface={surface as unknown as LibrarySurface} />
          </div>
        </MarkdownContext.Provider>
      </OpenLink.Provider>
    </Shown.Provider>
  );
}
