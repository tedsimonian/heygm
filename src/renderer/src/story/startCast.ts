import * as m from "@shared/i18n/messages.generated";
import { emptyContent, type StoryCast, type StoryContent } from "@shared/story/types";

/** A small town to begin with, in the window's language: three parts, three rules and a few names. */
export function startCast(): StoryContent {
  const id = () => crypto.randomUUID();
  const part = (name: string, choices: readonly (readonly [string, number])[]) => ({
    id: id(),
    name,
    choices: choices.map(([text, often]) => ({ id: id(), text, often })),
  });
  const home = part(m.storyCastHome(), [
    [m.storyCastHomeMine(), 50],
    [m.storyCastHomeHill(), 50],
  ]);
  const job = part(m.storyCastJob(), [
    [m.storyCastJobMiner(), 40],
    [m.storyCastJobRopes(), 40],
    [m.storyCastJobMedic(), 20],
  ]);
  const secret = part(m.storyCastHides(), [
    [m.storyCastHidesNothing(), 60],
    [m.storyCastHidesReading(), 30],
    [m.storyCastHidesWell(), 10],
  ]);
  const rule = (kind: StoryCast["rules"][number]["kind"], a = "", b = "") => ({
    id: id(),
    kind,
    a,
    b,
    on: true,
  });
  return {
    ...emptyContent("cast", m.storyCastTown()),
    cast: {
      say: m.storyCastSay({
        job: `{${job.name}}`,
        home: `{${home.name}}`,
        secret: `{${secret.name}}`,
      }),
      // i18n-exempt: invented names, which are the same in every language
      names: ["Brin", "Pike", "Ines", "Tam", "Odo", "Sela", "Wren", "Hob", "Marl", "Juna"],
      parts: [home, job, secret],
      rules: [
        rule("with", job.choices[0]?.id, home.choices[0]?.id),
        rule("with", job.choices[1]?.id, home.choices[1]?.id),
        rule("once", secret.choices[2]?.id),
      ],
      kept: [],
    },
  };
}
