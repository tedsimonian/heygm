import {
  type ApprovalMode,
  allowedApprovalModes,
  type StudioActionsView,
  studioApprovalMode,
} from "@shared/approvalMode";
import type { HooksChange } from "@shared/hooks";
import * as m from "@shared/i18n/messages.generated";
import type { ImageGenerationRow } from "@shared/imageGeneration";
import { PolicyLocked } from "@shared/managedPolicy";
import type { PaidJobLimit } from "@shared/paidJobs";
import { projectPanelItemOf } from "@shared/projectPanels";
import { projectRunbookOf } from "@shared/runbooks";
import type { SummaryPoint, SummaryPointView } from "@shared/summaryPoint";
import {
  type SearchService,
  WEB_SEARCH_PLAN_PROVIDERS,
  type WebSearchAdded,
  type WebSearchRow,
  type WebSearchView,
  webSearchView,
} from "@shared/webSearch";
import type { CoreServices } from "./coreServices";
import { priceSteps } from "./models/priceSteps";
import { modelLookup } from "./pi/modelRuntime";

/**
 * Settings' channels that only hand their arguments to one service and emit
 * nothing of their own: the runbook switches and an added runbook's Remove
 * (docs/runbooks.md), whose feed line the installer says, the personal-resource
 * switch, which sends the home's set to its computers when it turns on, and
 * the app's cost limit (docs/usage.md, "The cost limit"), the reporting
 * connection (docs/usage-report.md), the Studio actions pick
 * (docs/managed-policy.md, "Approval modes"), where long conversations summarize,
 * the Web search list's switches (docs/web-search.md) and the Image
 * generation list's switches (docs/image-generation.md). The dispatcher
 * spreads them into its table, so it stays under the size check's ceiling.
 */
export function plainSettingsChannels(
  services: Pick<
    CoreServices,
    | "runbooks"
    | "removeRunbook"
    | "addPlugin"
    | "projectFiles"
    | "projectPanels"
    | "costLimit"
    | "settings"
    | "usage"
    | "auth"
    | "availableModels"
    | "slots"
    | "vault"
    | "deviceSignIns"
    | "webSearchKeys"
    | "images"
    | "policy"
    | "hooks"
  > &
    Partial<Pick<CoreServices, "placed" | "policy">>,
) {
  // The GM's computer's policy turns Global instructions and skills
  // off whatever the saved switch says (docs/managed-policy.md).
  const personalOff = () => services.policy?.current().effective.disablePersonalResources === true;
  return {
    "gm:settings:runbooks:get": () => services.runbooks.list(),
    "gm:settings:runbooks:copy": (id: string, copyId: string, name: string) =>
      services.runbooks.copy(id, copyId, name),
    "gm:settings:runbooks:set": (id: string, enabled: boolean) =>
      services.runbooks.set(id, enabled),
    "gm:settings:runbooks:apply": async (id: string, commit: string) => {
      const named = projectRunbookOf(id);
      if (!named) throw new Error("This runbook is not available.");
      await services.projectFiles.applyRunbook(named.repoId, id, commit);
      return services.runbooks.list();
    },
    "gm:settings:project-panels:get": () =>
      services.projectPanels.views(services.runbooks.projectsAllowed()),
    "gm:settings:project-panels:set": (id: string, enabled: boolean) => {
      services.projectPanels.set(id, enabled);
      return services.projectPanels.views(services.runbooks.projectsAllowed());
    },
    "gm:settings:project-panels:apply": async (id: string, commit: string) => {
      const named = projectPanelItemOf(id);
      if (!named) throw new Error("This panel is not available.");
      await services.projectFiles.applyPanel(named.repoId, id, commit);
      return services.projectPanels.views(services.runbooks.projectsAllowed());
    },
    "gm:settings:runbooks:add": (typed: string) => services.addPlugin(typed),
    // The same removal as the GM's, by the installer's queue (docs/runbooks.md, "Adding and removing").
    "gm:settings:runbooks:remove": async (id: string) => {
      await services.removeRunbook(id);
      return services.runbooks.list();
    },
    "gm:settings:personal-resources:get": () =>
      !personalOff() && services.settings.getPersonalResourcesEnabled(),
    "gm:settings:personal-resources:set": (enabled: boolean) => {
      if (enabled && personalOff())
        throw new PolicyLocked(
          "disablePersonalResources",
          m.settingsPersonalResourcesPolicyRefused(),
        );
      services.settings.setPersonalResourcesEnabled(enabled);
      // Turned on, the home's set goes to each computer in reach at once.
      if (enabled) void services.placed?.bringPersonal?.();
      return !personalOff() && services.settings.getPersonalResourcesEnabled();
    },
    "gm:settings:cost-limit:get": () => services.costLimit.view(),
    "gm:settings:cost-limit:set": (limit: Parameters<CoreServices["costLimit"]["set"]>[0]) =>
      services.costLimit.set(limit),
    "gm:settings:usage-connection:get": () => services.usage.connection.view(),
    "gm:settings:usage-connection:save": (
      input: Parameters<CoreServices["usage"]["connection"]["save"]>[0],
    ) => services.usage.connection.save(input),
    "gm:settings:usage-connection:remove": () => services.usage.connection.remove(),
    "gm:settings:studio-actions:get": () => studioActionsView(services),
    "gm:settings:studio-actions:set": (pick: ApprovalMode) => {
      // A pick the home's policy forbids is refused with the organization's
      // reason; one it later forbids is kept and the studio runs the nearest
      // allowed mode (`studioApprovalMode`).
      if (!allowedApprovalModes(services.policy.current().effective).includes(pick))
        throw new PolicyLocked("allowedApprovalModes");
      services.settings.setStudioApprovalMode(pick);
      return studioActionsView(services);
    },
    "gm:settings:hooks:get": () => services.hooks.view(),
    "gm:settings:hooks:change": (change: HooksChange) => services.hooks.change(change),
    "gm:settings:hooks:file": (id: string, sha256: string) => services.hooks.file(id, sha256),
    "gm:settings:summary-point:get": () => summaryPointView(services),
    "gm:settings:summary-point:set": (point: SummaryPoint) => {
      services.settings.setSummaryPoint(point);
      return summaryPointView(services);
    },
    "gm:settings:web-search:get": () => webSearchSettingsView(services),
    "gm:settings:web-search:set": (row: WebSearchRow, allowed: boolean) => {
      services.settings.setWebSearchRow(row, allowed);
      return webSearchSettingsView(services);
    },
    "gm:settings:paid-job-limit:get": () => services.settings.getPaidJobLimit(),
    "gm:settings:paid-job-limit:set": (limit: PaidJobLimit) => {
      services.settings.setPaidJobLimit(limit);
      return services.settings.getPaidJobLimit();
    },
    "gm:settings:image-generation:get": () => services.images.view(),
    "gm:settings:image-generation:set": (row: ImageGenerationRow, allowed: boolean) => {
      services.settings.setImageGenerationRow(row, allowed);
      return services.images.view();
    },
    "gm:settings:web-search:add": async (
      service: SearchService,
      key: string,
    ): Promise<WebSearchAdded> => {
      const added = await services.webSearchKeys.add(service, key);
      return added.added ? { added: true, view: webSearchSettingsView(services) } : added;
    },
    "gm:settings:web-search:remove": async (service: SearchService) => {
      await services.webSearchKeys.remove(service);
      return webSearchSettingsView(services);
    },
  };
}

