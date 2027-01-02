import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { renderAnswerShapeSection, renderBasisSection } from "../orchestrator/intentBrief";
import { SEQUENCES_SEED } from "../personal/sequencesSkill";
import {
  ANSWER_CARD_AUTHORING,
  ANSWER_HANDOFF,
  BASIS_HANDOFF,
  CARD_AUTHORING,
  CARD_MECHANICS,
  CARD_REPLY,
  CLAUDE_TOOL_DESCRIPTION_CAP,
  cardAuthoringSentences,
  cardMechanicsSentences,
  cardReplySentences,
  GM_CARD_AUTHORING,
  GM_EMIT_CARD_DESCRIPTION,
  GM_HANDOFF,
  HANDOFF,
  HELPER_CARD_AUTHORING,
  HELPER_EMIT_CARD_DESCRIPTION,
  HELPER_HANDOFF,
  handoffSentences,
} from "../prompts/cardContract";
import { DELIVERY_GUIDE, FOLLOW_UPS_GUIDE, GM_GUIDES } from "../prompts/gmGuides";
import wording from "../prompts/wording.generated.json";
import { AFTER_MERGE_STORY_RULE, PREPARE_CHANGE_STORY_DESCRIPTION } from "./forgeTools";
import { HELPER_TOOLS } from "./helperTaskTools";
import { buildGmSystemPrompt, buildHelperSystemPrompt, GM_PROMPT_CORE } from "./piResources";
import { createTaskTools } from "./taskTools";

/**
 * What reaches every agent from one home: the card contract and the
 * plan-to-build handoff, each served once per persona and restated nowhere
 * else, the helper tool spec held against the personas, and the rules a
 * helper and the GM both act on. The GM's own prompt is
 * held in piResources.gm.test.ts, the helper's in
 * piResources.helper.test.ts.
 */
describe("continuation instructions served at the seven moments", () => {
  it("serves spawn, filing, completion, report triage and wrong-card steer in their existing channels", () => {
    // An earlier task pointed delivery at the filing tool, which owns the full
    // continuation rule; an earlier task dropped the pointer, so the tool alone says
    // it, and emit_card alone says that no intermediate card merges. An earlier task
    // moved the rest of the work onto the story's after-merge steps, which
    // the merge files, so the filing tool points there instead.
    expect(buildHelperSystemPrompt()).not.toContain("follow file_followup's Continue rule");
    expect(HELPER_TOOLS.find((tool) => tool.name === "file_followup")?.description).toContain(
      "Work needing your merge first goes in your story's afterMerge instead.",
    );
    expect(buildHelperSystemPrompt()).not.toContain("No intermediate card of yours");
    expect(HELPER_EMIT_CARD_DESCRIPTION).toContain(
      "No merge or settle effects on intermediate questions",
    );
    // The merge card draws the story's after-merge steps, so the card tool no
    // longer asks the body to name them; the story tool says so instead.
    expect(HELPER_EMIT_CARD_DESCRIPTION).not.toContain("name it in the body");
    expect(PREPARE_CHANGE_STORY_DESCRIPTION).toContain(AFTER_MERGE_STORY_RULE);
    // A "Continue: …" filing is the GM's follow-ups guide's.
    expect(FOLLOW_UPS_GUIDE).toContain(
      "first link_tasks blocks from origin to filing, then set update_task start_policy when-ready",
    );
    expect(FOLLOW_UPS_GUIDE).toContain(
      'Merge wakes and settle_task results name "Continue: …" tasks that start themselves; drop one only when another task does its work.',
    );
    expect(GM_PROMPT_CORE).toContain("without a merge action");
    // The person's choice A: every wait is recorded and holds
    // the waiter's start and merge until the other task closes; an earlier task's
    // default-on rule starts it at that task's approval on batched pull
    // requests unless the waiter needs it merged.
    expect(DELIVERY_GUIDE).toContain(
      "Record every wait that turn with link_tasks blocks from the task whose close gives what the waiter needs; it holds start and merge until then, except that on batched pull requests the start comes at that task's merge approval: when the waiter needs it merged, such as for a release, add that wait with update_task blocked_by and needs_merge in one call instead, since a link alone can start it at once.",
    );
  });
});

/**
 * Selective filing (the person's choice on an earlier task's backlog
 * assessment), read the way each agent receives it: the helper persona on
 * either backend, the file_followup tool both runtimes generate from one
 * entry, and the GM core beside the update_task fields it writes.
 * What gets filed is a judgment, so it lives in these words alone; the host
 * still files whatever a helper files.
 */
