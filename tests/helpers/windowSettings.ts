import type { Core } from "@core/index";
import type { DictationSettings } from "@shared/dictation";
import type { Appearance, Layout } from "@shared/preferences";
import type { UpdateStatus } from "@shared/update";
import { answerKeyReminders, answerWindowAsk } from "@shared/windowAnswer";
import { vi } from "vitest";

export type WindowSettings = {
  appearance: Appearance;
  followsCardView?: boolean;
  layout?: Layout;
  reminders?: boolean;
  dictation?: DictationSettings;
  editDictationAfterRead?: DictationSettings;
  typingMark?: boolean;
  update?: UpdateStatus;
  editsAfterRead?: (appearance: Appearance) => Appearance;
  layoutEditsAfterRead?: (layout: Layout) => Layout;
};

/** The add-window-target review requires the named window, not the core, to own the choices it answers with. */
export function playSettingsWindow(core: Core, deviceId: string, own: WindowSettings) {
  return vi
    .spyOn(core.services.workDevices, "liveToView")
    .mockImplementation((to, channel, payload, change, one) => {
      const supported =
        change === "window-asks" ||
        (own.followsCardView && change === "card-view-follows") ||
        (own.dictation && change === "window-dictation");
      if (to !== deviceId || channel !== "gm:view:ask" || !supported || !one) return false;
      void answerWindowAsk(
        payload,
        deviceId,
        async (asked, args) => {
          if (asked === "gm:settings:dictation:get" && own.dictation) {
            const read = own.dictation;
            if (own.editDictationAfterRead) {
              own.dictation = own.editDictationAfterRead;
              delete own.editDictationAfterRead;
            }
            return read;
          }
          if (asked === "gm:settings:dictation:set") {
            own.dictation = args[0] as DictationSettings;
            return own.dictation;
          }
          if (asked === "gm:voice:status") return { modelReady: false, firstUse: true };
          if (asked === "gm:voice:ensure-model") return { ok: true };
          if (asked === "gm:settings:appearance:get") return own.appearance;
          if (asked === "gm:settings:appearance:set") {
            own.appearance = args[0] as Appearance;
            return own.appearance;
          }
          if (asked === "gm:settings:layout:get" && own.layout) return own.layout;
          if (asked === "gm:settings:layout:set") {
            own.layout = args[0] as Layout;
            return own.layout;
          }
          if ((asked === "gm:update:check" || asked === "gm:update:status") && own.update)
            return own.update;
          return answerKeyReminders(
            {
              current: () => ({
                on: own.reminders ?? true,
                pressed: {},
                typingMark: own.typingMark,
              }),
              change: (next) => {
                if (typeof next === "boolean") own.reminders = next;
                else own.typingMark = next.typingMark;
                return { on: own.reminders ?? true, pressed: {}, typingMark: own.typingMark };
              },
            },
            asked,
            args,
          );
        },
        (id, answer) =>
          core.dispatch("gm:view:answer", [id, answer], { kind: "person", view: deviceId }),
      ).then(() => {
        // A local edit must land after the first read but before the GM's write.
        if (own.editsAfterRead) {
          own.appearance = own.editsAfterRead(own.appearance);
          own.editsAfterRead = undefined;
        }
        if (own.layoutEditsAfterRead && own.layout) {
          own.layout = own.layoutEditsAfterRead(own.layout);
          own.layoutEditsAfterRead = undefined;
        }
      });
      return true;
    });
}
