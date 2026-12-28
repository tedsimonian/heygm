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
import { CrewStage } from "../character/crew/CrewStage";
import { builtInProject } from "../character/crew/crewGroups";
import { crewRoster } from "../character/crew/crewSignal";
import type { SummaryRoom } from "../character/crew/hover";
import { useBoardProjects, useCrewBoard } from "../character/crew/useCrewBoard";
import { requestStageClearedFidget } from "../character/emoteSignal";
import { motionToken } from "../design/motion";
import { RAIL_CONTENTS_SELECTOR } from "../plugins/railRoom";
import { useCardUp } from "./LastTurn";
import { useProjectFocus } from "./projectFocus";
import { GmSays } from "./side/GmSays";
import { STAGE_LIFT_EASE, STAGE_TOP } from "./stage/entryView";
import { cardPresses, clearedByPress } from "./stageCleared";
import { useShellStore } from "./store";
import { useCase } from "./work/finishedCase";

/**
 * Where a crewmate's summary may sit: the mate is painted behind the rails'
 * panels, the top bar and the input, so the summary keeps to the open window
 * between the bar and the input and never goes under a panel.
 */
function crewSummaryRoom(): SummaryRoom {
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

/** Reduced motion supplies no later frame after rail folds or an intrinsic
 * panel resize, so the room follows its layout independently of stage time. */
function observeCrewSummaryRoom(changed: () => void): () => void {
  let watched = new Set<Element>();
  const sizes = new ResizeObserver(changed);
  const changes = new MutationObserver(() => {
    watch();
    changed();
  });
  const watch = () => {
    const next = new Set(
      document.querySelectorAll(
        `${RAIL_CONTENTS_SELECTOR}, [data-rail], [data-topbar], [data-prompt-dock], [data-studio-facts], [data-last-turn]`,
      ),
    );
    for (const element of watched) if (!next.has(element)) sizes.unobserve(element);
    for (const element of next) if (!watched.has(element)) sizes.observe(element);
    watched = next;
    changes.disconnect();
    for (const region of document.querySelectorAll(
      "[data-rail], [data-topbar], [data-prompt-dock]",
    )) {
      changes.observe(region, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          "style",
          "class",
          "hidden",
          "data-side-panel-collapsed",
          "data-side-panel-folded",
          "data-side-panel-placement-y",
        ],
      });
    }
    // Root attributes carry folding, text direction and prompt-lift variables.
    changes.observe(document.documentElement, { attributes: true });
  };
  watch();
  return () => {
    sizes.disconnect();
    changes.disconnect();
  };
}

/**
 * Whether the first mate listens: a call is on, hold-to-talk is recording,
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
  const start = `${m.crewAreaAskDraft({ place })} `;
  state.setInputText(typed ? `${typed}\n\n${start}` : start);
  state.focusMainMessage();
}

const openDevices = () => useShellStore.setState({ view: "settings", settingsSection: "devices" });

/**
 * Character, window-centred, painted behind the rails and cards, with its
 * crew on the table round it; the mounted frame fades to hidden under cards.
 */
export const HomeMate = memo(function HomeMate() {
  const roster = crewRoster();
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
  // The captain's own press cleared the stage: the first mate plays a fidget.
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
  const firstmateBusy = useShellStore((s) => s.firstmateBusy);
  const firstmateFolding = useShellStore((s) => s.firstmateFolding);
  const showCards = useCardUp();
  const crewLabels = useShellStore((s) => s.crewLabels);
  const { names, facts } = useCrewBoard(crewLabels);
  // The project in light (docs/project-focus.md): the pill a pointer or the
  // keyboard rests on in the open row, else the focus; All projects lights all.
  const { focus, rest } = useProjectFocus();
  const litProject = rest !== null ? (rest === "all" ? null : rest) : focus;
  const crewFocus = useMemo(
    () => ({
      project: litProject,
      projectOf: (taskId: string) => facts[taskId]?.task.projectId,
    }),
    [litProject, facts],
  );
  // Grouping the crew animation by project or not at all (docs/crew-stage.md,
  // "Grouping the crew"): by project, the focused project, not a rest, picks
  // the middle.
  const crewGrouping = useShellStore((s) => s.crewGrouping);
  const projects = useBoardProjects();
  const grouping = useMemo(
    () =>
      crewGrouping !== "computer"
        ? {
            grouping: crewGrouping,
            projects: projects.map((project) => ({
              id: project.id,
              name: project.name,
              builtIn: builtInProject(project),
            })),
            projectOf: (taskId: string) => facts[taskId]?.task.projectId,
            focus,
          }
        : null,
    [crewGrouping, projects, facts, focus],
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
  const noteCrewWord = useShellStore((s) => s.noteCrewWord);
  const teach = useMemo(
    () =>
      recordRead && !(workingTaught && idleTaught)
        ? {
            taught: { working: workingTaught, idle: idleTaught },
            onTaught: noteCrewWord,
          }
        : null,
    [recordRead, workingTaught, idleTaught, noteCrewWord],
  );
  // The crew as cartridges, each at the place its task's own record names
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
    // Clipped, not hidden: a Tab to a helper out of view must not scroll the window (crewPointer.ts brings it in).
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
          top: `var(--crew-camera-top, max(${STAGE_TOP} - ${GO_ON_ROW / 2}px, var(--crew-top-least, 0px)))`,
          transform: "translate(-50%,-50%)",
          opacity: showCards ? 0 : 1,
          visibility: showCards ? "hidden" : "visible",
          transition: `opacity var(--dur-slow) var(--ease-out), visibility 0s ${showCards ? "var(--dur-slow)" : "0s"},${STAGE_LIFT_EASE}`,
        }}
      >
        <CrewStage
          model={roster}
          names={names}
          labelsInMono={crewLabels === "key"}
          facts={facts}
          onOpen={openHelper}
          onAskGm={askGmFor}
          onDevices={openDevices}
          viewHost={viewHost}
          onNear={setNear}
          summaryRoom={crewSummaryRoom}
          observeSummaryRoom={observeCrewSummaryRoom}
          interactive={!showCards && !gateOpen}
          theme={theme}
          teach={teach}
          focus={crewFocus}
          table={table}
        >
          <CartridgeGm
            alone={alone}
            asked={asked}
            listening={listening}
            busy={firstmateBusy}
            folding={firstmateFolding}
            hidden={showCards}
            submitSignal={submitted}
            near={near}
          />
          <GmSays />
        </CrewStage>
      </div>
      <div ref={setViewHost} style={{ display: "contents" }} />
    </div>
  );
});