describe("selective filing reaches every agent that acts on it", () => {
  const filing = HELPER_TOOLS.find((tool) => tool.name === "file_followup");
  const filingParameters = filing?.parameters as {
    properties: Record<string, { description?: string }>;
  };
  const unavailable = (): never => {
    throw new Error("only the served words are read");
  };
  const updateTask = createTaskTools({
    plan: unavailable,
    update: unavailable,
    drop: unavailable,
    withdrawMerge: unavailable,
    pin: unavailable,
    override: unavailable,
    withdrawOverride: unavailable,
    withdrawAllowance: unavailable,
    startNow: unavailable,
    startAgain: unavailable,
    link: unavailable,
    query: unavailable,
  }).find((tool) => tool.name === "update_task");
  const updateParameters = updateTask?.parameters as {
    properties: Record<string, { description?: string }>;
  };

  it("has every helper file defects and safety risks, keep optional ideas in its report and finish its own work", () => {
    for (const backend of [undefined, "pi", "claude"] as const) {
      const prompt = buildHelperSystemPrompt(backend);
      expect(prompt).toContain("Do no unrelated work on the side");
      expect(prompt).toContain("Use file_followup for discoveries by its rules");
      expect(filing?.description).toContain(
        "a bug you can show on the current main line, or a credible risk to the person's data, accounts, signing material or merges",
      );
      expect(filing?.description).toContain("Not for an optional improvement");
      expect(filing?.description).toContain("that is one line in your report");
      expect(filing?.description).toContain(
        "Not for work your own change needs to be finished, or documents it makes stale: those are yours",
      );
      expect(filing?.description).toContain("goes in your story's afterMerge instead");
      expect(prompt).toContain(
        "When your change meets another open task's whole goal, name its key and evidence",
      );
      expect(prompt).not.toContain("never done on the side and never dropped");
    }
  });

  it("says what file_followup is for, and asks its why for evidence, consequence and doubt", () => {
    expect(filing?.description).toContain("Record a defect or safety risk you discovered");
    expect(filing?.description).toContain("Not for an optional improvement");
    expect(filing?.description).not.toContain("a test gap");
    expect(filingParameters.properties.why?.description).toContain(
      "the evidence on the current main line, what it breaks and for whom, and what you are unsure of",
    );
  });

  it("has the GM weed out repeats, keep a filing with a reason, offer optional ideas together, and check what a merge covered", () => {
    // The GM reads these in its follow-ups guide, which its core names.
    expect(GM_PROMPT_CORE).toContain("triage them by the follow-ups guide");
    const core = FOLLOW_UPS_GUIDE;
    expect(core).toContain("Search tasks first; drop a repeat as covered");
    // #690's plan, part 2: a filing stays planned only for the person's call.
    expect(core).toContain(
      "start or queue one you would start yourself (update_task start_now, or start_policy when-ready with blocked_by), leave one planned with a verdict and priority only for the user's call",
    );
    expect(core).toContain("Optional ideas stay unfiled unless the user picks them");
    expect(core).toContain("offer worthwhile choices on one decision card.");
    // A person's merge wakes the GM only when it fails or frees work
    // only a start begins, so a covered task is linked
    // to wait on the merge that covers it.
    expect(core).toContain(
      "Link unstarted tasks the report says it covers to wait on it (link_tasks blocks, on request); after merge, drop one as covered only if its whole goal was met",
    );
    expect(core).toContain("removing blocks links first. Partial or unsure tasks stay");
    // The release-cut re-check stays in the core, beside "Never drop by age".
    expect(GM_PROMPT_CORE).toContain("naming each key checked, its fate and those unchecked");
    expect(updateParameters.properties.verdict?.description).toContain(
      "why it waits for their Start and what waiting costs. The user reads it on its Backlog row.",
    );
    expect(updateParameters.properties.reason?.description).toContain("covered by its key");
  });
});

describe("the tradeoff chart's rules reach every card author", () => {
  // The person: "can we make these tradeoff charts a common building block
  // that can be used in any card". One text in the card rules is the nudge
  // for plan, decision and review cards alike, the GM's included.
  it("serves the one text to the GM and every helper runtime", () => {
    const facts = [
      "A question whose options differ under two or more whole-product qualities carries a <table data-gm-tradeoff> inside its <fieldset>, after its options",
      "Headings are qualities wanted more of, named positively so high is better (save cost, never cost",
      "in one or two words that fit any change",
      // The person: headings are open, "the agent should have the freedom to
      // choose what to use", so the list is examples, never a closed set.
      "choose whichever the choice turns on, such as",
      "Its options' labels are a dozen words at most",
      "An option for what the project does now marks its input data-gm-current, tagged As built, and has its row.",
      "No table for a look, wording or layout, one quality, a yes or no, a consent",
    ];
    for (const [name, served] of [
      // The GM reads it in its tradeoffs guide.
      ["gm", `${buildGmSystemPrompt()}\n\n${GM_GUIDES.tradeoffs}`],
      ["helper/pi", buildHelperSystemPrompt("pi")],
      ["helper/claude", buildHelperSystemPrompt("claude")],
    ] as const) {
      for (const fact of facts) expect(served, `${name}: ${fact}`).toContain(fact);
    }
  });
});

