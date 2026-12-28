import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import type { CoreServices } from "../coreServices";
import type { StoryService } from "../story/storyService";

type StoryHandlers = {
  [C in Extract<CoreInvokeChannel, `inf:story:${string}`>]: (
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
    "inf:story:shelf": () => story().shelf(),
    "inf:story:book": (projectId) => story().book(projectId),
    "inf:story:outline:save": ({ projectId, outline, revision }) =>
      story().saveOutline(projectId, outline, revision),
    "inf:story:page:save": (save) => story().savePage(save),
    "inf:story:page:approve": ({ pageId, revision }) => story().approve(pageId, revision),
    "inf:story:page:remove": ({ pageId, removed }) => {
      story().setRemoved(pageId, removed);
      return { ok: true };
    },
    "inf:story:suggestion:answer": ({ suggestionId, use }) =>
      story().answerSuggestion(suggestionId, use),
    "inf:story:write": (ask, untitled) => story().write(ask, untitled),
    "inf:story:check": (pageId) => story().check(pageId),
    "inf:story:sort": (pageId) => story().sort(pageId),
    "inf:story:taste": (ask) => story().taste(ask),
    "inf:story:on-purpose": ({ projectId, said }) => {
      story().sayOnPurpose(projectId, said);
      return { ok: true };
    },
    "inf:story:writer:get": () => story().writer.view(),
    "inf:story:writer:set": (model) => {
      services.settings.setStoryWriter(model);
      return story().writer.view();
    },
  };
}
