import { z } from "zod";
import { approvalModeSchema, studioActionsViewSchema } from "../approvalMode";
import { claudeStudioModeSchema } from "../claudeStudioMode";
import { appCostLimitViewSchema, costLimitSchema } from "../costLimit";
import { dictationSettingsSchema } from "../dictation";
import { hookFileTextSchema, hooksChangeSchema, hooksViewSchema } from "../hooks";
import { imageGenerationRowSchema, imageGenerationViewSchema } from "../imageGeneration";
import { listingsViewSchema } from "../listings";
import { managedPolicySchema } from "../managedPolicy";
import {
  outputReportAnswerSchema,
  outputReportPreviewSchema,
  outputReportRequestSchema,
  outputReportTargetSchema,
} from "../outputReport";
import { workedOwnThemeSchema } from "../ownColorThemes";
import {
  ownListChangeSchema,
  ownListJoinedSchema,
  ownListRemovalSchema,
  ownListSchema,
} from "../ownList";
import { paidJobLimitSchema } from "../paidJobs";
import { panelSettingNamesSchema } from "../panelSettingNames";
import { PLUGIN_TEXT_MAX } from "../pluginText";
import {
  appearanceSchema,
  layoutMoveSchema,
  layoutSchema,
  personalPanelsSchema,
  shellPreferencesSchema,
  studioGroupingSchema,
} from "../preferences";
import { projectPanelViewSchema } from "../projectPanels";
import { pluginAddAnswerSchema, runbookViewSchema } from "../runbooks";
import {
  phoneDiagnosticSchema,
  sharingAskAnswerSchema,
  sharingChannelSchema,
  sharingPreviewSchema,
  sharingViewSchema,
} from "../sharing";
import { settingsShowSchema } from "../showActions";
import { summaryPointSchema, summaryPointViewSchema } from "../summaryPoint";
import { tagCheckChangeSchema, tagCheckReadSchema, tagCheckViewSchema } from "../tagCheck";
import { tagSuggestionRequestSchema, tagSuggestionResultSchema } from "../tagSuggestion";
import { projectTagChangeResultSchema, projectTagChangeSchema } from "../tags";
import { projectViewSchema } from "../tasks";
import {
  usageConnectionSavedSchema,
  usageConnectionSaveSchema,
  usageConnectionViewSchema,
} from "../usageConnection";
import {
  searchServiceSchema,
  webSearchAddedSchema,
  webSearchRowSchema,
  webSearchViewSchema,
} from "../webSearch";
import { type ChannelDeclaration, okSchema } from "./common";
import { runbookFolderRequestSchema } from "./ownWindow";

