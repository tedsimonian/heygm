import { HERE } from "@shared/deviceNames";
import { showsStageGreeting } from "@shared/firstRun";
import * as m from "@shared/i18n/messages.generated";
import { nowGroupOf } from "@shared/nowPanel";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useAnyCallOn } from "../call/callController";
import { setCharacterBehindCards } from "../character/behindCards";
import { CartridgeGm } from "../character/cartridge/CartridgeGm";
import { jobPlaceOf, runsOf, savedSteps } from "../character/cartridge/places";
import { CartridgeTable } from "../character/cartridge/table";
import { requestStageClearedFidget } from "../character/emoteSignal";
import type { SummaryRoom } from "../character/studio/hover";
import { StudioStage } from "../character/studio/StudioStage";
import { builtInProject } from "../character/studio/studioGroups";
import { studioRoster } from "../character/studio/studioSignal";
import { useBoardProjects, useStudioBoard } from "../character/studio/useStudioBoard";
import { motionToken } from "../design/motion";
import { RAIL_CONTENTS_SELECTOR } from "../plugins/railRoom";
import { useCardUp } from "./LastTurn";
import { useProjectFocus } from "./projectFocus";
import { GmSays } from "./side/GmSays";
import { STAGE_LIFT_EASE, STAGE_TOP } from "./stage/entryView";
import { cardPresses, clearedByPress } from "./stageCleared";
import { useShellStore } from "./store";
import { observeStudioSummaryRoom } from "./studioSummaryRoom";
import { useCase } from "./work/finishedCase";

/**
 * Where a helper's summary may sit: the gm is painted behind the rails'
 * panels, the top bar and the input, so the summary keeps to the open window
 * between the bar and the input and never goes under a panel.
 */
function studioSummaryRoom(): SummaryRoom {
  const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
  return {
    within: {
      left: 0,
      right: window.innerWidth,
      top: box("[data-topbar]")?.bottom ?? 0,
      bottom: box("[data-prompt-dock]")?.top ?? window.innerHeight,
    },
    foot: Math.min(
      ...["[data-studio-facts]", "[data-last-turn]"].map(
        (selector) => box(selector)?.top ?? window.innerHeight,
      ),
    ),
    avoid: [
      ...document.querySelectorAll(`${RAIL_CONTENTS_SELECTOR}, [data-side-place="open"]`),
    ].map((panel) => {
      const { left, top, right, bottom } = panel.getBoundingClientRect();
      return { left, top, right, bottom };
    }),
  };
}

/** Which side each computer plugs in at, kept while the app runs, so nobody finds them moved after Settings. */
const PORTS_HELD = new Map<string, number>();

/**
 * Whether the GM listens: a call is on, hold-to-talk is recording,
 * or the main message has a draft. Only whether, so typing never re-renders the stage.
 */
export const useListening = () => {
  const onCall = useAnyCallOn();
  return useShellStore((s) => s.recording || s.inputText.length > 0) || onCall;
};

/** The row over the message box that goes on with the game (../game/GoOn.tsx), px: the stage stands half of it higher. */
const GO_ON_ROW = 52;

/** Starts a message about a work area, after anything already typed, for the person to finish. */
function askGmFor(place: string): void {
  const state = useShellStore.getState();
  const typed = state.inputText.trimEnd();
  const start = `${m.studioAreaAskDraft({ place })} `;
  state.setInputText(typed ? `${typed}\n\n${start}` : start);
  state.focusMainMessage();
}

const openDevices = () => useShellStore.setState({ view: "settings", settingsSection: "devices" });

/**
 * Character, window-centred, painted behind the rails and cards, with its
 * studio on the table round it; the mounted frame fades to hidden under cards.
 */
