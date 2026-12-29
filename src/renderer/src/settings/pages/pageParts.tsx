import type { ThisMac } from "@shared/devices";
import * as m from "@shared/i18n/messages.generated";
import type { AnyCommandId } from "@shared/keyboard";
import {
  SETTINGS_INNERS,
  type SettingsInner,
  type SettingsInnerId,
  type SettingsSectionId,
} from "@shared/settingsLayout";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { useCommandKeys } from "../../app/keyHints";
import { Button, useRestLabel } from "../../design";
import { focusWithRing } from "../../design/focus";
import { updateThereWords, type ViewMac } from "../../devices/viewWords";
import { HomeUpdateRow } from "../HomeUpdateRow";
import { ROW_GAP, SettingRow } from "../settingRows";

/** What a page needs to know of the screen around it. */
export type SettingsPlaceNow = {
  thisMac: ThisMac | null;
  /** The sections this window offers. */
  offered: ReadonlySet<string>;
  /** The ones that wait for an update on the GM's computer (docs/view.md). */
  waiting: ReadonlySet<string>;
  /** Opens an inner page, or a section a plugin added, by its id. */
  open: (id: string) => void;
  /** Sections plugins added, which no page places. */
  added: readonly { id: string; label: string }[];
  /** The page shows a place of its own (`PlaceHead`), whose name stands for the page's. */
  inside: boolean;
  setInside: (inside: boolean) => void;
  moreOpen: boolean;
  setMore: (open: boolean) => void;
};

export const SettingsPlaceContext = createContext<SettingsPlaceNow>({
  thisMac: null,
  offered: new Set(Object.values(SETTINGS_INNERS).map((inner) => inner.section)),
  waiting: new Set(),
  open: () => {},
  added: [],
  inside: false,
  setInside: () => {},
  moreOpen: false,
  setMore: () => {},
});

/** Rows a page takes from one section: drawn only while this window offers the section and may change it. */
export function From({ section, children }: { section: SettingsSectionId; children: ReactNode }) {
  const { offered, waiting } = useContext(SettingsPlaceContext);
  return offered.has(section) && !waiting.has(section) ? children : null;
}

/** What a page says while the GM's computer needs an update first, with the update that ends the wait. */
export function WaitsForUpdate({ mac }: { mac: ViewMac }) {
  return (
    <div style={{ display: "grid", gap: ROW_GAP }}>
      <p
        data-settings-waits-for-update=""
        style={{ fontSize: "var(--text-sm)", color: "var(--fg-2)", margin: 0 }}
      >
        {updateThereWords(mac)}
      </p>
      {mac.homeUpdates && <HomeUpdateRow mac={mac} checks={mac.homeUpdateChecks === true} />}
    </div>
  );
}

/** One page's rows, a row's gap apart, under the wait its sections share if they have one. */
export function PageRows({
  sections,
  children,
}: {
  /** The sections the page's own rows come from. */
  sections: readonly SettingsSectionId[];
  children: ReactNode;
}) {
  const { thisMac, waiting } = useContext(SettingsPlaceContext);
  return (
    <div data-settings-rows="">
      {thisMac?.role === "view" && sections.some((section) => waiting.has(section)) && (
        <WaitsForUpdate mac={thisMac} />
      )}
      {children}
    </div>
  );
}

/** The command that opens each inner page of its own, whose key its Open button names. */
const INNER_COMMANDS: Readonly<Partial<Record<string, AnyCommandId>>> = {
  keys: "settings.keyboard",
  "keep-open": "settings.panels",
  guides: "settings.runbooks",
  used: "settings.usage",
  jobs: "settings.automation",
  links: "settings.integrations",
  "keys-kept": "settings.secrets",
};

/**
 * A page a command opens names that command's key in the app's label on rest,
 * once the command has one (docs/keyboard.md, "Key hints").
 */
function OpenButton({ id, title }: { id: string; title: string }) {
  const { open } = useContext(SettingsPlaceContext);
  const { keys, ...marks } = useCommandKeys(INNER_COMMANDS[id] ?? null);
  const rest = useRestLabel(keys ? title : undefined, { keys });
  return (
    <Button
      {...rest}
      {...marks}
      variant="secondary"
      data-settings-open={id}
      aria-label={m.settingsOpenNamed({ name: title })}
      onClick={() => open(id)}
    >
      {m.settingsCommunityOpen()}
    </Button>
  );
}

/** The row that leads to an inner page: its name, one line on what is there, and Open. */
export function OpenRow({ inner: id, about }: { inner: SettingsInnerId; about?: ReactNode }) {
  const inner: SettingsInner = SETTINGS_INNERS[id];
  const { offered } = useContext(SettingsPlaceContext);
  if (!offered.has(inner.section)) return null;
  return (
    <SettingRow
      id={`open-${id}`}
      title={inner.title()}
      description={about ?? inner.about()}
      control={<OpenButton id={id} title={inner.title()} />}
    />
  );
}

/**
 * The way back and the name of a place a page keeps to itself, such as one
 * computer in Devices: it stands where the page's own name stood, and takes
 * focus as an inner page's does.
 */
export function PlaceHead({
  page,
  title,
  about,
  onBack,
}: {
  page: string;
  title: string;
  about?: ReactNode;
  onBack: () => void;
}) {
  const { setInside } = useContext(SettingsPlaceContext);
  const back = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    setInside(true);
    return () => setInside(false);
  }, [setInside]);
  useEffect(() => {
    const button = back.current?.querySelector("button");
    if (button) focusWithRing(button);
  }, []);
  return (
    <>
      <div ref={back} data-settings-back="">
        <Button variant="ghost" size="sm" onClick={onBack}>
          {m.settingsBackTo({ page })}
        </Button>
      </div>
      <header data-settings-head="">
        <h2>{title}</h2>
        {about && <p>{about}</p>}
      </header>
    </>
  );
}

/** The rows that lead to the sections plugins added. */
export function AddedRows() {
  const { added } = useContext(SettingsPlaceContext);
  return added.map(({ id, label }) => (
    <SettingRow
      key={id}
      id={`open-${id}`}
      title={label}
      description={null}
      control={<OpenButton id={id} title={label} />}
    />
  ));
}

/** What few people change, behind one press. */
export function MoreOptions({ children }: { children: ReactNode }) {
  const { moreOpen, setMore } = useContext(SettingsPlaceContext);
  const id = useId();
  return (
    <section data-settings-more="">
      <button
        type="button"
        data-settings-more-toggle=""
        aria-expanded={moreOpen}
        aria-controls={id}
        onClick={() => setMore(!moreOpen)}
      >
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
          <path d="M1 3h2v2H1zM9 3h2v2H9zM3 5h2v2H3zM7 5h2v2H7zM5 7h2v2H5z" />
        </svg>
        {m.settingsMoreOptions()}
      </button>
      <div id={id} data-settings-rows="" hidden={!moreOpen}>
        {moreOpen && children}
      </div>
    </section>
  );
}
