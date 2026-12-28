import { HERE } from "@shared/deviceNames";
import { currentLanguage } from "@shared/i18n/current";
import { ownLanguageName, SOURCE_LANGUAGE } from "@shared/i18n/languages";
import { loadLanguage } from "@shared/i18n/load";
import * as m from "@shared/i18n/messages.generated";
import { choosableLanguages, FOLLOWS_COMPUTER } from "@shared/i18n/start";
import { markKey } from "@shared/keyCaps";
import { ambientStyleIn, UI_SIZES, type UiSize } from "@shared/preferences";
import { useEffect, useRef, useState } from "react";
import { usePresence } from "../ambient/presence";
import { describeOwnStyle, STYLE_GROUPS, STYLE_WORDS, styleWords } from "../ambient/styleList";
import type { AppearanceChoice } from "../app/appearance";
import { useCrewGroupingShown } from "../app/crewGroupingShown";
import { useCommandKeys } from "../app/keyHints";
import { notePickerChange, takePickerFocus, windowDefaultLanguage } from "../app/language";
import { useQuietStudio } from "../app/side/sideStore";
import { useShellStore } from "../app/store";
import { Button, GroupedPills, KeyWords, Switch } from "../design";
import { thisDesktop } from "../design/core/desktop";
import { SelectGroup } from "../design/core/SelectGroup";
import { isView } from "../devices/viewWords";
import { railStore } from "../plugins/railStore";
import { FIRSTMATE_SELECT_STYLE } from "./GeneralTab";
import { SettingError, SettingRow } from "./settingRows";
import { ThemeTiles } from "./ThemeTiles";

/** The language picker's value for no choice, the default language: never a language tag. */
const NO_CHOICE = "";

/**
 * Keys that step a closed picker from one language to the next: on Linux
 * each step changes the picker's value at once, so such a change is only a
 * draft until Enter or leaving the picker applies it.
 */
const STEP_KEYS = new Set(["ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"]);

/**
 * The language row (docs/i18n.md, "The language choice"): the default
 * language, or one of the catalog's languages, each named in its own words.
 * The default is English until the app follows the computer
 * (`FOLLOWS_COMPUTER`), when it names the computer's language instead. On a
 * view the choice sets only this window's words, since the crew follows the
 * first mate's computer.
 */
export function LanguageRow({
  computer = windowDefaultLanguage(),
  view: viewed,
}: {
  computer?: string;
  /** Whether this window controls another computer's GM; read from the window where it is not said. */
  view?: boolean;
} = {}) {
  const thisWindowViews = useShellStore((s) => isView(s.thisMac));
  const view = viewed ?? thisWindowViews;
  const language = useShellStore((s) => s.language);
  const setLanguage = useShellStore((s) => s.setLanguage);
  const error = useShellStore((s) =>
    s.appearanceError?.choice === "language" ? s.appearanceError.message : null,
  );
  const choices = choosableLanguages();
  const value = language && choices.includes(language) ? language : NO_CHOICE;
  // A language stepped to by the keyboard and not applied yet.
  const [draft, setDraft] = useState<string | null>(null);
  const stepping = useRef(false);
  const picker = useRef<HTMLSelectElement | null>(null);
  const apply = (next: string) => {
    if (next === value) {
      setDraft(null);
      return;
    }
    // A pick by the keyboard leaves focus on the option in the open list, inside the picker.
    const focused = picker.current?.contains(document.activeElement) ?? false;
    // The new language's words load before the choice is made, so the window
    // is drawn again in it in the same turn, keeping this tab and the focus.
    void loadLanguage(next === NO_CHOICE ? windowDefaultLanguage() : next).then(() => {
      setDraft(null);
      notePickerChange(focused);
      // The window is drawn again in the new language; Settings stays on this page.
      useShellStore.setState({ settingsSection: "basics" });
      setLanguage(next === NO_CHOICE ? null : next);
    });
  };
  const description = view ? m.settingsLanguageDescriptionView() : m.settingsLanguageDescription();
  return (
    <SettingRow
      id="language"
      error={error}
      title={m.settingsLanguage()}
      description={
        currentLanguage() === SOURCE_LANGUAGE ? (
          description
        ) : (
          <>
            <span style={{ display: "block" }}>{description}</span>
            <span style={{ display: "block" }} data-language-partial="">
              {m.settingsLanguagePartial()}
            </span>
          </>
        )
      }
      control={
        <select
          ref={(element) => {
            picker.current = element;
            if (element && takePickerFocus()) element.focus();
          }}
          aria-label={m.settingsLanguage()}
          value={draft ?? value}
          onKeyDown={(event) => {
            if (event.key === "Enter" && draft !== null) {
              event.preventDefault();
              apply(draft);
            } else if (event.key === "Escape" && draft !== null) {
              event.preventDefault();
              setDraft(null);
            } else if (STEP_KEYS.has(event.key) || event.key.length === 1) {
              // A change this key makes comes in the same task; a pick from
              // the picker's open list comes later and applies at once.
              stepping.current = true;
              setTimeout(() => {
                stepping.current = false;
              }, 0);
            }
          }}
          onChange={(event) => {
            if (stepping.current) setDraft(event.target.value);
            else apply(event.target.value);
          }}
          onBlur={() => {
            if (draft !== null) apply(draft);
          }}
          style={FIRSTMATE_SELECT_STYLE}
        >
          <option value={NO_CHOICE}>
            {FOLLOWS_COMPUTER
              ? m.settingsLanguageFollow({ language: ownLanguageName(computer) })
              : m.settingsLanguageDefault({ language: ownLanguageName(SOURCE_LANGUAGE) })}
          </option>
          {choices.map((tag) => (
            <option key={tag} value={tag} lang={tag}>
              {ownLanguageName(tag)}
            </option>
          ))}
        </select>
      }
    />
  );
}

