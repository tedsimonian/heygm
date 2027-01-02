import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import type { CoreServices } from "../coreServices";
import { renameProject } from "./projectRename";

type ProjectHandlers = {
  [C in Extract<CoreInvokeChannel, `gm:projects:${string}`>]: (
    ...args: InvokeRequest<C>
  ) => Promise<InvokeResponse<C>> | InvokeResponse<C>;
};

/** The core dispatcher validates requests and authority before these calls. */
export function projectHandlers(
  services: Pick<
    CoreServices,
    "taskProtocol" | "repos" | "tasks" | "tagging" | "gm" | "personPlaces"
  >,
): ProjectHandlers {
  return {
    "gm:projects:list": () => services.taskProtocol.projectsRead(),
    "gm:projects:rename": (projectId, name) => renameProject(services, projectId, name),
    "gm:projects:tags": (change) => services.tasks.changeProjectTags(change),
    // Automatic tagging starts after the record opens; until then no check has counts.
    "gm:projects:tag-checks": (read) => services.tagging?.tagger.views(read) ?? [],
    "gm:projects:tag-check": (change) => {
      if (!services.tagging) throw new Error("HeyGM is still starting.");
      return services.tagging.tagger.change(change);
    },
    // The press, never the words, adds the note: the words are the person's own message.
    "gm:projects:suggest-tags": async ({ projectId, words }) => {
      if (!services.tagging) return { ok: false as const, refused: "starting" as const };
      const facts = services.tagging.tagger.suggestion(projectId);
      if (typeof facts === "string") return { ok: false as const, refused: facts };
      const personPlace = services.personPlaces.place();
      await services.gm.converse({
        text: words,
        personText: words.trim(),
        tagSuggestion: facts,
        ...(personPlace ? { personPlace } : {}),
      });
      return { ok: true as const };
    },
  };
}