/** The Studio actions row's view, under the GM's computer's own policy. */
function studioActionsView(services: Pick<CoreServices, "settings" | "policy">): StudioActionsView {
  const pick = services.settings.getStudioApprovalMode();
  const allowed = allowedApprovalModes(services.policy.current().effective);
  return { pick, allowed, mode: studioApprovalMode(pick, allowed) };
}

/**
 * The summary point row's view: the saved choice, and the price step of each
 * model on the person's accounts, read from the catalog's prices.
 */
function summaryPointView(
  services: Pick<CoreServices, "settings" | "auth" | "availableModels" | "slots">,
): SummaryPointView {
  return {
    point: services.settings.getSummaryPoint(),
    steps: priceSteps(
      services.availableModels(),
      modelLookup(services.auth.modelRuntime),
      (model) => services.slots.nameOf(model),
    ),
  };
}

/**
 * The Web search list as Settings draws it: a plan row while this home or a
 * computer that runs work holds an enabled account of its provider, since a
 * helper there searches with that computer's own account; Exa Free always.
 */
export function webSearchSettingsView(
  services: Pick<CoreServices, "settings" | "vault" | "deviceSignIns" | "webSearchKeys">,
): WebSearchView {
  const there = services.deviceSignIns.view().flatMap((device) => device.signIns?.accounts ?? []);
  const keys = services.settings.getWebSearchKeys();
  return webSearchView(
    services.settings.getWebSearch(),
    (row) =>
      [...services.vault.list(WEB_SEARCH_PLAN_PROVIDERS[row]), ...there].some(
        (account) => account.enabled && account.providerId === WEB_SEARCH_PLAN_PROVIDERS[row],
      ),
    {
      refused: (service) => keys.some((each) => each.service === service && each.refused),
      canKeep: services.webSearchKeys.canKeep(),
    },
  );
}
