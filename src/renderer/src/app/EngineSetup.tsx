import { type SetupStep, type SetupSystem, setupSteps } from "@shared/engineSetup";
import type { EngineHere } from "@shared/engines";
import * as m from "@shared/i18n/messages.generated";

type Buttons = {
  /** What the button that opens the makers' page says beside these steps. */
  get: string;
  /** What the button that looks again says. */
  again: string;
};

function words(step: SetupStep, engine: string, buttons: Buttons): string {
  switch (step.kind) {
    case "page":
      return m.playtestStepPage({ button: buttons.get });
    case "file":
      return m.playtestStepFile({ button: buttons.get, file: step.file });
    case "follow":
      return m.playtestStepFollow({ button: buttons.get });
    case "open":
      return m.playtestStepOpen();
    case "unpack":
      return m.playtestStepUnpack();
    case "allow":
      return m.playtestStepAllow();
    case "sign-in":
      return m.playtestStepSignIn({ program: step.program });
    case "press":
      return m.playtestStepPress({ program: step.program, path: step.path });
    case "command":
      return step.ubuntu
        ? m.playtestStepUbuntu({ command: step.command })
        : m.playtestStepCommand({ command: step.command });
    case "restart":
      return m.playtestStepRestart();
    case "choose":
      return m.playtestStepChoose({ button: m.playtestChooseFolder() });
    case "look":
      return m.playtestStepLook({ button: buttons.again });
    case "absent":
      return m.playtestStepAbsent({ engine });
  }
}

/**
 * Steps to install one thing, in order (docs/playtest.md, "Installing an
 * engine"). A folder on another computer cannot be picked from this one, so
 * there the last step says to do it at that computer.
 */
export function SetupSteps({
  id,
  name,
  steps,
  remote,
  buttons,
}: {
  id: string;
  name: string;
  steps: readonly SetupStep[];
  remote: boolean;
  buttons: Buttons;
}) {
  if (steps.length === 0) return null;
  const said = steps.map((step) =>
    step.kind === "choose" && remote
      ? m.playtestStepChooseThere({ button: m.playtestChooseFolder() })
      : words(step, name, buttons),
  );
  if (steps[0]?.kind === "absent")
    return (
      <p data-engine-setup={id} style={{ margin: 0 }}>
        {said[0]}
      </p>
    );
  return (
    <ol
      data-engine-setup={id}
      style={{
        margin: 0,
        listStyle: "decimal",
        paddingInlineStart: "var(--space-6)",
        display: "grid",
        gap: "var(--space-2)",
        maxWidth: "64ch",
        overflowWrap: "anywhere",
        userSelect: "text",
      }}
    >
      {said.map((text) => (
        <li key={text}>{text}</li>
      ))}
    </ol>
  );
}

/** How to install a missing engine, step by step. */
export function EngineSetup({
  engine,
  system,
  remote,
  buttons,
}: {
  engine: EngineHere;
  system: SetupSystem | null;
  remote: boolean;
  buttons: Buttons;
}) {
  const steps = setupSteps(engine.id, system);
  return (
    <SetupSteps id={engine.id} name={engine.name} steps={steps} remote={remote} buttons={buttons} />
  );
}