/**
 * What the Size row says changes the size besides it: the keys Make
 * everything larger and Make everything smaller have now, in this
 * keyboard's words, or nothing when neither has one (docs/keyboard.md,
 * "Key hints").
 */
function sizeDescription(larger: string | undefined, smaller: string | undefined): string {
  if (larger && smaller)
    return m.settingsAppearanceSizeDescriptionKeys({
      larger: markKey(larger),
      smaller: markKey(smaller),
    });
  const one = larger ?? smaller;
  return one
    ? m.settingsAppearanceSizeDescriptionKey({ key: markKey(one) })
    : m.settingsAppearanceSizeDescription();
}

/** What a refused choice says beside its own control, over the saved look. */
function useAppearanceError(choice: AppearanceChoice): string | null {
  const refused = useShellStore((s) => s.appearanceError);
  return refused?.choice === choice ? refused.message : null;
}

/** Reads the saved look again as a page of it opens, so reopening shows what is saved. */
export function useSavedLook(): void {
  useEffect(() => {
    useShellStore.getState().refreshAppearance();
  }, []);
}

/** On a Mac controlling another, its look is its own (docs/view.md). */
export function OwnLookNote() {
  const thisMac = useShellStore((s) => s.thisMac);
  if (!isView(thisMac)) return null;
  return (
    <p data-own-look="" style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--fg-2)" }}>
      {m.settingsAppearanceOwnLook({ place: HERE.this, computer: thisMac.name })}
    </p>
  );
}

/**
 * Dark or light, in one press. A named theme is dark or light too: choosing
 * here takes it off and wears HeyGM's own.
 */
export function DarkLightRow() {
  const theme = useShellStore((s) => s.theme);
  const setTheme = useShellStore((s) => s.setTheme);
  return (
    <SettingRow
      id="look"
      error={useAppearanceError("theme")}
      title={m.settingsLook()}
      description={m.settingsLookAbout()}
      control={
        <GroupedPills
          name={m.settingsLook()}
          htmlName="look"
          value={theme}
          options={[
            { value: "dark", label: m.settingsAppearanceThemeDark() },
            { value: "light", label: m.settingsAppearanceThemeLight() },
          ]}
          onChange={setTheme}
        />
      }
    />
  );
}

/** The Themes page (docs/themes.md): every theme as a tile, and the person's own. */
export function ThemesPage() {
  useSavedLook();
  const error = useAppearanceError("theme");
  return (
    <div data-setting="theme">
      <ThemeTiles />
      <SettingError error={error} />
    </div>
  );
}