/**
 * The plan-to-build handoff, read the way each agent receives it: the
 * served persona prompt, plus the sequences document and the guides the
 * GM reads when their moment comes and the basis
 * section a builder's brief carries. Each
 * fact must reach every agent that acts on it, wherever its one home is;
 * a fact that stops reaching one is a change of behaviour, not of structure.
 */
describe("the plan-to-build handoff reaches every agent that acts on it", () => {
  const builderBasis = renderBasisSection({
    key: "FM3K-7",
    title: "Plan the meter",
    outcome: "Two directions; the user chose B.",
    choice: "Approve and build",
    answers: ['- look: {"tiltDeg":57}, changed'],
  });
  // A helper reads what only a planner acts on in an answer task's
  // answer-shape section, and what only a builder acts on in the basis
  // section of the answer it builds on (an earlier task's budget card). A task has
  // one deliverable, so a planner and a builder are read apart.
  const planner = renderAnswerShapeSection();
  const backends = [undefined, "pi", "claude"] as const;
  const runtime = (backend?: "pi" | "claude") => (backend ? `/${backend}` : "");
  type Agent = readonly [name: string, served: string];
  type Role = "gm" | "planner" | "builder";
  const gmAgent: Agent = [
    "gm",
    `${buildGmSystemPrompt()}\n\n${SEQUENCES_SEED}\n\n${Object.values(GM_GUIDES).join("\n\n")}`,
  ];
  const roles: Record<Role, readonly Agent[]> = {
    gm: [gmAgent],
    planner: backends.map((backend) => [
      `planner${runtime(backend)}`,
      `${buildHelperSystemPrompt(backend)}\n\n${planner}`,
    ]),
    builder: backends.map((backend) => [
      `builder${runtime(backend)}`,
      `${buildHelperSystemPrompt(backend)}\n\n${builderBasis}`,
    ]),
  };
  const agents = [...roles.gm, ...roles.planner, ...roles.builder];
  const studio = [...roles.planner, ...roles.builder];
  const reaches = (facts: readonly string[], who: readonly Role[]) => {
    for (const [name, served] of who.flatMap((role) => roles[role])) {
      for (const fact of facts) expect(served, `${name}: ${fact}`).toContain(fact);
    }
  };
  const missing = (facts: readonly string[], who: readonly Role[]) => {
    for (const [name, served] of who.flatMap((role) => roles[role])) {
      for (const fact of facts) expect(served, `${name}: ${fact}`).not.toContain(fact);
    }
  };

  it("tells every agent what authorizes implementation and what does not", () => {
    reaches(
      [
        "The user's Approve and build submits the current values, including unchanged defaults, and authorizes implementation, not merging",
        "No prior capture or second approval is required.",
        "explicit build or ship words authorize implementation",
        "without another approval click",
        "Selection alone, praise, finish/keep, dismissal and script-triggered actions are not build permission",
        "with settings builds nothing",
        "feedback revises the preview",
        "answer a reply with one thread line naming who is next, card unchanged",
        "Revise the same card once, naming the started builder as next owner",
      ],
      ["gm", "planner"],
    );
    reaches(
      ["a reply is not a closing choice and does not authorize merging"],
      ["gm", "planner", "builder"],
    );
  });

  it("serves requested-plan acceptance and recovery safeguards to every agent", () => {
    reaches(
      [
        'A read-only planner defaults a product change to "Approve and build"',
        'and an operation to "Start the next step", beside "Save and defer" and "Abandon", with changes by reply',
        "Read-only limits the planner, not its authorized successor.",
      ],
      ["gm", "planner"],
    );
    reaches(
      [
        // An earlier task P1/P4: Queued owns continuation; Backlog and authorization boundaries remain.
        "Acceptance queues approved plan pieces (when-ready)",
        "the host starts each as its prerequisites clear",
        // The builder fixes its own work's failures without a second approval.
        "It authorizes no credential command, permission change, merge, or repair outside the approved work; fixing the approved work's own failures is part of building it.",
        "Backlog (on-request) waits for the user's word",
        "do not requeue a piece they moved there without fresh authorization",
        "At a user-only action, its helper asks on a card",
        "design-only limits even a filed build",
        "Start bounded work only when the settled scope authorizes it.",
      ],
      ["gm", "builder"],
    );
    reaches(
      [
        "Never steer an unstarted builder or closed planner",
        "Every planned or recovered builder keeps the full accepted specification",
        "Implementation approval, plan closure, saved answers and passing validation never grant merge permission",
      ],
      ["gm", "planner", "builder"],
    );
    for (const [name, served] of agents) {
      // Contract 4.65: a plan's changes come by reply, so no agent
      // is told to set a revision beside the handoff as a button.
      expect(served, name).not.toContain("with revision or deferral separate");
      expect(served, name).not.toContain("keeps-open revision");
      // A preview is a plan's card, so one default is offered.
      expect(served, name).not.toContain("Build it");
    }
  });

  it("tells each builder how to acknowledge the chosen result", () => {
    reaches(
      [
        "A planner never edits product code: on an approval by reply it reports the approval words and current settings with needs_gm, for the GM to start implementation grounded on its answer",
      ],
      ["planner"],
    );
    reaches(["Latest submitted values supersede earlier ones."], ["planner", "builder"]);
    reaches(
      [
        "the resolved implementation spec before product edits, without reopening approval",
        "product settings from demo-only theme, sample studio, layout and playback",
      ],
      ["builder"],
    );
  });

  it("tells every agent what Save and defer keeps, who files the build, and what starts it", () => {
    const facts = [
      "Save and defer keeps the agreed plan for later, starts nothing, and authorizes no build",
      "reuses the plan's planned successor, or else files one with create_task, on request",
      'titled "Build the saved plan: …", with the plan as basis, the implement constraint',
      "never a second, and with no card or reminder",
      "Abandon files nothing.",
      "The user's Start on a saved build, or their words to build it, authorizes it",
      "its basis's Save and defer choice is not a refusal",
    ];
    for (const [name, served] of roles.gm) {
      for (const fact of facts) expect(served, `${name}: ${fact}`).toContain(fact);
    }
    // The planned build waits for the person: the sequences document says so
    // where the GM reads the implement step's line.
    expect(gmAgent[1].replace(/\s+/g, " ")).toContain(
      "on Save and defer it waits on request until I press Start or ask",
    );
  });

  it("serves only the reader-specific rules to the reader that acts on them", () => {
    const gmOnly = [
      "reuses the plan's planned successor, or else files one with create_task",
      "Once implementation is authorized, the GM starts the builder",
      "Before filing or starting, the GM reconciles the built-on work",
      "record link_tasks blocks from it to the successor",
      "the GM emits the question on the open parent or successor",
      "then call update_task start_now separately in this same turn",
    ];
    reaches(gmOnly, ["gm"]);
    missing(gmOnly, ["planner", "builder"]);
    const plannerOnly = [
      "A planner never edits product code",
      "After an answer authorizes a build, report without a new user wait",
      "A preview ships nothing: scratch stays private in the working copy",
    ];
    // An approved plan: the GM's composition guide carries the playable preview's controls rule.
    reaches(
      ["footer choices and author-directed replies submit current settings"],
      ["gm", "planner"],
    );
    const builderOnly = [
      "The builder records and acknowledges the resolved implementation spec",
      "A saved build first checks the plan against the current code",
    ];
    const everyHelper = ["Declare asking true on a question card"];
    // An approved plan: the GM reads the script line in its composition guide, as every helper does in its prompt.
    reaches(
      [
        "Any body may bring its own <style>, classes, <canvas> and an inline <script>, which may add behavior",
      ],
      ["gm", "planner", "builder"],
    );
    reaches(plannerOnly, ["planner"]);
    missing(plannerOnly, ["gm", "builder"]);
    reaches(builderOnly, ["builder"]);
    missing(builderOnly, ["gm", "planner"]);
    reaches(everyHelper, ["planner", "builder"]);
    missing(everyHelper, ["gm"]);
    // Reading the saved plan by key stays in the core, not a second time in HANDOFF.
    const [, gm] = gmAgent;
    expect(gm).toContain("Read saved plans with tasks by key and create accepted work yourself");
    expect(gm).not.toContain("On approval, read original user words");
    expect(gm).not.toContain("Successful basis edit precedes separate start_now");
    expect(gm).not.toContain("Ask-first always cancels unsent merges");
  });

  it("keeps update_task's host consequences out of the description", () => {
    const unavailable = (): never => {
      throw new Error("only the served words are read");
    };
    const update = createTaskTools({
      plan: unavailable,
      update: unavailable,
      drop: unavailable,
      withdrawMerge: unavailable,
      pin: unavailable,
      override: unavailable,
      withdrawOverride: unavailable,
      withdrawAllowance: unavailable,
      startNow: unavailable,
      startAgain: unavailable,
      link: unavailable,
      query: unavailable,
    }).find((tool) => tool.name === "update_task");
    expect(update?.description).not.toContain("Successful basis edit precedes separate start_now");
    expect(update?.description).not.toContain("Ask-first always cancels unsent merges");
    expect(update?.description).not.toContain("destination changes cancel old approval");
    expect(update?.description).not.toContain("Sent merges cannot stop");
    expect(GM_GUIDES.plans).toContain(
      "call update_task basis first, read success, then call update_task start_now separately",
    );
  });

  it("sends an ask for a prototype to a plan with a preview, and grounds its builder", () => {
    const [, gm] = gmAgent;
    for (const fact of [
      // An approved plan keeps only a project's own screens on this route.
      "A prototype, mock-up or try of a project's own screens is a plan with a playable preview, relayed as the plan line says",
      "When I ask for a prototype, a mock-up or to try something, it is this plan with a playable preview as the card: the thing itself, adjustable, its settings staged for the build.",
      "without planning again",
      "task as basis",
      "into the builder's brief",
    ]) {
      expect(gm.replace(/\s+/g, " "), fact).toContain(fact);
    }
    // No helper is told of a prototype of its own; the
    // GM's whole fixed context is held in gm-fixed-context.test.ts.
    for (const [name, served] of studio) {
      expect(served, name).not.toMatch(/prototype/i);
    }
  });
});

