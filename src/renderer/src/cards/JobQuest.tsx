import * as m from "@shared/i18n/messages.generated";
import { wordSaid } from "@shared/i18n/said";
import { emptyStepOf, newestWord, type QuestStep, questOf } from "@shared/jobQuest";
import type { FramePicture } from "@shared/plugins/bridge";
import { viewDriverWords } from "@shared/taskBrowser";
import { browserLineOf } from "@shared/taskFacts";
import { taskFilesOf } from "@shared/taskFiles";
import type { TaskActivityLine, TaskDetail } from "@shared/tasks";
import { type ComponentProps, useMemo, useState } from "react";
import { useShellStore } from "../app/store";
import { helperOf } from "../character/cartridge/helperOf";
import { Button } from "../design";
import { Age, NowWords, PlanMark, useMinute } from "../design/core/TaskFacts";
import { AdvancedButton } from "./AdvancedButton";
import type { HtmlCardBody } from "./PrototypeBody";
import { KeyedText } from "./TaskKey";
import "./jobQuest.css";

/** A line of a job's record in the window's language, where the app wrote it. */
export const lineWords = (line: TaskActivityLine): string =>
  (line.said && wordSaid(line.said)) ?? line.text.replace(STARS, "$2");

/** The marks a helper writes around bold words and code, which this page does not draw. */
const STARS = /(\*\*|`)(?=\S)(.+?)(?<=\S)\1/g;

/** A line of a step: that the work joined the game, without how git put it there. */
const storyWords = (line: TaskActivityLine): string =>
  line.kind === "landed" || line.kind === "merged" ? m.jobAdded() : lineWords(line);

const PLAIN: Record<string, () => string> = {
  start: m.jobStepStart,
  work: m.jobStepWork,
  look: m.jobStepLook,
};
const stepWords = (step: QuestStep) =>
  step.named ? step.label : (PLAIN[step.label]?.() ?? step.label);

const EMPTY = { working: m.jobStepWorking, paused: m.jobStepPaused, empty: m.jobStepEmpty };

/**
 * A job's first page (docs/advanced-information.md, "The quest list"): its steps beside
 * the newest picture. A step that has begun opens to what happened in it, and
 * a started job with no picture yet shows the step being worked on already open.
 */
export function JobQuest({
  detail,
  onPicture,
  advancedOpen,
}: {
  detail: TaskDetail;
  onPicture: ComponentProps<typeof HtmlCardBody>["onPicture"];
  advancedOpen: boolean;
}) {
  const now = useMinute();
  const steps = useMemo(() => questOf(detail), [detail]);
  const pictures = useMemo(() => taskFilesOf(detail.cards).pictures, [detail.cards]);
  // The newest card's own picture of the work, not how it looked before.
  const newest = pictures.find(({ picture }) => !picture.before) ?? pictures[0];
  const word = useMemo(() => newestWord(detail), [detail]);
  const current = steps.findIndex((step) => step.state === "current");
  const [asked, setAsked] = useState<number | null>();
  // Before the start its one line is why the job was filed, which stands above.
  const first = newest || detail.startedAt === null ? null : current;
  const open = asked === undefined ? first : asked;
  const shown = open === null ? undefined : steps[open];
  const helper = helperOf(detail);
  const page = detail.browser ? browserLineOf(detail.browser, detail) : null;
  return (
    <div className="fm-quest" data-job-quest="">
      {word && (
        <p className="now" data-task-fact="now" dir="auto">
          <NowWords
            now={{
              text: lineWords(word),
              at: word.at,
              ...(word.change ? { change: word.change } : {}),
            }}
            words={(text) => <KeyedText text={text} own={detail.id} />}
            onOpen={(url) => void window.heygm.app.openExternal(url).catch(() => {})}
          />
        </p>
      )}
      <div className="beside">
        <ol>
          {steps.map((step, at) => {
            const begun = step.state === "done" || step.state === "current";
            return (
              <li key={step.label} data-quest-step={step.state}>
                <span className="mark">
                  <PlanMark state={step.state} />
                </span>
                {begun ? (
                  <button
                    type="button"
                    aria-expanded={open === at}
                    onClick={() => setAsked(open === at ? null : at)}
                    dir="auto"
                  >
                    {stepWords(step)}
                  </button>
                ) : (
                  <span dir="auto">{stepWords(step)}</span>
                )}
                {step.state === "current" && <em>{m.jobStepNow()}</em>}
                {step.state === "skipped" && <em>{m.uiTaskFactsSkipped()}</em>}
              </li>
            );
          })}
        </ol>
        {newest && (
          <button
            type="button"
            className="picture"
            data-quest-picture=""
            aria-label={m.taskFilesOpenPicture({ alt: newest.picture.alt || newest.card.title })}
            onClick={(event) =>
              onPicture?.(
                {
                  index: pictures.indexOf(newest),
                  pictures: pictures.map(
                    ({ picture: { src, alt, width, height } }): FramePicture => ({
                      src,
                      alt,
                      width,
                      height,
                    }),
                  ),
                  cardId: newest.card.id,
                },
                event.currentTarget,
                detail.title,
              )
            }
          >
            <img src={newest.picture.src} alt="" draggable={false} />
          </button>
        )}
      </div>
      {shown && (
        <section data-quest-story="" aria-label={stepWords(shown)}>
          <h3 dir="auto">{stepWords(shown)}</h3>
          {shown.story.length > 0 ? (
            <ul>
              {shown.story.map((row) => (
                <li key={row.id}>
                  <span dir="auto">
                    <KeyedText text={storyWords(row)} own={detail.id} />
                  </span>
                  <Age at={row.at} now={now} focusable />
                </li>
              ))}
            </ul>
          ) : (
            <p>{EMPTY[emptyStepOf(detail, shown)]()}</p>
          )}
        </section>
      )}
      {page?.driver && (
        <div
          className="page"
          data-task-fact="browser"
          data-browser-driver={page.driver}
          title={page.site}
        >
          <span>{viewDriverWords(page.driver, helper ?? m.helperNamePlain())}</span>
          <Button
            variant="secondary"
            data-browser-open=""
            onClick={() => useShellStore.getState().openBrowserView(detail.id)}
          >
            {m.jobSeePage()}
          </Button>
        </div>
      )}
      <div className="ways">
        {detail.startedAt !== null && detail.status === "active" && (
          <Button
            variant="secondary"
            data-quest-tell=""
            onClick={() => useShellStore.getState().openCrewmateView(detail.id)}
          >
            {helper ? m.jobTellNamed({ helper }) : m.jobTell()}
          </Button>
        )}
        <AdvancedButton place="job" open={advancedOpen} />
      </div>
    </div>
  );
}
