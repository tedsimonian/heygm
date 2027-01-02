import * as m from "@shared/i18n/messages.generated";
import { placedLast, storyMovedOn, storyStage } from "@shared/story/parts";
import type { StoryPage } from "@shared/story/types";
import { useContext, useState } from "react";
import { Button } from "../design";
import { alsoApproved, putInGame, useDesk } from "./desk";
import { SavesContext } from "./saves";

/**
 * The button that puts a piece of the story in the game (docs/story.md, "In
 * your game"): it approves the piece with who and where it is about, says so
 * beside it, and asks the GM. Once a piece is there, it says where.
 */
export function PutInGame({
  page,
  line,
  quiet = false,
}: {
  page: StoryPage;
  /** One line of a person's, in place of their page. */
  line?: string;
  /** One of several on the screen. */
  quiet?: boolean;
}) {
  const desk = useDesk();
  const saves = useContext(SavesContext);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const stage = storyStage(desk.book, page, line);
  const moved = line === undefined && storyMovedOn(desk.book, page);
  const last = placedLast(desk.book, page.id);
  const also = alsoApproved(desk, page).map(({ draft }) => draft.title);
  const put = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setFailed(!(await putInGame(desk, saves, page, line)));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const offers = stage === "ready" || (stage === "in" && moved);
  return (
    <div data-story-stack="tight" data-story-put-in="">
      {stage === "in" && last ? (
        <p data-story-hint="">{m.storyMeetsAt({ place: last.place })}</p>
      ) : null}
      {stage === "in" && moved ? <p>{m.storyOlderWords()}</p> : null}
      {stage === "asked" ? (
        <>
          <p data-story-hint="">{m.storyAskedGm()}</p>
          <div>
            {/* The GM may have answered without starting any work. */}
            <Button
              variant="secondary"
              size="sm"
              data-story-again=""
              pending={busy}
              onClick={() => void put()}
            >
              {m.cardAskNoticeAskAgain()}
            </Button>
          </div>
        </>
      ) : null}
      {stage === "building" ? <p data-story-hint="">{m.storyBuildsNow()}</p> : null}
      {offers ? (
        <>
          <div>
            <Button
              variant={quiet ? "secondary" : "primary"}
              {...(quiet ? { size: "sm" } : {})}
              data-story-put=""
              pending={busy}
              onClick={() => void put()}
            >
              {stage === "in" ? m.storyPutNewer() : m.storyPutInGame()}
            </Button>
          </div>
          <p data-story-hint="">
            {also.length > 0 ? m.storyPutAlso({ names: also.join(", ") }) : m.storyPutAbout()}
          </p>
        </>
      ) : null}
      {failed ? <p role="alert">{m.storySaveFailed()}</p> : null}
    </div>
  );
}