/** Projects and the window's settings: look, layout, panels, sharing, dictation, runbooks and notifications. */
export const settingsChannels = {
  // The GM's computer's administrator policy, for Settings' rows Set
  // by your organization (docs/managed-policy.md); `gm:policy` pushes each change.
  "gm:policy:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: managedPolicySchema,
  },
  // How a Claude Code policy on the GM's computer sets the mode
  // Claude runs in, read when Settings opens (docs/harness-policies.md);
  // null when that computer's Claude settings cannot be read.
  "gm:claude-policy:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: claudeStudioModeSchema.nullable(),
  },
  "gm:projects:list": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(projectViewSchema),
  },
  // A project of several repositories takes a name of its own (an earlier task,
  // `project-repositories-settings.md`); a project of one is named with its
  // repository through `gm:repos:configure`.
  "gm:projects:rename": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string().min(1), z.string().trim().min(1)]),
    response: z.object({ id: z.string(), name: z.string(), was: z.string() }),
  },
  // A project's own tags (docs/task-tags.md, `project-tags.md`): add one,
  // edit its name or description, or remove it from every task. Settings
  // and the GM's `project-tags` line share it; a refusal throws
  // its words, and nothing is written.
  "gm:projects:tags": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([projectTagChangeSchema]),
    response: projectTagChangeResultSchema,
  },
  // Suggest tags (docs/task-tags.md, "Suggesting tags", `suggest-tags.md`):
  // a project with no tags asks the GM for some, with the person's
  // words as their own message and a typed note beside them. A refusal
  // answers its typed reason, and nothing is sent.
  "gm:projects:suggest-tags": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([tagSuggestionRequestSchema]),
    response: tagSuggestionResultSchema,
  },
  // Check existing tasks (docs/task-tags.md, `tag-check.md`): each project
  // with tags, or the one named with the tags to count for, as its Tags
  // group draws it. Settings and the GM's `project-tag-check` line
  // read it.
  "gm:projects:tag-checks": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([tagCheckReadSchema.optional()]),
    response: z.array(tagCheckViewSchema),
  },
  // Start or stop a project's check; a refusal throws its words.
  "gm:projects:tag-check": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([tagCheckChangeSchema]),
    response: tagCheckViewSchema,
  },
  // The person's presentation choices, held by the core so a fresh window
  // profile cannot forget them (src/shared/preferences.ts).
  // The GM's show-settings (docs/primitives/app-actions.md): the
  // person's window opens Settings on the section and item, as a panel's
  // point.openSettings does, and nothing is stored.
  "gm:settings:show": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([settingsShowSchema]),
    response: okSchema,
  },
  "gm:settings:appearance:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: appearanceSchema,
  },
  // The person's own color themes worked out, for a view that holds none of
  // the math, as the phone draws them under Yours (`own-themes-worked.md`).
  "gm:settings:own-themes:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.strictObject({ themes: z.array(workedOwnThemeSchema) }),
  },
  // The person's own styles and color themes, one list kept here and shown by
  // every window (`shared-own-list.md`; docs/themes.md, "Your own themes").
  "gm:settings:own-list:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: ownListSchema,
  },
  // Either half replaced whole: the GM's own-style and own-theme lines.
  "gm:settings:own-list:set": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([ownListChangeSchema]),
    response: ownListSchema,
  },
  // Remove in any window's Settings.
  "gm:settings:own-list:remove": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([ownListRemovalSchema]),
    response: ownListSchema,
  },
  // A computer's own list joining this one, once, on its first connect after the update.
  "gm:settings:own-list:join": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([ownListSchema]),
    response: ownListJoinedSchema,
  },
  "gm:settings:appearance:set": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([appearanceSchema]),
    response: appearanceSchema,
  },
  // The look's studio grouping alone (`studio-grouping`): a phone reads it at each
  // reach and keeps the first answer as its own choice when it has none, and an
  // older phone's Appearance reads and sets it (`studio-grouping-none`).
  "gm:settings:studio-grouping:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.strictObject({ grouping: studioGroupingSchema }),
  },
  "gm:settings:studio-grouping:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.strictObject({ grouping: studioGroupingSchema })]),
    response: z.strictObject({ grouping: studioGroupingSchema }),
  },
  // The settings a panel reads (`settings.current`, docs/primitives/live-reads.md):
  // each named line's panel value, by name, and never a line without one.
  "gm:settings:current": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([panelSettingNamesSchema]),
    response: z.record(z.string(), z.record(z.string(), z.unknown())),
  },
  "gm:settings:layout:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: layoutSchema,
  },
  "gm:settings:layout:set": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([layoutSchema, layoutMoveSchema.optional()]),
    response: layoutSchema,
  },
  // The host-owned switch over the person's own panels (talk-to-personalize
  // Step 5). Only the window writes it, and only `enabled`: the reason is
  // the core's - `person` here, `safe-mode` when a boot decides it.
  "gm:settings:panels:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.boolean()]),
    response: personalPanelsSchema,
  },
  // Every preference as ONE value, the `shell.preferences` read
  // (talk-to-personalize Step 1): what the host applies to the window on
  // the person's behalf, pushed whole on every write, whoever wrote it.
  "gm:shell:preferences": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: shellPreferencesSchema,
  },
  // The two switches (roadmap 1.4, `src/shared/sharing.ts`): what may leave
  // this machine for us. The window sets a switch, says the payload was
  // viewed, reads the payload, and answers the one-time ask; every write
  // pushes the whole view as `gm:sharing`.
  "gm:settings:sharing:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: sharingViewSchema,
  },
  "gm:settings:sharing:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([sharingChannelSchema, z.boolean()]),
    response: sharingViewSchema,
  },
  "gm:settings:sharing:viewed": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([sharingChannelSchema]),
    response: sharingViewSchema,
  },
  "gm:settings:sharing:preview": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: sharingPreviewSchema,
  },
  "gm:settings:sharing:ask": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([sharingAskAnswerSchema]),
    response: sharingViewSchema,
  },
  // A paired phone hands one of its usage events to its computer, which
  // sends it only while its own Diagnostics would (docs/sharing.md, "A
  // phone's events"). The answer says nothing of the switch.
  "gm:settings:sharing:phone": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([phoneDiagnosticSchema]),
    response: z.null(),
  },
  // A paired phone's Report sheet (docs/sharing.md, "A report of a model's
  // words"): the facts a report of a card or the GM's reply would
  // carry, read before the person sends it, and whether this computer can
  // send one now.
  "gm:settings:sharing:report-preview": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([outputReportTargetSchema]),
    response: outputReportPreviewSchema,
  },
  // The person pressed Send on a paired phone's Report sheet: the computer
  // sends the report once, whatever Diagnostics says, and answers how it went.
  "gm:settings:sharing:report": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([outputReportRequestSchema]),
    response: outputReportAnswerSchema,
  },
  "gm:settings:dictation:get": {
    effect: "read",
    surface: "core",
    reach: "home",
    request: z.tuple([]),
    response: dictationSettingsSchema,
  },
  "gm:settings:dictation:set": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([dictationSettingsSchema]),
    response: dictationSettingsSchema,
  },
  "gm:settings:runbooks:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(runbookViewSchema),
  },
  "gm:runbooks:files": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([runbookFolderRequestSchema]),
    response: z.array(z.string()),
  },
  "gm:runbooks:read": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([
      runbookFolderRequestSchema,
      z.string().min(1),
      z.number().int().nonnegative(),
    ]),
    response: z.strictObject({ data: z.string(), size: z.number().int().nonnegative() }),
  },
  "gm:settings:runbooks:copy": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string(), z.string(), z.string().min(1)]),
    response: z.array(runbookViewSchema),
  },
  "gm:settings:runbooks:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string(), z.boolean()]),
    response: z.array(runbookViewSchema),
  },
  /**
   * Applies a project runbook's waiting change at the commit Settings showed,
   * refused when the change moved since (docs/runbooks.md, "From a project").
   */
  "gm:settings:runbooks:apply": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string(), z.string()]),
    response: z.array(runbookViewSchema),
  },
  /** The panels repositories' own folders bring, by project (docs/project-files.md, "Panels"). */
  "gm:settings:project-panels:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(projectPanelViewSchema),
  },
  /**
   * A project panel's switch: off is a plain switch; on turns back on one
   * already added in its project, or puts up its add card.
   */
  "gm:settings:project-panels:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string(), z.boolean()]),
    response: z.array(projectPanelViewSchema),
  },
  /**
   * Applies a project panel's waiting change at the commit Settings showed,
   * or puts its add card up when the change asks for more.
   */
  "gm:settings:project-panels:apply": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string(), z.string()]),
    response: z.array(projectPanelViewSchema),
  },
  /**
   * Checks the skill or plugin at an address or folder the person typed and
   * puts up its add card, whose click alone adds it (docs/runbooks.md).
   */
  "gm:settings:runbooks:add": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string().max(PLUGIN_TEXT_MAX)]),
    response: pluginAddAnswerSchema,
  },
  /** Removes an added runbook, as the GM's install_plugin remove does (docs/runbooks.md). */
  "gm:settings:runbooks:remove": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string()]),
    response: z.array(runbookViewSchema),
  },
  /**
   * The public list of shared panels and runbooks as the home keeps it
   * (docs/personal-panels.md, "Adding a listed one"); true asks for it again
   * first, else it is asked for only when a day old.
   */
  "gm:settings:listings:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([z.boolean()]),
    response: listingsViewSchema,
  },
  /** Settings, General's Studio actions row (docs/managed-policy.md, "Approval modes"). */
  "gm:settings:studio-actions:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: studioActionsViewSchema,
  },
  "gm:settings:studio-actions:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([approvalModeSchema]),
    response: studioActionsViewSchema,
  },
  /**
   * Settings, General's Hooks row (docs/hooks.md): the switch, every hook
   * found with its state, and the hooks written in Settings.
   */
  "gm:settings:hooks:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: hooksViewSchema,
  },
  /** A file a listed hook names, by the hook's id and the file's fingerprint, for the person to read. */
  "gm:settings:hooks:file": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string().min(1).max(128), z.string().regex(/^[0-9a-f]{64}$/)]),
    response: hookFileTextSchema,
  },
  /** The person's change to the Hooks row, answered with the row as it stands after; a refused one says why. */
  "gm:settings:hooks:change": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([hooksChangeSchema]),
    response: hooksViewSchema,
  },
  "gm:settings:summary-point:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: summaryPointViewSchema,
  },
  "gm:settings:summary-point:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([summaryPointSchema]),
    response: summaryPointViewSchema,
  },
  /** The Web search list (docs/web-search.md): its rows and their switches. */
  "gm:settings:web-search:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: webSearchViewSchema,
  },
  "gm:settings:web-search:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([webSearchRowSchema, z.boolean()]),
    response: webSearchViewSchema,
  },
  /** The Image generation list (docs/image-generation.md): its rows and their switches. */
  "gm:settings:image-generation:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: imageGenerationViewSchema,
  },
  "gm:settings:image-generation:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([imageGenerationRowSchema, z.boolean()]),
    response: imageGenerationViewSchema,
  },
  /** When a paid art, sound or voice job asks first (docs/game-assets.md, "Paid jobs"). */
  "gm:settings:paid-job-limit:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: paidJobLimitSchema,
  },
  "gm:settings:paid-job-limit:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([paidJobLimitSchema]),
    response: paidJobLimitSchema,
  },
  /**
   * Adds a search service with the person's key, kept in Secrets and never
   * answered back (`web-search-services.md`).
   */
  "gm:settings:web-search:add": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([searchServiceSchema, z.string().max(4096)]),
    response: webSearchAddedSchema,
  },
  /** Removes an added search service and forgets its key. */
  "gm:settings:web-search:remove": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([searchServiceSchema]),
    response: webSearchViewSchema,
  },
  "gm:settings:personal-resources:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.boolean(),
  },
  "gm:settings:personal-resources:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.boolean()]),
    response: z.boolean(),
  },
  // The app's own cost limit for each task, and how many recent tasks it would have asked about (docs/usage.md, "The cost limit").
  "gm:settings:cost-limit:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: appCostLimitViewSchema,
  },
  "gm:settings:cost-limit:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([costLimitSchema]),
    response: appCostLimitViewSchema,
  },
  // The reporting connection the person adds, beside custom API connections (docs/usage-report.md, "The person's reporting connection").
  "gm:settings:usage-connection:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: usageConnectionViewSchema,
  },
  "gm:settings:usage-connection:save": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([usageConnectionSaveSchema]),
    response: usageConnectionSavedSchema,
  },
  "gm:settings:usage-connection:remove": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: usageConnectionViewSchema,
  },
  // A view of this Mac follows the switch for its own notifications (docs/view.md).
  "gm:settings:notifications:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.boolean(),
  },
  "gm:settings:notifications:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.boolean()]),
    response: z.boolean(),
  },
} as const satisfies Record<string, ChannelDeclaration>;