/** How big everything is, and the keys that change it. */
export function SizeRow() {
  const size = useShellStore((s) => s.size);
  const setSize = useShellStore((s) => s.setSize);
  const error = useAppearanceError("size");
  const largerKeys = useCommandKeys("size.larger");
  const smallerKeys = useCommandKeys("size.smaller");
  return (
    <SettingRow
      id="size"
      error={error}
      title={m.settingsAppearanceSize()}
      description={<KeyWords>{sizeDescription(largerKeys.keys, smallerKeys.keys)}</KeyWords>}
      control={
        <GroupedPills
          name={m.settingsAppearanceSize()}
          htmlName="appearance-size"
          value={String(size)}
          options={UI_SIZES.map((value) => ({
            value: String(value),
            label: <span style={{ fontFamily: "var(--font-mono)" }}>{value}%</span>,
          }))}
          onChange={(value) => setSize(Number(value) as UiSize)}
        />
      }
    />
  );
}

/** How big a card opens. */
export function CardSizeRow() {
  const defaultCardSize = useShellStore((s) => s.defaultCardSize);
  const setDefaultCardSize = useShellStore((s) => s.setDefaultCardSize);
  const error = useAppearanceError("defaultCardSize");
  return (
    <SettingRow
      id="default-card-size"
      error={error}
      title={m.settingsAppearanceCardSize()}
      description={m.settingsAppearanceCardSizeDescription()}
      control={
        <GroupedPills
          name={m.settingsAppearanceCardSize()}
          htmlName="default-card-size"
          value={defaultCardSize}
          options={[
            { value: "usual", label: m.settingsAppearanceCardUsual() },
            { value: "wide", label: m.settingsAppearanceCardWide() },
            { value: "full", label: m.settingsAppearanceCardFull() },
            { value: "maximized", label: m.settingsAppearanceCardMaximized() },
          ]}
          onChange={setDefaultCardSize}
        />
      }
    />
  );
}

/** Whether a card made big stays big. */
export function KeepMaximizedRow() {
  const keepCardsMaximized = useShellStore((s) => s.keepCardsMaximized);
  const setKeepCardsMaximized = useShellStore((s) => s.setKeepCardsMaximized);
  const error = useAppearanceError("keepCardsMaximized");
  return (
    <SettingRow
      id="keep-cards-maximized"
      error={error}
      title={m.settingsAppearanceKeepMaximized()}
      description={m.settingsAppearanceKeepMaximizedDescription()}
      control={
        <Switch
          checked={keepCardsMaximized}
          aria-label={m.settingsAppearanceKeepMaximized()}
          onChange={setKeepCardsMaximized}
        />
      }
    />
  );
}

/** Whether a wide window shows a card's views beside each other. */
export function SideBySideRow() {
  const sideBySideViews = useShellStore((s) => s.sideBySideViews);
  const setSideBySideViews = useShellStore((s) => s.setSideBySideViews);
  const error = useAppearanceError("sideBySideViews");
  return (
    <SettingRow
      id="side-by-side-views"
      error={error}
      title={m.settingsAppearanceSideBySide()}
      description={m.settingsAppearanceSideBySideDescription()}
      control={
        <Switch
          checked={sideBySideViews}
          aria-label={m.settingsAppearanceSideBySide()}
          onChange={setSideBySideViews}
        />
      }
    />
  );
}

/** Whether the studio keeps the message box and the panels open round the board. */
export function StudioOpenRow() {
  const quiet = useQuietStudio();
  return (
    <SettingRow
      id="keep-studio-open"
      title={m.settingsAppearanceStudioOpen()}
      description={m.settingsAppearanceStudioOpenDescription()}
      control={
        <Switch
          checked={!quiet}
          aria-label={m.settingsAppearanceStudioOpen()}
          onChange={railStore.setKeepStudioOpen}
        />
      }
    />
  );
}

