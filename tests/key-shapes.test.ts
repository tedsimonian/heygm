import { describe, expect, it } from "vitest";
import { keyShapesIn, SHORTEST_KEY, STARTS } from "../scripts/key-shapes";

/**
 * The check that keeps key-shaped text out of the repository (docs/testing.md,
 * "A made-up key"). `pnpm check` runs it over the tree; here, what it finds.
 */
const BODY = "Ab1Cd2Ef3Gh4Ij5Kl6Mn7Op8Qr9St0Uv1Wx";
const HEX = "0a1b2c3d4e5f60718293a4b5";
const UPPER = "ABCDEFGH12345678";

/** One made-up key in each format, as a file would hold it. */
const SAMPLES: Record<string, string> = {
  anthropic: ["sk-ant-api03", BODY].join("-"),
  openai: ["sk-proj", BODY].join("-"),
  xai: ["xai", BODY].join("-"),
  github: ["ghp", BODY].join("_"),
  githubPat: ["github_pat", BODY].join("_"),
  gitlab: ["glpat", BODY].join("-"),
  atlassian: ["ATATT", BODY].join(""),
  privateKey: ["-----BEGIN PRIVATE", `KEY-----\n${BODY}\n-----END PRIVATE KEY-----`].join(" "),
  awsKeyId: ["AKIA", UPPER].join(""),
  slack: ["xoxb", BODY].join("-"),
  googleClientSecret: ["GOCSPX", BODY].join("-"),
  googleApiKey: ["AIza", BODY].join(""),
  discordWebhook: ["https://discord.com/api", "webhooks/123456", BODY].join("/"),
  elevenLabs: ["sk", HEX].join("_"),
  gameTools: ["tsk", BODY].join("_"),
  gitlabOther: ["glrt", BODY].join("-"),
  googleAccess: ["ya29", BODY].join("."),
  groq: ["gsk", BODY].join("_"),
  huggingFace: ["hf", BODY].join("_"),
  jsonWebToken: ["eyJhbGciOiJIUzI1NiJ9", BODY, BODY].join("."),
  linear: ["lin_api", BODY].join("_"),
  npm: ["npm", BODY].join("_"),
  sendGrid: ["SG", BODY, BODY].join("."),
  slackApp: ["xapp", BODY].join("-"),
  slackWebhook: ["https://hooks.slack.com", "services", `T${UPPER}`, `B${UPPER}`, BODY].join("/"),
  stripe: ["sk_live", BODY].join("_"),
  webhookSecret: ["whsec", BODY].join("_"),
};

/** What the check says of one file: git names it by its start, then each format reads it. */
const read = (text: string) => (new RegExp(STARTS).test(text) ? keyShapesIn(text) : []);

describe("the check for text shaped like a key", () => {
  it.each(Object.entries(SAMPLES))("finds a %s key, by its line", (format, key) => {
    expect(read(`first line\nconst KEY = "${key}";\n`)).toEqual([{ line: 2, format }]);
  });

  it("finds a key right after a line break written in code", () => {
    expect(read(`{"out":"done\\n${SAMPLES.github}"}`)).toEqual([{ line: 1, format: "github" }]);
  });

  it("passes a key joined from parts, a short name with a key's prefix, and ordinary words", () => {
    for (const text of [
      `const KEY = ["ghp", "${BODY}"].join("_");\nconst OTHER = ["sk-ant", "${BODY}"].join("-");\n`,
      'const A = "ghp_example";\nconst B = value.startsWith("sk-ant-oat01-");\n',
      "A risk-free task-first copy, a desk-lamp and one webhook.\n",
    ])
      expect(keyShapesIn(text), text).toEqual([]);
  });

  it("holds the shortest key it refuses", () => {
    const key = (length: number) => ["ghp", BODY].join("_").slice(0, length);
    expect(read(key(SHORTEST_KEY))).toEqual([{ line: 1, format: "github" }]);
    expect(read(key(SHORTEST_KEY - 1))).toEqual([]);
  });
});
