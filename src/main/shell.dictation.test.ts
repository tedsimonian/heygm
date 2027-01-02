import { dictationKeySchema } from "@shared/dictation";
import { invokeContract } from "@shared/ipc";
import { describe, expect, it, vi } from "vitest";
import { deferred } from "../../tests/helpers/deferred";
import { scratchDir } from "../../tests/helpers/scratchDirs";
import { otherMac, stopEachTest } from "../../tests/helpers/shellStandIns";
import { viewShell as shell } from "../../tests/helpers/viewShell";
import { VoiceModelService } from "./voice/voiceModelService";

stopEachTest();

describe("dictation in a view of another computer", () => {
  // A named window answers locally, before a large download can outlast the answer wait (docs/view.md).
  it("answers the GM’s dictation requests on this computer without awaiting the weights", async () => {
    const pro = await otherMac();
    const release = deferred<void>();
    const started = vi.fn(async () => {
      await release.promise;
      return new Response("local weight");
    });
    const voice = new VoiceModelService(scratchDir("window-weights-"), { fetchImpl: started });
    const air = shell(undefined, undefined, {
      speech: { userData: scratchDir("window-choice-"), key: "AltRight", packaged: true, voice },
    });
    await air.shell.start();
    await air.shell.join(await pro.link());
    await air.until(() => air.view().contact === "in-reach");
    const device = pro.pairing.list()[0]?.id ?? "";
    const ask = async (channel: Parameters<typeof pro.askWindow>[2], args: unknown[] = []) => {
      const id = `request-${pro.windowAnswers.length}`;
      expect(pro.askWindow(id, device, channel, args)).toBe(true);
      await air.until(() => pro.windowAnswers.some((a) => a.id === id));
      return pro.windowAnswers.at(-1)?.answer;
    };
    const off = { enabled: false, key: "ControlRight" };
    expect(await ask("gm:settings:dictation:set", [off])).toEqual({ ok: true, result: off });
    expect(air.shell.dictationEnabled()).toBe(false);
    // The broadcast that ends a stuck voice helper hears a change no window asked for (#1686).
    expect(air.pushes.filter((p) => p.channel === "gm:settings:dictation").at(-1)?.payload).toEqual(
      off,
    );
    expect(await ask("gm:settings:dictation:get")).toEqual({ ok: true, result: off });
    try {
      expect(await ask("gm:voice:ensure-model")).toEqual({ ok: true, result: { ok: true } });
      await air.until(() => started.mock.calls.length > 0);
      expect(await ask("gm:voice:status")).toMatchObject({
        ok: true,
        result: { modelReady: false },
      });
    } finally {
      release.resolve();
    }
    await air.until(() =>
      air.pushes.some(
        (p) =>
          p.channel === "gm:voice:progress" && (p.payload as { fraction: number }).fraction === 1,
      ),
    );
    expect(await ask("gm:voice:status")).toMatchObject({ ok: true, result: { modelReady: true } });
    expect(
      pro.asked.some((c) => c.startsWith("gm:voice:") || c.startsWith("gm:settings:dictation:")),
    ).toBe(false);
  });

  // The approved dictation plan: a window must use the speaking computer for every key and switch choice.
  it("keeps every dictation choice, microphone check and model operation on the controlling computer", async () => {
    const pro = await otherMac();
    const model = new VoiceModelService(scratchDir("speech-model-"), {
      fetchImpl: async () => new Response("stand-in model file"),
    });
    const speech = {
      userData: scratchDir("dictation-view-"),
      key: "AltRight" as const,
      packaged: true,
      voice: model,
    };
    const air = shell(undefined, undefined, { speech });
    await air.shell.start();
    await air.shell.join(await pro.link());
    await air.until(() => air.view().contact === "in-reach");
    for (const enabled of [false, true]) {
      for (const key of dictationKeySchema.options) {
        const choice = { enabled, key };
        await air.shell.dispatch("gm:settings:dictation:set", [choice]);
        expect(air.shell.dictationEnabled()).toBe(enabled);
        expect(await air.shell.dispatch("gm:settings:dictation:get", [])).toEqual(choice);
        expect(
          air.pushes.filter((p) => p.channel === "gm:settings:dictation").at(-1)?.payload,
        ).toEqual(choice);
        await air.shell.dispatch("gm:voice:primed", []);
        expect(await air.shell.dispatch("gm:voice:status", [])).toEqual({
          modelReady: false,
          firstUse: !enabled,
        });
      }
    }
    await air.shell.dispatch("gm:voice:ensure-model", []);
    expect(await model.modelReady()).toBe(true);
    expect(
      air.pushes.filter((p) => p.channel === "gm:voice:progress").at(-1)?.payload,
    ).toMatchObject({ fraction: 1 });
    await air.shell.dispose();
    const reopened = shell(air.joined.folder(), undefined, { speech });
    await reopened.shell.start();
    expect(await reopened.shell.dispatch("gm:voice:status", [])).toEqual({
      modelReady: true,
      firstUse: false,
    });
    expect(await reopened.shell.dispatch("gm:settings:dictation:get", [])).toEqual({
      enabled: true,
      key: dictationKeySchema.options.at(-1),
    });
    expect(
      pro.asked.filter((c) => c.startsWith("gm:voice:") || c.startsWith("gm:settings:dictation:")),
    ).toEqual([]);
    // The recording itself has no connection dispatch, not even through the local door.
    for (const name of ["gm:voice:recognizer", "gm:voice:warm-up", "gm:voice:transcribe"] as const)
      expect(invokeContract[name].surface, name).toBe("host");
  });
});
