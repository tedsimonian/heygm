import type { CoreInvokeChannel, InvokeRequest, InvokeResponse } from "@shared/ipc";
import { KNOWLEDGE_OFF } from "@shared/knowledge";
import type { CoreServices } from "../coreServices";
import { resolveDirectionUntil } from "../orchestrator/directionsUntilTask";

type KnowledgeHandlers = {
  [C in Extract<CoreInvokeChannel, `gm:knowledge:${string}`>]: (
    ...args: InvokeRequest<C>
  ) => Promise<InvokeResponse<C>> | InvokeResponse<C>;
};

/** The knowledge owner, where this build keeps knowledge; any other build refuses the read. */
function knowledgeOf(
  services: Pick<CoreServices, "knowledge">,
): NonNullable<CoreServices["knowledge"]> {
  if (!services.knowledge) throw new Error(KNOWLEDGE_OFF);
  return services.knowledge;
}

/** The core dispatcher validates requests and authority before these calls. */
export function knowledgeHandlers(
  services: Pick<CoreServices, "knowledge" | "tasks">,
): KnowledgeHandlers {
  return {
    // The Knowledge browser (docs/knowledge.md, "The browser") is available
    // in every build. Isolated callers without a service refuse each read
    // here, before anything opens the collection.
    "gm:knowledge:enabled": () => ({
      enabled: services.knowledge !== undefined,
      held: services.knowledge?.held() ?? false,
    }),
    "gm:knowledge:collections": () => knowledgeOf(services).window.collections(),
    "gm:knowledge:graph": (args) => knowledgeOf(services).window.graph(args),
    "gm:knowledge:concepts": (args) => knowledgeOf(services).window.concepts(args),
    "gm:knowledge:findings": (args) => knowledgeOf(services).window.findings(args),
    "gm:knowledge:entry": (args) => knowledgeOf(services).window.entry(args),
    "gm:knowledge:directions": (args = { scope: "all" }) =>
      knowledgeOf(services).directions.page(args),
    "gm:knowledge:direction": (args) => knowledgeOf(services).directions.read(args),
    "gm:knowledge:direction:set": (change) =>
      knowledgeOf(services).directions.change(resolveDirectionUntil(services.tasks, change)),
    "gm:knowledge:refs": (args) => knowledgeOf(services).window.refs(args),
    "gm:knowledge:uses": (args) => knowledgeOf(services).window.uses(args),
  };
}
