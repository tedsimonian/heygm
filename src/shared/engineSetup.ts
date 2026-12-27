import { ENGINES, type EngineId } from "./engines";

/**
 * How a person installs an engine the app did not find (docs/playtest.md,
 * "Installing an engine"). Each step is a kind the window says in the
 * person's language, with only the makers' own names filled in, so no agent
 * is needed. Every list ends with looking again: the check, never the
 * person's word, says whether it worked.
 */
export type SetupStep =
  /** Get the version for this computer from the makers' page. */
  | { kind: "page" }
  /** Get the download the page calls this. */
  | { kind: "file"; file: string }
  /** The page itself lists steps for each system. */
  | { kind: "follow" }
  | { kind: "open" }
  | { kind: "unpack" }
  /** Linux keeps a downloaded program from running until this. */
  | { kind: "allow" }
  | { kind: "sign-in"; program: string }
  | { kind: "press"; program: string; path: string }
  | { kind: "command"; command: string; ubuntu?: true }
  /** Linux reads the search path once, when the app starts (`src/core/hostEnv.ts`). */
  | { kind: "restart" }
  /** Unpacked where the person wanted, so only they know the folder. */
  | { kind: "choose" }
  | { kind: "look" }
  /** The makers have no version for this system. */
  | { kind: "absent" };

export type SetupSystem = "windows" | "linux";

const PAGE = { kind: "page" } as const;
const FOLLOW = { kind: "follow" } as const;
const OPEN = { kind: "open" } as const;
const UNPACK = { kind: "unpack" } as const;
const ALLOW = { kind: "allow" } as const;
const RESTART = { kind: "restart" } as const;
const CHOOSE = { kind: "choose" } as const;
const LOOK = { kind: "look" } as const;
const file = (name: string) => ({ kind: "file", file: name }) as const;

type Setup = Record<SetupSystem, readonly SetupStep[]>;

// i18n-exempt: the makers' own names for their files, menus and commands
const NODE: Setup = {
  windows: [file("Windows Installer (.msi)"), OPEN, LOOK],
  linux: [FOLLOW, RESTART, LOOK],
};
// i18n-exempt: the makers' own names for their files, menus and commands
const MONOGAME_TEMPLATES = {
  kind: "command",
  command: "dotnet new install MonoGame.Templates.CSharp",
} as const;

// i18n-exempt: the makers' own names for their files, menus and commands
const SETUPS: Partial<Record<EngineId, Setup>> = {
  godot: {
    windows: [file("Godot Engine"), UNPACK, CHOOSE],
    linux: [file("Godot Engine"), UNPACK, CHOOSE],
  },
  unity: {
    windows: [
      PAGE,
      OPEN,
      { kind: "sign-in", program: "Unity Hub" },
      { kind: "press", program: "Unity Hub", path: "Installs > Install Editor" },
      LOOK,
    ],
    linux: [
      FOLLOW,
      { kind: "sign-in", program: "Unity Hub" },
      { kind: "press", program: "Unity Hub", path: "Installs > Install Editor" },
      LOOK,
    ],
  },
  unreal: {
    windows: [
      file("Download Launcher"),
      OPEN,
      { kind: "sign-in", program: "Epic Games Launcher" },
      {
        kind: "press",
        program: "Epic Games Launcher",
        path: "Unreal Engine > Library > + > Install",
      },
      LOOK,
    ],
    linux: [PAGE, UNPACK, CHOOSE],
  },
  gamemaker: { windows: [PAGE, OPEN, LOOK], linux: [PAGE, OPEN, LOOK] },
  defold: { windows: [PAGE, UNPACK, CHOOSE], linux: [PAGE, UNPACK, CHOOSE] },
  gdevelop: { windows: [PAGE, OPEN, LOOK], linux: [PAGE, ALLOW, CHOOSE] },
  rpgmaker: { windows: [PAGE, OPEN, LOOK], linux: [{ kind: "absent" }] },
  renpy: {
    windows: [file("SDK 7z.exe"), OPEN, CHOOSE],
    linux: [file("SDK tar.bz2"), UNPACK, CHOOSE],
  },
  phaser: NODE,
  babylonjs: NODE,
  playcanvas: NODE,
  monogame: {
    windows: [file(".NET SDK"), OPEN, MONOGAME_TEMPLATES, LOOK],
    linux: [FOLLOW, MONOGAME_TEMPLATES, RESTART, LOOK],
  },
  love: {
    windows: [file("64-bit installer"), OPEN, LOOK],
    linux: [file("AppImage x86_64"), ALLOW, CHOOSE],
  },
  bevy: {
    windows: [file("rustup-init.exe"), OPEN, LOOK],
    linux: [
      FOLLOW,
      {
        kind: "command",
        ubuntu: true,
        command:
          "sudo apt-get install g++ pkg-config libx11-dev libasound2-dev libudev-dev libxkbcommon-x11-0 libwayland-dev libxkbcommon-dev",
      },
      RESTART,
      LOOK,
    ],
  },
};

/** The steps, in order; none for an engine that needs nothing or a system without a guide. */
export function setupSteps(id: EngineId, system: SetupSystem | null): readonly SetupStep[] {
  return (system && SETUPS[id]?.[system]) || [];
}

/** Google's own steps for each system, and the program that makes a virtual phone. */
export const ANDROID_PAGE = "https://developer.android.com/studio/install";
// i18n-exempt: the makers' own names for their menus
const MAKE_PHONE = {
  kind: "press",
  program: "Android Studio",
  path: "More Actions > Virtual Device Manager > Create Device",
} as const;

/** How to get the emulator an Android game is tested on; one without a phone only needs the phone. */
export function androidSteps(here: "missing" | "no-phone"): readonly SetupStep[] {
  return here === "missing" ? [FOLLOW, MAKE_PHONE, LOOK] : [MAKE_PHONE, LOOK];
}

/** The makers' download page for this system. */
export function setupPage(id: EngineId, system: SetupSystem | null): string {
  if (id === "unreal" && system === "linux") return "https://www.unrealengine.com/en-US/linux";
  return ENGINES.find((engine) => engine.id === id)?.page ?? "";
}