export const HomeGm = memo(function HomeGm() {
  const roster = studioRoster();
  const thisMac = useShellStore((s) => s.thisMac);
  const homeName = thisMac?.role === "view" ? thisMac.name : HERE.This;
  useSyncExternalStore(roster.subscribe, () => roster.version);
  useEffect(() => {
    let heard = false;
    const off = window.heygm.devices.onDevices((devices) => {
      heard = true;
      roster.configure(devices, homeName);
    });
    void window.heygm.devices.list().then(
      (devices) => {
        if (!heard) roster.configure(devices, homeName);
      },
      () => undefined,
    );
    return off;
  }, [roster, homeName]);
  // The person's own press cleared the stage: the GM plays a fidget.
  useEffect(
    () =>
      useShellStore.subscribe((s, prev) => {
        if (
          s.cards === prev.cards &&
          s.records === prev.records &&
          s.heldBackCardIds === prev.heldBackCardIds
        )
          return;
        if (clearedByPress(prev, s, cardPresses(), Date.now())) requestStageClearedFidget();
      }),
    [],
  );
  const listening = useListening();
  const submitted = useShellStore((s) => s.submitted);
  const gmBusy = useShellStore((s) => s.gmBusy);
  const gmFolding = useShellStore((s) => s.gmFolding);
  const showCards = useCardUp();
  const studioLabels = useShellStore((s) => s.studioLabels);
  const { names, facts } = useStudioBoard(studioLabels);
  // The project in light (docs/project-focus.md): the pill a pointer or the
  // keyboard rests on in the open row, else the focus; All projects lights all.
  const { focus, rest } = useProjectFocus();
  const litProject = rest !== null ? (rest === "all" ? null : rest) : focus;
  const studioFocus = useMemo(
    () => ({
      project: litProject,
      projectOf: (taskId: string) => facts[taskId]?.task.projectId,
    }),
    [litProject, facts],
  );
  // Grouping the studio animation by project or not at all (docs/studio-stage.md,
  // "Grouping the studio"): by project, the focused project, not a rest, picks
  // the middle.
  const studioGrouping = useShellStore((s) => s.studioGrouping);
  const projects = useBoardProjects();
  const grouping = useMemo(
    () =>
      studioGrouping !== "computer"
        ? {
            grouping: studioGrouping,
            projects: projects.map((project) => ({
              id: project.id,
              name: project.name,
              builtIn: builtInProject(project),
            })),
            projectOf: (taskId: string) => facts[taskId]?.task.projectId,
            focus,
          }
        : null,
    [studioGrouping, projects, facts, focus],
  );
  useEffect(() => roster.setGrouping(grouping), [roster, grouping]);
  const openRecord = useShellStore((s) => s.openRecord);
  const focusCard = useShellStore((s) => s.focusCard);
  // One that needs the person opens what it asks; any other opens its task.
  const openHelper = (id: string) => {
    const task = facts[id]?.task;
    const card = task && (task.waitingCardId ?? task.minimizedCardId);
    if (task && card && nowGroupOf(task) === "waiting" && focusCard(card)) return;
    openRecord(id);
  };
  const theme = useShellStore((s) => s.theme);
  // Naming the colors for someone new (docs/first-launch.md): only once the
  // core has read the record, and only for the words not yet taught.
  const workingTaught = useShellStore((s) => s.firstRun?.workingWordAt !== null);
  const idleTaught = useShellStore((s) => s.firstRun?.idleWordAt !== null);
  const recordRead = useShellStore((s) => s.firstRun !== null);
  const noteStudioWord = useShellStore((s) => s.noteStudioWord);
  const teach = useMemo(
    () =>
      recordRead && !(workingTaught && idleTaught)
        ? {
            taught: { working: workingTaught, idle: idleTaught },
            onTaught: noteStudioWord,
          }
        : null,
    [recordRead, workingTaught, idleTaught, noteStudioWord],
  );
  // The studio as cartridges, each at the place its task's own record names
  // (../character/cartridge/places.ts). Before anyone has worked, the stage
  // greets and the console stands on its own. It also does while the page asks
  // for an AI (FirstRunGate.tsx), whose words take the room of the board's
  // lower half.
  const firstRun = useShellStore((s) => s.firstRun);
  const gateOpen = firstRun?.gateOpen === true;
  const alone =
    gateOpen || (roster.present().length === 0 && showsStageGreeting(firstRun, showCards));
  const asked = Object.values(facts).some((fact) => nowGroupOf(fact.task) === "waiting");
  const finished = useCase();
  const [table] = useState(
    () =>
      new CartridgeTable(
        { placeOf: () => "code", stepsOf: () => 0, checks: () => false, runsOn: () => null },
        PORTS_HELD,
      ),
  );
  useMemo(() => {
    table.facts = {
      placeOf: (id) => jobPlaceOf(facts[id]?.task),
      stepsOf: (id) => savedSteps(facts[id]?.task),
      checks: (id) => Boolean(facts[id]?.task.reviewOf),
      runsOn: (id) => {
        const fact = facts[id];
        return fact ? runsOf(fact.task, fact.modelName) : null;
      },
    };
    table.finished = finished;
    table.alone = alone;
    table.key = Object.entries(facts)
      .map(
        ([id, { task, modelName }]) =>
          `${id}=${jobPlaceOf(task)}${savedSteps(task)}${JSON.stringify(runsOf(task, modelName))}`,
      )
      .concat(String(alone), JSON.stringify(finished))
      .join(" ");
  }, [table, facts, alone, finished]);
  const frameRef = useRef<HTMLDivElement>(null);
  // Before paint: the figures' first frame seen draws their pictures again
  // (character/motion.ts, releaseCanvas), so it runs ahead of the frame the
  // fade back in starts on.
  useLayoutEffect(() => {
    if (!showCards) {
      setCharacterBehindCards(false);
      return;
    }
    const frame = frameRef.current;
    const duration = frame ? motionToken(frame, "--dur-slow") : 0;
    if (duration <= 0) {
      setCharacterBehindCards(true);
      return;
    }
    const timer = window.setTimeout(() => setCharacterBehindCards(true), duration);
    return () => window.clearTimeout(timer);
  }, [showCards]);
  const [near, setNear] = useState(false);
  const [viewHost, setViewHost] = useState<HTMLDivElement | null>(null);
  return (
    // Clipped, not hidden: a Tab to a helper out of view must not scroll the window (studioPointer.ts brings it in).
    <div style={{ position: "absolute", inset: 0, overflow: "clip", pointerEvents: "none" }}>
      <div
        ref={frameRef}
        data-character-frame=""
        inert={showCards}
        style={{
          position: "absolute",
          // The board finds its own middle beside the side place; the console alone stands with the words under it.
          left: alone ? "calc(50% + var(--stage-shift, 0px))" : "50%",
          // A growing message lifts it, but never the board out under the top bar.
          top: `var(--studio-camera-top, max(${STAGE_TOP} - ${GO_ON_ROW / 2}px, var(--studio-top-least, 0px)))`,
          transform: "translate(-50%,-50%)",
          opacity: showCards ? 0 : 1,
          visibility: showCards ? "hidden" : "visible",
          transition: `opacity var(--dur-slow) var(--ease-out), visibility 0s ${showCards ? "var(--dur-slow)" : "0s"},${STAGE_LIFT_EASE}`,
        }}
      >
        <StudioStage
          model={roster}
          names={names}
          labelsInMono={studioLabels === "key"}
          facts={facts}
          onOpen={openHelper}
          onAskGm={askGmFor}
          onDevices={openDevices}
          viewHost={viewHost}
          onNear={setNear}
          summaryRoom={studioSummaryRoom}
          observeSummaryRoom={observeStudioSummaryRoom}
          interactive={!showCards && !gateOpen}
          theme={theme}
          teach={teach}
          focus={studioFocus}
          table={table}
        >
          <CartridgeGm
            alone={alone}
            asked={asked}
            listening={listening}
            busy={gmBusy}
            folding={gmFolding}
            hidden={showCards}
            submitSignal={submitted}
            near={near}
          />
          <GmSays />
        </StudioStage>
      </div>
      <div ref={setViewHost} style={{ display: "contents" }} />
    </div>
  );
});
