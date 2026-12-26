import type { AssetRecord } from "./records";

/**
 * What each license lets a game do (docs/game-assets.md, "License rules").
 * A closed table over the license id a record names: an id it does not know
 * is treated as no license, which never ships.
 */

export type LicenseRule = {
  /** Its full text travels with the game, in `art/LICENSES`. */
  text?: true;
  /** The author is credited. */
  credit?: true;
  /** The person says yes before it ships. */
  confirm?: string;
  /** It never ships. */
  blocked?: string;
};

/** Every id the command names in its help, in the order a crewmate should prefer them. */
export const LICENSE_IDS = [
  "CC0-1.0",
  "public-domain",
  "own-work",
  "MIT",
  "Apache-2.0",
  "OFL-1.1",
  "CC-BY-4.0",
  "CC-BY-SA-4.0",
  "tool-terms",
  "store-terms",
  "unknown",
] as const;

// i18n-exempt: the assets command's answers are read by a crewmate, in English
const SHARE_ALIKE = "changed versions must keep the same license, so ask the person first";

export function licenseRule(license: string): LicenseRule {
  const id = license.trim().toUpperCase();
  if (id === "CC0-1.0" || id === "PUBLIC-DOMAIN" || id === "OWN-WORK") return {};
  if (id === "MIT" || id === "APACHE-2.0" || id === "OFL-1.1") return { text: true };
  if (/-(NC|ND)(-|$)/.test(id))
    // i18n-exempt: the assets command's answers are read by a crewmate, in English
    return { blocked: `${license} does not allow a game to use or change it freely` };
  if (/^CC-BY-SA-\d\.\d$/.test(id)) return { text: true, credit: true, confirm: SHARE_ALIKE };
  if (/^CC-BY-\d\.\d$/.test(id)) return { text: true, credit: true };
  if (/^(L|A)?GPL-\d\.\d(-ONLY|-OR-LATER)?$/.test(id)) return { text: true, confirm: SHARE_ALIKE };
  if (id === "TOOL-TERMS" || id === "STORE-TERMS") return {};
  // i18n-exempt: the assets command's answers are read by a crewmate, in English
  return { blocked: `the license ${license} is not one this check knows, so it counts as none` };
}

/** Why a record's asset may not ship yet, one line each. */
export function licenseProblems(record: AssetRecord): string[] {
  const rule = licenseRule(record.license);
  if (rule.blocked) return [rule.blocked];
  const problems: string[] = [];
  const id = record.license.trim().toUpperCase();
  if (record.origin === "ai-generated") {
    if (!record.tool) problems.push("AI-made needs --tool, the tool or model that made it");
    if (id === "OWN-WORK")
      problems.push("AI-made is not own-work: use tool-terms with the tool's own terms");
  }
  // i18n-exempt: the assets command's answers are read by a crewmate, in English
  if (rule.credit && !record.credit) problems.push(`${record.license} needs a credit line`);
  if (rule.confirm && !record.person_confirmed)
    problems.push(`${record.license}: ${rule.confirm}, then set --person-confirmed`);
  if ((id === "TOOL-TERMS" || id === "STORE-TERMS") && !record.license_url)
    problems.push(`${record.license} needs --license-url, the terms it was made or bought under`);
  if (id === "TOOL-TERMS") {
    if (!record.tool && record.origin !== "ai-generated")
      problems.push("tool-terms needs --tool, the tool or model that made it");
    if (!record.plan_when_made)
      problems.push("tool-terms needs --plan, the plan it was made on: free, paid or local");
    else if (record.plan_when_made !== "paid" && !record.person_confirmed)
      problems.push(
        record.plan_when_made === "free"
          ? "made on a free plan, whose terms often bar selling the game: read them, ask the person, then set --person-confirmed, or make it again on a paid plan"
          : "made by a model on the person's own computer: ask them whether that model's license allows selling the game, then set --person-confirmed",
      );
  }
  return problems;
}
