import * as m from "@shared/i18n/messages.generated";
import type { StoryModelRef } from "@shared/story/types";
import { useEffect } from "react";
import { useModelNames } from "../app/useModelNames";
import { Button } from "../design";
import { openTaste } from "../story/openStory";
import { FIRSTMATE_SELECT_STYLE, firstmateModelKey, firstmateModelOptionLabel } from "./GeneralTab";
import { MissingModelNote, ModelGroups } from "./modelGroups";
import { SettingRow } from "./settingRows";
import { useSettingSave } from "./useSettingSave";

const keyOf = ({ provider, id }: StoryModelRef) => JSON.stringify([provider, id]);

/** Which connected model writes for the story (docs/story.md, "The writing model"). */
export function StoryWriterRow() {
  const save = useSettingSave(() => window.heygm.story.writer());
  useEffect(() => {
    void save.refresh();
  }, [save.refresh]);
  const nameOf = useModelNames();
  const view = save.value;
  const picked = view?.picked ?? null;
  const listed = view?.models.some((model) => picked && keyOf(model) === keyOf(picked));
  return (
    <SettingRow
      id="story-writer"
      error={save.error}
      title={m.storyWriterTitle()}
      description={m.storyWriterDescription()}
      control={
        <select
          aria-label={m.storyWriterTitle()}
          value={picked ? keyOf(picked) : ""}
          disabled={view === null || save.saving}
          onChange={(event) => {
            const model = view?.models.find((held) => keyOf(held) === event.target.value);
            const next = model ? { provider: model.provider, id: model.id } : null;
            void save.save(() =>
              window.heygm.story.setWriter(next).catch(() => {
                throw new Error(m.storyWriterSaveFailed());
              }),
            );
          }}
          style={FIRSTMATE_SELECT_STYLE}
        >
          <option value="">
            {!picked && view?.using
              ? m.storyWriterAutoNow({ model: view.using.name })
              : m.storyWriterAuto()}
          </option>
          {picked && !listed ? (
            <option value={keyOf(picked)}>{m.storyWriterGone({ model: picked.id })}</option>
          ) : null}
          <ModelGroups models={view?.models ?? []}>
            {(model) => (
              <option key={keyOf(model)} value={keyOf(model)}>
                {firstmateModelOptionLabel(
                  model,
                  new Map([[firstmateModelKey(model), nameOf(firstmateModelKey(model))]]),
                )}
              </option>
            )}
          </ModelGroups>
        </select>
      }
      below={
        <>
          <MissingModelNote />
          {/* Off until the list is here, so opening Settings at this row lands on the list and not on this. */}
          <Button
            variant="ghost"
            data-story-taste-open=""
            disabled={view === null}
            onClick={openTaste}
          >
            {m.storyTasteOpen()}
          </Button>
        </>
      }
    />
  );
}
