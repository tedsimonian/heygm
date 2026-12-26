#!/usr/bin/env node
/**
 * Reads the look the app wears against the app's own rules for a color theme
 * (`FLOORS` and `APART` in src/shared/colorThemes.ts): words a person can read,
 * and done, working and error told apart. Ends with 1 when a rule is missed.
 *
 *   node rebrand/check-look.mjs
 */
import { openModuleRunner } from "../scripts/moduleRunner.ts";

const modules = await openModuleRunner();
try {
  const { APART, colorDistance, contrast, FLOORS, shippedTokens } = await modules.import("/src/shared/colorThemes.ts");
  let missed = 0;
  for (const base of ["dark", "light"]) {
    const color = shippedTokens(base);
    const rule = (words, value, least) => {
      if (value >= least) return;
      missed += 1;
      console.log(`${base}: ${words} is ${value.toFixed(2)}, and needs ${least}`);
    };
    const worst = color[base === "dark" ? "--bg-3" : "--bg-0"];
    rule("contrast of main words", contrast(color["--fg-1"], worst), FLOORS.text);
    rule("contrast of quiet words", contrast(color["--fg-2"], worst), FLOORS.quietText);
    rule("contrast of faint words", contrast(color["--fg-3"], worst), FLOORS.faintText);
    for (const name of ["--accent", "--hot", "--danger", "--captain"])
      rule(`contrast of ${name} on a card`, contrast(color[name], color["--bg-2"]), FLOORS.state);
    for (const fill of ["--accent", "--accent-hover"])
      rule(`contrast of button words on ${fill}`, contrast(color["--on-accent"], color[fill]), FLOORS.onAccent);
    rule("distance of done and working", colorDistance(color["--accent"], color["--hot"]), APART.accentHot);
    rule("distance of done and error", colorDistance(color["--accent"], color["--danger"]), APART.accentDanger);
    rule("distance of working and error", colorDistance(color["--hot"], color["--danger"]), APART.hotDanger);
    rule("distance of an idle and a working character", colorDistance(color["--wire-accent"], color["--wire-hot"]), APART.accentHot);
  }
  if (missed === 0) console.log("The look keeps every color rule, dark and light.");
  process.exitCode = missed === 0 ? 0 : 1;
} finally {
  await modules.close();
}