describe("the card contract is re-homed by kind (contract v3.6, person lock 1)", () => {
  const mechanics = cardMechanicsSentences();
  const authoring = cardAuthoringSentences();
  const personas = [
    ["gm", buildGmSystemPrompt()],
    ["helper", buildHelperSystemPrompt()],
    ["helper/pi", buildHelperSystemPrompt("pi")],
    ["helper/claude", buildHelperSystemPrompt("claude")],
  ] as const;

  it("splits both halves into sentences worth pinning", () => {
    expect(mechanics.length).toBeGreaterThan(5);
    expect(authoring.length).toBeGreaterThan(5);
    for (const sentence of mechanics) expect(CARD_MECHANICS).toContain(sentence);
    for (const sentence of authoring) expect(CARD_AUTHORING).toContain(sentence);
  });

  it("gives every persona the authoring text exactly once", () => {
    const decisionFirst =
      "End with what happens next, who acts and when: anything waiting on the user - a choice, consent, sign-in, work the helpers propose, or whether work stopped short of their ask goes on - makes it a decision whose choices each say what follows; else a note naming the helpers' step and owner.";
    expect(CARD_AUTHORING.split(decisionFirst).length - 1).toBe(1);
    for (const [name, prompt] of personas) {
      const text = name === "gm" ? GM_CARD_AUTHORING : HELPER_CARD_AUTHORING;
      expect(prompt.split(text).length - 1, name).toBe(1);
      expect(prompt.split(decisionFirst).length - 1, name).toBe(1);
      // A preview's rules are an answer's (an earlier task's budget card, the
      // person's choice): no prompt carries them.
      expect(prompt, name).not.toContain(ANSWER_CARD_AUTHORING);
    }
    // An answer task reads them once, in its answer-shape section.
    expect(renderAnswerShapeSection().split(ANSWER_CARD_AUTHORING).length - 1).toBe(1);
    expect(ANSWER_CARD_AUTHORING).toContain("A preview ships nothing");
  });

  // A plan, part cards-take-asked-form: the person's words, "I can
  // ask for whatever I want, without us resorting to a few prescribed
  // primitives", and their answer free-always on unasked motion.
  it("tells every persona that the person's asked form overrides core authoring, within the card's limits", () => {
    const override =
      "The user's ask for a card's look, layout, motion or interaction overrides core authoring guidance; consent, host effects, footer buttons and frame limits hold.";
    for (const [name, prompt] of personas) {
      expect(prompt.split(override).length - 1, name).toBe(1);
      expect(prompt, name).not.toContain("never on arrival and never in a loop");
    }
    expect(buildHelperSystemPrompt()).toContain(
      "Motion may start on arrival, a press or a drag, and may play once or loop;",
    );
  });

  it("gives every persona the five sentence habits for card copy, once (contract v4.58)", () => {
    // The habits are the project's own words. No persona is told to
    // write in an outside standard, and none carries a word list for it.
    const habits = [
      "a title of at most 8 everyday words, then sentences of at most 12",
      "A fold's sentence holds one fact in at most 25 words.",
      "One thing keeps one name, and takes its full name wherever two things share a number",
      "A sentence names who or what did the work",
      "Speak literally, without figures of speech.",
      "Number three or more actions in a row.",
    ];
    for (const [name, prompt] of personas) {
      for (const habit of habits)
        expect(prompt.split(habit).length - 1, `${name}: ${habit}`).toBe(1);
      expect(prompt, name).not.toMatch(/STE100|Simplified Technical English/);
    }
  });

  it("repeats none of the authoring text in either descriptor", () => {
    for (const description of [HELPER_EMIT_CARD_DESCRIPTION, GM_EMIT_CARD_DESCRIPTION]) {
      for (const sentence of authoring) expect(description, sentence).not.toContain(sentence);
    }
  });

  it("repeats none of the call mechanics in any persona", () => {
    for (const [name, prompt] of personas) {
      for (const sentence of mechanics)
        expect(prompt, `${name}: ${sentence}`).not.toContain(sentence);
    }
  });

  /**
   * The card-reply contract has the same shape of home (cards-as-threads
   * phase 1, contract v4.2, the person's Q4 B): ONE text, once per
   * persona, repeated by no descriptor - the GM and a helper must
   * handle a reply the same way, so neither may be given its own version.
   */
  it("gives every persona the card-reply contract exactly once", () => {
    for (const [name, prompt] of personas) {
      expect(prompt.split(CARD_REPLY).length - 1, name).toBe(1);
    }
  });

  it("repeats none of the card-reply contract in any tool description", () => {
    const reply = cardReplySentences();
    expect(reply.length).toBeGreaterThan(3);
    for (const sentence of reply) expect(CARD_REPLY).toContain(sentence);
    for (const description of [
      GM_EMIT_CARD_DESCRIPTION,
      ...HELPER_TOOLS.map((tool) => tool.description),
    ]) {
      for (const sentence of reply) expect(description, sentence).not.toContain(sentence);
    }
  });

  /**
   * The person-owned sequences served after the GM's prompt
   * (docs/sequences.md, contract v4.6) are held to the same rule: the seed
   * the app ships restates none of the card contract, so the served
   * prompt never carries a sentence of it twice.
   */
  it("keeps the sequences seed free of the card contract's sentences", () => {
    for (const sentence of [
      ...authoring,
      ...mechanics,
      ...cardReplySentences(),
      ...handoffSentences(),
    ]) {
      expect(SEQUENCES_SEED, sentence).not.toContain(sentence);
    }
  });

  /**
   * The plan-to-build handoff has the same shape of home (contract v4.41,
   * the earlier task audit): until v4.40 the GM core, three authoring
   * paragraphs, the reply contract, the sequences seed and the brief's
   * basis section each said it in their own words. ONE text now, once per
   * persona, and no other text the agents read carries a sentence of it.
   */
  it("gives every persona the handoff exactly once and restates it nowhere else", () => {
    const handoff = handoffSentences();
    expect(handoff.length).toBeGreaterThan(4);
    for (const sentence of handoff) expect(HANDOFF).toContain(sentence);
    for (const [name, prompt] of personas) {
      const text = name === "gm" ? GM_HANDOFF : HELPER_HANDOFF;
      expect(prompt.split(text).length - 1, name).toBe(1);
      const rest = prompt.replace(text, "");
      for (const sentence of handoff) expect(rest, `${name}: ${sentence}`).not.toContain(sentence);
    }
    // Removing obsolete approval choices must not remove the next owner.
    expect(HANDOFF).toContain("a bare authorization needs no card update");
    expect(HANDOFF).toContain(
      "Closing the planning card never starts, cancels or merges its successor",
    );
    const basis = renderBasisSection({
      key: "FM3K-7",
      title: "Plan the meter",
      outcome: "B, tilted.",
      choice: "Approve and build",
      answers: ['- look: {"tiltDeg":57}, changed'],
    });
    // An earlier task's budget card, the person's choice: what only a planner acts
    // on is served once in an answer task's answer-shape section, and what
    // only a builder acts on once in the basis section; neither section says
    // a hand-over sentence beyond its own part or one the prompt already says.
    for (const [section, part] of [
      [renderAnswerShapeSection(), ANSWER_HANDOFF],
      [basis, BASIS_HANDOFF],
    ] as const) {
      expect(section.split(part).length - 1, part).toBe(1);
      const rest = section.replace(part, "");
      for (const sentence of handoff) {
        expect(rest, sentence).not.toContain(sentence);
        if (part.includes(sentence)) expect(HELPER_HANDOFF, sentence).not.toContain(sentence);
      }
    }
    for (const text of [
      GM_EMIT_CARD_DESCRIPTION,
      ...HELPER_TOOLS.map((tool) => tool.description),
    ]) {
      for (const sentence of handoff) expect(text, sentence).not.toContain(sentence);
    }
  });

  it("keeps the figure vocabulary in the authoring text, prescribing no shape", () => {
    // The visual vocabulary is written in place (the person's call), not
    // imported. Contract v2.5: it teaches the design system and prescribes
    // no figure - there is no recipe list and no helper to call.
    expect(CARD_AUTHORING).not.toContain("gm.viz");
    expect(CARD_AUTHORING).not.toContain("statusStrip");
    expect(CARD_AUTHORING).not.toContain("quotaMeter");
    expect(CARD_AUTHORING).toContain("Draw whatever figure the explanation calls for.");
    expect(CARD_AUTHORING).toContain("Answers, plans, decisions and notes may include demos");
    expect(CARD_AUTHORING).toContain("Draw figures as inline <svg>");
    expect(CARD_AUTHORING).toContain("A full-width drawing is 750 units wide");
    expect(CARD_AUTHORING).not.toContain("350px");
    // Contract v2.6: the accent budget is per figure, not per card.
    expect(CARD_AUTHORING).toContain("--accent for the lit or current element");
    expect(CARD_AUTHORING).toContain("one accent per figure, not per card");
    expect(CARD_AUTHORING).not.toContain("across the whole card");
    expect(CARD_AUTHORING).toContain("ok/warn/danger for real state");
    expect(CARD_AUTHORING).toContain("Each part of an explanation gets its own figure");
    expect(CARD_AUTHORING).not.toContain("an image the body carries as a data: URI renders");
    expect(CARD_AUTHORING).not.toContain("literal colors, <image>, filters");
    // Reworded by an approved plan: served guidance asks what motion adds, not the subject alone.
    for (const [name, prompt] of [
      ["helper/pi", buildHelperSystemPrompt("pi")],
      ["helper/claude", buildHelperSystemPrompt("claude")],
    ] as const) {
      for (const fact of [
        "A figure moves only when motion shows what one still drawing cannot hold",
        "a figure with one value the reader would vary takes one control that redraws it",
        "Motion may start on arrival, a press or a drag, and may play once or loop",
        "Every other figure stays still, a timeline, a chart, numbered steps and a flow among them",
        "a cursor or highlight sweeping a drawing that already shows every state adds nothing",
        "Previews are exempt: they draw something that does not exist yet",
        "a moving figure's script sits inside its <figure>",
        "the resting markup is the whole explanation without the script",
        "when the duration tokens (--dur-med, --dur-slow) read zero every move is a cut and a loop or arrival motion rests on its resting markup",
      ]) {
        expect(prompt, `${name}: ${fact}`).toContain(fact);
      }
    }
    for (const text of [CARD_AUTHORING, GM_PROMPT_CORE, buildHelperSystemPrompt("pi")]) {
      expect(text).not.toContain("Prefer concise headings");
      expect(text).not.toContain("Prefer headings, paragraphs, lists, tables");
    }
  });

  it("states the visual intent as a fact about the card, not the author's judgment (lock 2)", () => {
    // Root 1 of the audit: every concrete rule was obeyed at or near 100% by
    // the families that received it, while the one sentence phrased as a
    // condition the author resolves scored 0 of 11 on codex. The mood, not
    // the address, is what changed here.
    expect(CARD_AUTHORING).toContain(
      "showing state, shape or layout is drawn: that sentence, then the figures carrying it",
    );
    for (const text of [CARD_AUTHORING, ...personas.map(([, prompt]) => prompt)]) {
      expect(text).not.toContain("wherever a picture carries a point better than prose");
    }
    // The two opt-outs, restated the same way: the helper's picture of a
    // visible change, and the GM's own figures.
    expect(buildHelperSystemPrompt("pi")).toContain("pictures included for a visible surface");
    expect(buildHelperSystemPrompt("pi")).not.toContain("or Verified says in one sentence why not");
    expect(GM_PROMPT_CORE).toContain("Your cards carry anything a helper's can");
    expect(GM_PROMPT_CORE).not.toContain("are yours to draw");
  });

  // Work that merges on its own, or builds in place on the personal
  // workspace, shows its story on a note the person closes himself.
  it("offers an outcome card for finished person work, a note where no click merges it, on both tool surfaces", () => {
    for (const tool of [
      HELPER_EMIT_CARD_DESCRIPTION,
      HELPER_TOOLS.find((item) => item.name === "emit_card")?.description,
    ]) {
      expect(tool).toContain(
        "For finished change work (not a plan's preview, review or internal step), show the outcome on a card before reporting",
      );
      expect(tool).toContain("Without a merge, emit a factual note with no merge action");
      expect(tool).toContain(
        "A task that builds in place shows its story on a note with no actions, which stays until the user presses its Got it.",
      );
      // The prompt already says when to report waiting_on_person and finished.
      expect(tool).not.toContain("waiting_on_person");
      expect(tool).toContain(
        "Ask every merge on a merge card, one per pull request: one merge action",
      );
    }
    const prompt = buildHelperSystemPrompt();
    expect(prompt).toContain(
      "the card is the deliverable and the user's choice on it closes the task",
    );
    expect(prompt).toContain("completion is a note showing what you built, then your report");
    // The descriptor assertions above hold each outcome shape; the persona points there.
    expect(prompt).toContain("Follow emit_card's contract for the outcome card");
  });

  it("keeps the helper's completion trigger and drops the buttons the host attaches (lock 3)", () => {
    expect(HELPER_EMIT_CARD_DESCRIPTION).toContain(
      "Ask every merge on a merge card, one per pull request: one merge action",
    );
    expect(HELPER_EMIT_CARD_DESCRIPTION).toContain("declare no others or labels");
    // Rows 2 and 3 of the audit's 4.4b table: the labels, the keep-button
    // clause and "what each option does" are the host's job or gone.
    expect(HELPER_EMIT_CARD_DESCRIPTION).not.toContain('labeled "Merge PR"');
    expect(HELPER_EMIT_CARD_DESCRIPTION).not.toContain("there is no keep button");
    expect(HELPER_EMIT_CARD_DESCRIPTION).not.toContain("what each option does");
    expect(HELPER_EMIT_CARD_DESCRIPTION).toContain(
      "no other merge or settle click comes back to you as a steer",
    );
    expect(HELPER_EMIT_CARD_DESCRIPTION).not.toContain("task_id");
    expect(GM_EMIT_CARD_DESCRIPTION).toContain(
      "Pass task_id only when the buttons act on that task, as a merge or settle effect needs",
    );
    // Its two refusals say themselves when a card breaks them (an earlier task;
    // cardLint.test.ts owns their words and the ledger names their homes).
    expect(GM_EMIT_CARD_DESCRIPTION).not.toContain("This tool refuses");
    expect(GM_EMIT_CARD_DESCRIPTION).not.toContain("merge card");
    for (const description of [HELPER_EMIT_CARD_DESCRIPTION, GM_EMIT_CARD_DESCRIPTION]) {
      expect(description).not.toMatch(/explain.more/i);
      expect(description).not.toMatch(/reserved/);
    }
  });

  it("drops the card recipes the host now names as structured ways (lock 3)", () => {
    // Rows 7, 8 and 11: the blocked helper's options, the cap's options,
    // and "listing them verbatim" were prose in three places while the host
    // held every fact. `holds.ts` names them once, as data.
    expect(GM_PROMPT_CORE).not.toContain("listing them verbatim");
    expect(GM_PROMPT_CORE).not.toContain("whose default action offers to try a stronger model");
    expect(GM_PROMPT_CORE).not.toContain("retry, a stronger model on the user's word, or discard");
    expect(GM_PROMPT_CORE).toContain("carrying the wake's other ways");
  });
});