/** What each helper's label on Home shows. */
export function CrewLabelsRow() {
  const crewLabels = useShellStore((s) => s.crewLabels);
  const setCrewLabels = useShellStore((s) => s.setCrewLabels);
  const error = useAppearanceError("crewLabels");
  return (
    <SettingRow
      id="crew-labels"
      error={error}
      title={m.settingsAppearanceCrewLabels()}
      description={m.settingsAppearanceCrewLabelsDescription()}
      control={
        <GroupedPills
          name={m.settingsAppearanceCrewLabels()}
          htmlName="crew-labels"
          value={crewLabels}
          options={[
            { value: "model", label: m.settingsAppearanceCrewLabelsModel() },
            { value: "key", label: m.settingsAppearanceCrewLabelsKey() },
            { value: "short", label: m.settingsAppearanceCrewLabelsShort() },
            { value: "off", label: m.settingsAppearanceCrewLabelsOff() },
          ]}
          onChange={setCrewLabels}
        />
      }
    />
  );
}

/** How Home groups the helpers, where there is a choice (`useCrewGroupingShown`). */
export function CrewGroupingRow() {
  const crewGrouping = useShellStore((s) => s.crewGrouping);
  const setCrewGrouping = useShellStore((s) => s.setCrewGrouping);
  const error = useAppearanceError("crewGrouping");
  if (!useCrewGroupingShown()) return null;
  return (
    <SettingRow
      id="crew-grouping"
      error={error}
      title={m.settingsAppearanceCrewGrouping()}
      description={m.settingsAppearanceCrewGroupingDescription()}
      control={
        <GroupedPills
          name={m.settingsAppearanceCrewGrouping()}
          htmlName="crew-grouping"
          value={crewGrouping}
          options={[
            { value: "computer", label: m.settingsAppearanceCrewGroupingComputer() },
            { value: "project", label: m.settingsAppearanceCrewGroupingProject() },
            { value: "none", label: m.settingsAppearanceCrewGroupingNone() },
          ]}
          onChange={setCrewGrouping}
        />
      }
    />
  );
}

/** Only a window over the system's material has a wash (docs/translucent-window.md); it takes the theme's color. */
export function WindowWashRow() {
  const washStrength = useShellStore((s) => s.washStrength);
  const setWashStrength = useShellStore((s) => s.setWashStrength);
  const error = useAppearanceError("washStrength");
  if (!thisDesktop().material) return null;
  return (
    <SettingRow
      id="window-wash"
      error={error}
      title={m.settingsAppearanceWash()}
      description={m.settingsAppearanceWashDescription()}
      control={
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-2)",
            color: "var(--fg-2)",
            fontFamily: "var(--font-ui)",
            fontSize: "var(--text-sm)",
          }}
        >
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={washStrength}
            aria-label={m.settingsAppearanceWash()}
            aria-valuetext={m.settingsAppearanceWashValue({ percent: String(washStrength) })}
            onChange={(event) => setWashStrength(Number(event.target.value))}
            style={{ accentColor: "var(--accent)" }}
          />
          <span style={{ minWidth: "3ch", textAlign: "end", fontFamily: "var(--font-mono)" }}>
            {washStrength}%
          </span>
        </label>
      }
    />
  );
}

/** The ambient music's switch (docs/ambient-music.md). */
export function MusicRow() {
  const ambientMusic = useShellStore((s) => s.ambientMusic);
  const setAmbientMusic = useShellStore((s) => s.setAmbientMusic);
  const error = useAppearanceError("ambientMusic");
  return (
    <SettingRow
      id="ambient-music"
      error={error}
      title={m.settingsSoundAmbientMusic()}
      description={m.settingsSoundAmbientMusicDescription()}
      control={
        <Switch
          checked={ambientMusic}
          aria-label={m.settingsSoundAmbientMusic()}
          onChange={setAmbientMusic}
        />
      }
    />
  );
}

/**
 * The Music page (docs/ambient-music.md): the ambient music's style and its
 * volume, kept for this window like the rest of its look. The person's own
 * styles are listed under Yours.
 */
