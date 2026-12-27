import { readFileSync } from "node:fs";
import { crewSectionsOf, type RunbookManifest, type RunbookTool } from "@shared/runbooks";
import { skillWords } from "../plugins/borrowedPlugin";
import { skillFolders } from "../session/projectResources";
import { runbookPath } from "./runbookFiles";

/** What a runbook adds to the crew, for its add card (docs/runbooks.md, "Adding and removing"). */
export type RunbookBrings = {
  skills: string[];
  /** Those of its skills the crew already has one of by that name, which is the one served. */
  already: string[];
  programs: string[];
  tools: RunbookTool[];
  /**
   * About how many tokens each crew conversation reads at its start because
   * of it: its crew sections, and each skill's name and description. A
   * skill's own text is read only when a task needs it.
   */
  tokens: number;
};

/** Four characters to a token, the usual estimate for English; the count is rounded up to tens. */
const CHARACTERS_PER_TOKEN = 4;

export function runbookBrings(
  root: string,
  manifest: RunbookManifest,
  served: ReadonlySet<string>,
): RunbookBrings {
  const skills = manifest.skills ? skillFolders([runbookPath(root, manifest.skills)]) : [];
  let characters = 0;
  for (const { name, dir } of skills.filter((skill) => !served.has(skill.name)))
    characters +=
      name.length + (skillWords(readFileSync(`${dir}/SKILL.md`, "utf8"))?.description.length ?? 0);
  for (const { file } of crewSectionsOf(manifest))
    characters += readFileSync(runbookPath(root, file), "utf8").length;
  return {
    skills: skills.map(({ name }) => name),
    already: skills.map(({ name }) => name).filter((name) => served.has(name)),
    programs: manifest.programs ?? [],
    tools: manifest.tools ?? [],
    tokens: Math.ceil(characters / CHARACTERS_PER_TOKEN / 10) * 10,
  };
}
