import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import type { CoreServices } from "../coreServices";
import type { StoryService } from "../story/storyService";

type StoryHandlers = {
  [C in Extract<CoreInvokeChannel, `gm:story:${string}`>]: (
    ...args: InvokeRequest<C>
  ) => Promise<InvokeResponse<C>> | InvokeResponse<C>;
};

/** The core dispatcher validates requests and authority before these calls. */
export function storyHandlers(services: Pick<CoreServices, "story" | "settings">): StoryHandlers {
  const story = (): StoryService => {
    // i18n-exempt: only a caller built without the service meets this
    if (!services.story) throw new Error("no story service");
    return services.story;
  };
  return {
    "gm:story:shelf": () => story().shelf(),
    "gm:story:book": (projectId) => story().book(projectId),
    "gm:story:outline:save": ({ projectId, outline, revision }) =>
      story().saveOutline(projectId, outline, revision),
    "gm:story:page:save": (save) => story().savePage(save),
    "gm:story:page:approve": ({ pageId, revision }) => story().approve(pageId, revision),
    "gm:story:pages:build": (build) => story().build(build),
    "gm:story:page:remove": ({ pageId, removed }) => {
      story().setRemoved(pageId, removed);
      return { ok: true };
    },
    "gm:story:suggestion:answer": ({ suggestionId, use }) =>
      story().answerSuggestion(suggestionId, use),
    "gm:story:write": (ask, untitled) => story().write(ask, untitled),
    "gm:story:check": (pageId) => story().check(pageId),
    "gm:story:sort": (pageId) => story().sort(pageId),
    "gm:story:taste": (ask) => story().taste(ask),
    "gm:story:on-purpose": ({ projectId, said }) => {
      story().sayOnPurpose(projectId, said);
      return { ok: true };
    },
    "gm:story:writer:get": () => story().writer.view(),
    "gm:story:writer:set": (model) => {
      services.settings.setStoryWriter(model);
      return story().writer.view();
    },
  };
}
