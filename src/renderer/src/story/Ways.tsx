import * as m from "@shared/i18n/messages.generated";
import { STORY_TOOLS, type StoryToolId } from "@shared/story/types";
import { useState } from "react";
import { Button } from "../design";

const WAYS: Record<StoryToolId, { tab: () => string; way: () => string; about: () => string }> = {
  scenes: { tab: m.storyBoard, way: m.storyWayScenes, about: m.storyWayScenesAbout },
  finds: { tab: m.storyToolFinds, way: m.storyWayFinds, about: m.storyWayFindsAbout },
  lines: { tab: m.storyToolLines, way: m.storyWayLines, about: m.storyWayLinesAbout },
  people: { tab: m.storyToolPeople, way: m.storyWayPeople, about: m.storyWayPeopleAbout },
};
export const toolWord = (tool: StoryToolId): string => WAYS[tool].tab();

/** How this game tells its story: only the tools for that show. */
export function Ways({
  tools: held,
  onTools,
  onDone,
}: {
  tools: readonly StoryToolId[];
  onTools: (tools: StoryToolId[]) => void;
  onDone: (tools: readonly StoryToolId[]) => void;
}) {
  // A tick shows at once, and a second one never undoes the first while it saves.
  const [tools, setTools] = useState(held);
  const tick = (tool: StoryToolId, on: boolean) => {
    const next = STORY_TOOLS.filter((one) => (one === tool ? on : tools.includes(one)));
    setTools(next);
    onTools(next);
  };
  return (
    <section data-story-stack="" data-story-ways="" aria-label={m.storyWays()}>
      <div>
        <h3>{m.storyWays()}</h3>
        <p data-story-hint="">{m.storyWaysHint()}</p>
      </div>
      <div data-story-way-list="">
        {STORY_TOOLS.map((tool) => (
          <label key={tool} data-story-way={tool}>
            <input
              type="checkbox"
              checked={tools.includes(tool)}
              onChange={(event) => tick(tool, event.target.checked)}
            />
            <span>
              <b>{WAYS[tool].way()}</b>
              <small>{WAYS[tool].about()}</small>
            </span>
          </label>
        ))}
      </div>
      <div>
        <Button variant="primary" data-story-ways-done="" onClick={() => onDone(tools)}>
          {m.storyDone()}
        </Button>
      </div>
    </section>
  );
}