/**
 * The helper tool spec (primitives P7) is where every helper tool's
 * words live, once for both runtimes. Held both ways against the personas:
 * no tool description restates a persona's contract, and no persona
 * restates a tool description - a rule has one home, so a revision reaches
 * every helper from one edit.
 */
describe("the helper tool spec and the personas (contract v4.12, primitives P7)", () => {
  const personas = [
    ["helper", buildHelperSystemPrompt()],
    ["helper/pi", buildHelperSystemPrompt("pi")],
    ["helper/claude", buildHelperSystemPrompt("claude")],
    ["gm", buildGmSystemPrompt()],
  ] as const;
  /** A description's sentences long enough to be a rule, split as the card contract's are. */
  const sentencesOf = (text: string) =>
    text
      .split(/(?<=[.;:])\s+/)
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence.length >= 40);

  it("restates no persona contract in any helper tool description", () => {
    const contract = [...cardAuthoringSentences(), ...cardReplySentences(), ...handoffSentences()];
    for (const tool of HELPER_TOOLS) {
      for (const sentence of contract) {
        expect(tool.description, `${tool.name}: ${sentence}`).not.toContain(sentence);
      }
    }
  });

  /**
   * The one restatement on file when the spec landed - the helper persona
   * repeating file_followup's search-first sentence - went with an earlier task's
   * persona words, which also ask for what a finding adds to the match.
   * This list only shrinks.
   */
  const KNOWN_RESTATEMENTS = new Set<string>();

  it("restates no helper tool description in any persona", () => {
    const found = new Set<string>();
    for (const tool of HELPER_TOOLS) {
      const sentences = sentencesOf(tool.description);
      expect(sentences.length, tool.name).toBeGreaterThan(0);
      for (const [, prompt] of personas) {
        for (const sentence of sentences) {
          if (prompt.includes(sentence)) found.add(`${tool.name}: ${sentence}`);
        }
      }
    }
    expect([...found]).toEqual([...KNOWN_RESTATEMENTS]);
  });

  it("keeps every helper tool description inside the Claude transport's cap", () => {
    for (const tool of HELPER_TOOLS) {
      expect(tool.description.length, tool.name).toBeLessThan(CLAUDE_TOOL_DESCRIPTION_CAP);
    }
  });
});

// The full approved wording, every reader's parts: reader tags must not
// silently rewrite it, and a change that rewords it records why in its own file
// (src/core/prompts/wording-records/README.md).
it("keeps the full authoring and handoff sources word for word", () => {
  const hash = (text: string) => createHash("sha256").update(text).digest("hex");
  expect(
    { CARD_AUTHORING: hash(CARD_AUTHORING), HANDOFF: hash(HANDOFF) },
    'run node scripts/generate-review-fingerprints.ts --record "<what changed and why>"',
  ).toEqual({ CARD_AUTHORING: wording.CARD_AUTHORING, HANDOFF: wording.HANDOFF });
});