export function MusicPage() {
  useSavedLook();
  const ambientVolume = useShellStore((s) => s.ambientVolume);
  const setAmbientVolume = useShellStore((s) => s.setAmbientVolume);
  // A style a newer HeyGM saved shows, and plays, as the default.
  const own = useShellStore((s) => s.ambientOwnStyles);
  const style = ambientStyleIn(
    useShellStore((s) => s.ambientStyle),
    own,
  );
  const ownChosen = own.find((saved) => saved.id === style);
  const setAmbientStyle = useShellStore((s) => s.setAmbientStyle);
  const removeOwnStyle = useShellStore((s) => s.removeAmbientOwnStyle);
  const playsWhenAway = useShellStore((s) => s.ambientPlaysWhenAway);
  const setPlaysWhenAway = useShellStore((s) => s.setAmbientPlaysWhenAway);
  // Offered only where this computer can tell nobody is at it.
  const watched = usePresence((s) => s.watched);
  const appearanceError = useShellStore((s) => s.appearanceError);
  const errorFor = (choice: AppearanceChoice) =>
    appearanceError?.choice === choice ? appearanceError.message : null;
  return (
    <div data-settings-rows="">
      <SettingRow
        id="ambient-style"
        error={errorFor("ambientStyle")}
        title={m.settingsSoundStyle()}
        description={styleWords(style, own).description}
        control={
          <select
            aria-label={m.settingsSoundStyle()}
            value={style}
            onChange={(event) => setAmbientStyle(event.target.value)}
            style={FIRSTMATE_SELECT_STYLE}
          >
            {STYLE_GROUPS.map(([group, styles]) => (
              <SelectGroup key={styles[0]} label={group()}>
                {styles.map((id) => (
                  <option key={id} value={id}>
                    {STYLE_WORDS[id].name()}
                  </option>
                ))}
              </SelectGroup>
            ))}
            {own.length > 0 && (
              <SelectGroup label={m.settingsSoundStyleGroupYours()}>
                {own.map((saved) => (
                  <option key={saved.id} value={saved.id}>
                    {saved.name}
                  </option>
                ))}
              </SelectGroup>
            )}
          </select>
        }
      />
      <SettingRow
        id="ambient-own"
        error={errorFor("ambientOwnStyles")}
        title={m.settingsSoundOwn()}
        description={
          own.length > 0
            ? `${m.settingsSoundOwnDescription()} ${m.settingsSoundOwnEveryComputer()}`
            : m.settingsSoundOwnDescription()
        }
        control={
          <div style={{ display: "flex", gap: "var(--space-2)" }}>
            {ownChosen && (
              <span data-ambient-own-remove="">
                <Button
                  variant="secondary"
                  aria-description={m.settingsSoundOwnRemoveNamed({ name: ownChosen.name })}
                  onClick={() => removeOwnStyle(ownChosen.id)}
                >
                  {m.settingsSoundOwnRemove()}
                </Button>
              </span>
            )}
            <span data-ambient-own-describe="">
              <Button variant="secondary" onClick={describeOwnStyle}>
                {m.settingsSoundOwnDescribe()}
              </Button>
            </span>
          </div>
        }
      />
      <SettingRow
        id="ambient-volume"
        error={errorFor("ambientVolume")}
        title={m.settingsSoundVolume()}
        description={m.settingsSoundVolumeDescription()}
        control={
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-2)",
              color: "var(--fg-2)",
              fontFamily: "var(--font-ui)",
              fontSize: "var(--text-sm)",
            }}
          >
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={ambientVolume}
              aria-label={m.settingsSoundVolume()}
              onChange={(event) => setAmbientVolume(Number(event.target.value))}
              style={{ accentColor: "var(--accent)" }}
            />
            <span style={{ minWidth: "3ch", textAlign: "end", fontFamily: "var(--font-mono)" }}>
              {ambientVolume}%
            </span>
          </label>
        }
      />
      {watched && (
        <SettingRow
          id="ambient-away"
          error={errorFor("ambientPlaysWhenAway")}
          title={m.settingsSoundPauseWhenAway()}
          description={m.settingsSoundPauseWhenAwayDescription()}
          control={
            <Switch
              checked={!playsWhenAway}
              aria-label={m.settingsSoundPauseWhenAway()}
              onChange={(pauses) => setPlaysWhenAway(!pauses)}
            />
          }
        />
      )}
    </div>
  );
}
