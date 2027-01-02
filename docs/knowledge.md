# Knowledge

What the person keeps so later work can reuse it: personal context, and references the person asks to save.
Concepts name and connect ideas, and findings say something about them with the evidence behind them.
It is the person's approved design from an earlier task ("can you properly design the verified findings thing? i feel we need a new primitive that models knowledge"),
built by an earlier task,
with the user-owned boundary the person saved on an earlier task.
Tasks own work, instructions and approvals own authority, and knowledge owns reusable claims: a finding is evidence to weigh, never an instruction or a permission.
How a project works stays in its code, documents and tests.
What an investigation measured, found or decided stays on the task record.
Standing directions live in Knowledge, separate from personal facts and saved references.
Saving an article does not mean the person believes it, and neither a stored claim nor a page's text grants permission to act.

## Who has it

Knowledge runs in every build, including stable.
The panel, browser, tools, context and purge share the same service.
A task held on another computer (`docs/work-mode.md`) receives its everywhere and project directions on its served turns,
as a task here does once that computer reports its conversation's folds,
and has the same Knowledge tools as one on this Mac:
each call asks this Mac to read or write under the same actor and factual access,
and nothing of the collection is kept there.

## Where it is kept

`KnowledgeService` (`src/core/knowledge/knowledgeService.ts`) is the one writer, with one connection to `userData/knowledge/knowledge.db` (`src/core/storage/knowledgeStore.ts`).
The owners beside it borrow that one store and never open their own:
who may read and write and how much one call carries (`access.ts`),
the full-text words (`search.ts`),
an entry as both read sides show it (`entries.ts`),
kept evidence (`sources.ts`),
each write's checks (`writes.ts`),
the standing directions (`StandingDirections` in `directions.ts`) and the person's window (`KnowledgeWindow` in `windowReads.ts`).
The store has its own schema history and inspects a private snapshot before any writable connection touches it (`readDatabaseSnapshot`, `src/core/storage/db.ts`).
An unreadable or newer collection stays unchanged; new agent work pauses because its standing directions cannot be read.
Startup carries the remaining active directions before agents start, as described below; otherwise the collection stays lazy.
The main database's compatibility boundary refuses earlier builds that could still write notes.
Rows keep entries, revisions, sources, assessments, relations, uses and answered requests; edges and full-text search are projections rebuilt when an entry changes.
Directions and their edits use separate tables and never become factual search candidates.

## Concepts and findings

A concept (`c-` and six characters) names an idea: a title, aliases people use for it, a plain explanation, and read-together links to other concepts, each with its reason.
An alias finds a concept and never merges two of them; a second concept with the same title in one collection is refused.
A finding (`f-` and six characters) says something about one or more concepts: its statement, whether it is an observation (seen) or an inference (reasoned to), the conditions where it holds, and its sources.
A finding may carry a relationship, the claim it makes from one concept to another (`{from, predicate, to}`, read subject to object); that is how a connection between ideas comes with its evidence, and a relationship is no truer than the finding that claims it.

Every change is a new revision, stamped by the host with who made it and when; nothing is overwritten.
Anyone who can write a collection may revise its concepts, but only a finding's author revises the finding: someone else assesses it, or records their own finding and relates the two.
A write that names an older revision than the current one is refused, and every write carries a request id, so a retried call answers what it did the first time and a reused id with different contents is refused.

## What belongs here

Two kinds of entry live in the person's collection.
The host stamps the factual category from `lane` on publication: helpers default to reference, and use personal only for context grounded in the person's words.
The GM publishes personal context only; revision preserves the existing category.
The category describes data, not who can read or write it.
Personal context is what the person states about themselves, including where it applies.
A saved reference is a source the person asked to keep: its link, title, author and publication date when the page gives them, the date it was retrieved, and a short excerpt.
The page itself is not archived.
An entry may name the projects it applies to; with none, it applies generally.
There is no historical actor or historical project collection in browser or tool reads.
The person approved deleting old project concepts and findings, together with their revisions, sources, assessments, relations, uses, search projections and answered requests.
Schema 4 removes them while keeping person-owned personal context and saved references.

## Collections and who reads them

Personal context and saved references live in the person's collection (`person`).
Standing directions use one of three scopes,
which say who reads them:
`everywhere` (Everywhere:
the GM and every helper in every project,
a project added later included),
the person's scope `person` (GM only:
the GM alone),
or an exact project identifier (the GM and that project's helpers).
Everywhere is for how work is done;
GM only is for how the GM runs the work,
such as routing,
merges and starts (#395:
a rule kept once per project because the old scope for everywhere reached only the GM).
The Collection picker lists the person's collection and projects for their directions; it does not expose old project facts.
The GM reads all active directions and keeps them on its own judgment of what the person wants,
on any turn (below,
"Directions are the GM's to keep");
it writes a personal statement only on an action that names the person's own words.
It does not import an article or reconcile a saved reference; that is a helper's write.
Every helper can read and write personal context and saved references, including a task without a project.
Use applicability as relevance, not an access restriction.
A helper saves sources on request and personal context only from the person's words, never guesses; access itself authorizes no unrelated saving.
A helper cannot retire an entry or change a direction.
Task tools offer no saving grant, and a task shape an older build saved with its `knowledge_access` grant reads without it (`docs/saved-data-compatibility.md`, "Retired task fields").
Every reference stays inside its collection, and an unreadable entry is indistinguishable from a missing one.
Project directions follow exact identifiers, never a matching project name.
Only that project's directions and the Everywhere ones reach a helper,
including fresh,
resumed and placed turns;
a helper on a task with no project reads the Everywhere ones alone,
and a heard one is its yes too;
GM only directions stay with the GM.
A direction is saved for one repository, and reaches a helper in every repository of the same project (`KnowledgeDeps.projects.together`).
A development practice the person states for a project,
such as how its tests,
style,
structure or commits work,
is never a direction:
it is how that project works,
so the GM has a helper write it into the project's own `AGENTS.md`,
or the `CLAUDE.md` it keeps instead.
How the GM runs a project's work, such as who merges, when work starts and which models it uses, stays a direction.

## Evidence

A source is kept text with its digest and where it came from, so it outlives the task that cited it.

- A file excerpt already kept came from the helper's own working copy (`src/core/knowledge/sources.ts`):
  a relative path,
  not through any link,
  not inside `.git`,
  a text file under 2 MB,
  at most 32 KB of lines,
  scanned like every other write.
  The host recorded the working copy's commit and whether the file differed from it (`src/core/knowledge/gitFacts.ts`).
  A new citation of a file is refused.
- A task's report is its newest report event, kept with that event's number.
- A quotation is attributed text with its citation; the app does not check it.
- An article is a link the person asked to save, with its title, author and publication date when supplied, the retrieval date the host stamps, and an excerpt of at most 1,500 characters.
  The host fetches nothing.
  The same link keeps one concept: a second publish is refused, and a later import revises that concept or adds a finding.
  A finding may cite the article only after that concept exists, so the source stays findable even when it adds no claim.
  Searching the link finds the concept.

The GM has no file reader, so it cites reports and quotations only.
A new file excerpt is refused: a file in the project stays with the project.
An article already kept is still checked as kept, not re-fetched.
A digest proves what was kept, never that it is true.

Reading a finding looks again at each cited file where the reader works - a helper's working copy on this Mac or on the computer that runs its task,
else the project's own folder here,
as for the GM - and says whether it is unchanged,
changed,
missing,
or unknown when there is nothing to compare.
A changed source does not make a finding false; it makes it worth checking again.

## Checks and disagreements

An assessment checks one exact revision of a finding with a verdict (supports, contradicts or inconclusive), the method used and the conditions it was checked under, and its own sources.
A finding reads as checked only while its current revision has a supporting assessment that cites evidence; a verdict without evidence is shown and checks nothing, and a contrary verdict without evidence reads as a challenge, not a dispute.
Revising a finding leaves earlier checks with the revision they checked.
Findings relate to each other as contradicts, supersedes (the newer replaces the older) or duplicates, each with its reason; both sides stay readable with their evidence, and neither the newer one nor where it is kept decides which is right.
A finding's status is one of not yet checked, checked, disputed, superseded or retired.

Retiring an entry takes the person's word, through the GM on that turn; a helper cannot retire one, and its history stays readable.
Each refusal names the path that passes (`assertRetirer`,
`src/core/knowledge/access.ts`):
a helper is told to report the ids to retire,
such as findings it marked superseded after a re-import,
with `needs_gm`;
the GM on any other turn,
a helper's report or a card's closing wake included,
is told to ask the person on a card naming the ids and retire on their click.
`retire_many` retires a whole approved list in one write (`id` names the approving task, plus `reason`), only on an action that names a source carrying the person's authority.
The approval is the closing choice on a task's card:
the card must have been resolved with a choice (a dismissal approves nothing),
it retires every active entry that card names (the service also takes `ids` and `except` to narrow the list;
the tool leaves them out to keep the GM's fixed context inside its budget).
The GM judges that the choice approved removal; the host reads no words.
Entries already retired or unreadable are left alone and listed, each retired entry keeps its history as a single retire does, and the whole list is one feed line.

## The tools

Two tools serve the GM and every helper on both runtimes from one declaration each (`src/core/knowledge/knowledgeTools.ts`, in `HELPER_TOOLS` and `GM_TOOLS`), bound to the actor the host stamps.

- `knowledge` reads: `search` (names, aliases and text, ten a page), `get` (up to five entries or an earlier revision, source summaries and checks without kept text; kept text by `s-` id, standing directions by `d:` id), `neighbors` (one hop of links: claimed relationships, read-together links, findings about a concept, disagreements) and `history` (earlier revisions).
- `record_knowledge` writes: `publish`, `revise`, `assess`, `relate`, `retire`, `retire_many` and `use`, which declares that work relied on an entry's current revision and keeps what its sources read like then.
  The GM writes personal context on the person's words and keeps standing directions on its own judgment.
  Every helper may record requested factual knowledge without a separate grant.
  Removing an entry waits for the person, and the GM retires it on the person's word.
  `text` is a concept's explanation, a finding's statement or a direction's wording, and a read-together link is `relate` with `related` and a reason.

The `knowledge` description also says that a card cites each finding it relies on by writing its id, which the app links (below, "References in an answer").
Their words are short on purpose: the pair is part of every GM request, so it counts against the fixed-context ceiling a small local model's window is held to (`tests/gm-fixed-context.test.ts`).

The GM publishes personal context only on an action that names the person's own words.
Only a write that changed the collection is the turn's action for answer delivery (`docs/task-capture.md`); a read, a refusal and a repeated request are not, and the output-only retry refuses `record_knowledge` like any other change.
Recording edits no project file, commits nothing and grants no permission.

A helper on a computer that runs work (`docs/work-mode.md`, "Holding a conversation") holds the same pair, bound by this Mac to the same actor: its task and its project, without a saving grant.
That computer serves both tools and asks this Mac to run each call (`gm:work:knowledge`,
`gm:work:record-knowledge`);
this Mac answers with that binding and keeps the answer,
so a call asked again after a drop is answered from what it kept.
Its brief carries the same saved-knowledge line, written here.
Its working copy there is no folder of this Mac's,
so its actor names none:
a kept file source is checked in that working copy by that computer (`gm:working-copy:check-files`,
`docs/work-mode.md`,
"Its working copies"),
and reads as unknown while that computer cannot check it;
a new file citation is refused there as it is here.
A computer on a contract older than `KNOWLEDGE_THERE_SINCE` (`src/shared/contractFeatures.ts`) is given neither the tool pair nor the saved-knowledge line; applicable directions still ride its served turns.

| Bound | Size |
| --- | --- |
| A search or neighbors page | 10 entries within 4 KB |
| A whole-entry read or history page | 32 KB |
| One write, everything it carries | 16 KB |
| One kept source | 32 KB |
| The words a search reads | 1 KB |

### Directions are the GM's to keep

The GM adds,
revises and retires the person's standing directions on its own judgment of what the person wants,
whatever began the turn:
the person's words,
the person's choice on a card,
a confirmation click and a message the person sends while it works all count,
and the host checks only where it says it heard them ("Heard from the person" below) (the person:
"why not just give GM a tool to freely read and write standing directions,
and then rely on the agent's judgment on when/how to do it?").
It does so through the app action catalog, as it changes any setting: `app_change` with the `direction` line, whose `judgment` tier lets it act at any wake and keeps its evidence as the change's reason (`docs/orchestrator-contract.md`, "App action catalog").
The line's channel,
`gm:knowledge:direction:set`,
runs `StandingDirections.change` through the dispatcher,
the same path a person's own control takes,
so each change leaves one feed line and one operation;
Knowledge has no such control yet.
Every direction it writes is stamped `person-turn`, the person's instruction, and its history keeps the reason the GM gave.
`record_knowledge` refuses a direction, pointing the GM at `app_change`.
A helper never writes a direction; it reports the person's words or choice with `needs_gm`.
The GM reviews directions against facts each turn carries,
including reports and updates:
evidence that a condition ended or a built-in rule fully covers a direction prompts a retirement offer,
not silent removal.
The offer names the direction and evidence and offers Retire and Keep; unresolved offers stay on their existing cards, and Keep stands unless new evidence changes the question.
Unmet or unknown conditions remain in direction text and are reconsidered when relevant facts arrive, never dispatched as tasks to wait for or check the trigger; a direction's typed `until` ("Kept until a task is done" below) is the one exception.
Unknown is not expired, and a fulfilled condition applies to authorized work rather than authorizing new work.
When the same wording is kept as a direction for several projects,
the GM offers once,
on a card,
to keep it as one Everywhere direction and retire the copies;
the person's click there is the words a widening needs.
A revise may move a direction to another scope with the `direction` line's `scope`,
keeping its id and history;
widening one to Everywhere needs the person's own words or click cited with `from`,
and the host refuses one without,
saving nothing (`StandingDirections.change`).
A correction's Keep card offers the reach itself:
its question and default Keep name the proposed reach,
a project,
Everywhere or GM only,
and a second Keep may offer another,
such as Everywhere beside a project;
the Keep pressed is the click a save at that reach cites,
and while the correction's case is open the only reach it hears (`docs/decision-models.md`,
"Optional reply checks").
To widen a rule kept earlier, the person asks the GM in their own words, such as "keep that rule everywhere"; those words cited with `from` are what the widening needs.
No host parser, trigger store or polling schedule decides these judgments.

### Kept until a task is done

A rule the person wants applied now,
while the work that makes it permanent has yet to reach them,
is kept as a direction naming a task:
the `direction` line's `until` takes the open task's key,
and the direction applies at once (the Dec 9 session audit's finding 1,
which the person started).
The host resolves the key before saving and refuses an unknown or closed task, saving nothing (`resolveDirectionUntil`, `src/core/orchestrator/directionsUntilTask.ts`); each revision keeps the task it names in `direction_until`, a revise without `until` keeps the current one, and `until: null` clears it.
The named task carries every wait a task can hold,
so the direction waits for whatever that task waits for (the person's reply on this change:
a direction's retire "can wait for anything a task waits").
A task that ships a change meets it when that change shipped: it closed merged, landed or released, or `TaskGraph.workShipped` reads a merge in it, such as one spent before a later close, or a parent closed done when its parts merged.
A task that ships nothing by design - side-effect work or work assigned to the GM (`shipsNothing`) - meets it by closing done after its own waits,
unless the close cancelled,
discarded,
failed or superseded it:
such a task waiting on the build with the tag moment retires the direction once a release holds the build ("A side-effect task" in `docs/task-graph.md`),
and one holding on an outside event retires it when the event comes.
When the named task meets it (`untilMet`), the host retires the direction, with the reason in its history, and writes a line on the task's timeline saying so (`DirectionsUntilTask`); it reads only the task's shape, status, close reason and merged work, typed facts it holds, and parses no wording.
When the task closes any other way,
the direction still stands,
and the GM is woken once (`direction-until-unmet`) to move it to a task now carrying the same work or wait,
or to ask the person whether to keep it for good or retire it.
A close while the app was not running, or while Knowledge could not be read, is settled at the next start.
A correction offer can carry the same task (`correction_case` `offer` with `untilTask`): its card says the rule applies now and is kept until that task merges, or, for a task that ships nothing, until it is done with its title beside it; `recover` confirms only a save naming that task, and a replacement offer without one confirms only a save that clears the task the direction waited on (`until` null); a save with any other task is repaired by one more revise.
The flagged-correction wake tells the GM to offer a rule this way when the person wants it now and also asked for work that makes it permanent:
naming the build when its merge is when its effect reaches the person,
and otherwise first filing a side-effect task assigned to the GM,
with `start_policy` when-ready so it starts once its waits clear,
that waits on the build with the tag moment or an outside event,
dropped again if the person declines.
Served directions name the task as `"until": "<key> is done"`, with one line saying what done means when any direction carries one.

### Heard from the person

Each revision of a direction records whether the person's own words for it were heard, and from where (`direction_heard` in the knowledge store, kept by `StandingDirections.change`).
The GM says where with the `direction` line's `from`:
`turn` for words the person typed this turn,
a card's id for the person's reply or click there (a turn that carries only a click cites its card,
never `turn`;
words spoken on a voice call are never `turn`,
so a change from them saves unheard or cites a card the person answered),
or `helper-tab` or `standing` with `task` naming the task (the person's plan).
The host checks the citation by the rule an override's citation keeps (`heardDirection`,
`src/core/orchestrator/personOverrides.ts`,
beside `personWordsIn`),
on the source the action names (`docs/task-capture.md`,
"Mechanics"):
that source is words the person typed,
the card holds their reply or click,
the task's Helper tab holds a line they typed,
or the task's standing reply stands.
An action on a scheduled wake carries none of the person's words and cites none, and a citation the record does not hold is refused, so nothing is saved.
A click whose answers name directions by `d:` id heard only the ones it names, and a click on a merge is consent to that merge, never words about a direction.
Yes,
and make it standing on a helper's write card is such a click:
its wake hands the GM the words the card showed,
to keep as the project's direction citing that card (`docs/forge.md`,
"A write that asks").
A change the person makes in the window is heard from the window; the dispatcher drops any `heard` a request carries, so only the core sets it.
A change with no `from` still saves, on the GM's own judgment: it guides work as an instruction, but it is no yes and passes no hold.
Passing the read-side `heard` field instead of `from` is refused without saving, naming `from` and its four citations (`turn`, a card's id, `helper-tab` or `standing` with `task`).
An uncited save or revision answers the GM in words that it is not heard and passes no hold (and says when it dropped `heard` from an earlier heard revision),
and the direction's Activity line notes when a save is not heard or when `heard` changed.
A correction offer's Keep wakes tell the GM to cite the offer card as `from`,
at the reach of the Keep the person pressed,
and `correction_case` `recover` confirms an offer as kept only once the saved revision is heard from the person at that reach.
When an uncited add or revise names a source that is words the person typed or their click on a card,
its answer opens with a `notice` field before the list of directions (`unheardDirectionNotice`,
`src/core/orchestrator/unheardDirection.ts`):
the new revision is not heard,
so no helper can use it as the person's yes;
when it replaced a heard revision,
the yes that revision gave has ended;
and the citation this turn would pass,
checked by the same rule a cited change meets,
or that none would.
The notice refuses and decides nothing, and an action that names none of the person's words, such as one on a report or a scheduled check, gets none.
A revision is heard only from what its own change carried, so a later revision with no cited words is not heard, even when an earlier one was.
Only a heard current revision is consent:
`keptYeses` (`src/core/tasks/alreadyAllowed.ts`) lists a direction the task's studio reads,
its project's or an Everywhere one (the person's pick for #395:
"a yes in every project,
like a project direction"),
for a check approval,
a visible validation effect or a kept write (`docs/forge.md`,
"A write that asks") only then,
so an approval that rests on one waits for a click once its current revision is not heard.
`renderDirections` serves each direction's `heard`,
where it was heard or `false`;
after a fold `directionsTable` serves the GM the same as `heard`,
with the card or task in `heard_card` and `heard_task`;
and Knowledge's inspector says it for the current revision and for each one in the history.
A heard current direction of the task's project or Everywhere can also pass a task's soft holds,
when the GM cites it by its `d:` id for that task's override;
the host ends the override once the direction is revised or retired (`docs/delivery-rigor.md`,
"The override").

A direction whose current revision was saved before HeyGM kept these marks has none, and reads as not heard (`docs/saved-data-compatibility.md`, "The knowledge collection").
At the first start that finds any,
the GM is asked once to raise one card listing them,
each a checkbox whose value is its `d:` id with none ticked (`askToConfirmDirections`,
`src/core/orchestrator/directionsToConfirm.ts`;
the person's pick:
"Confirm today's directions once,
on one card").
It revises each ticked one with its unchanged wording, citing that card, so the new revision is heard from it; the rest stay instructions that are not heard.
The inbox keeps the ask with no task, so it is never asked again, and a start that finds none records the ask as made.

## Knowledge as needed

Knowledge is the only source for personal context, saved references and standing directions.

- The first context of every GM conversation carries the complete current directions in `directions`, regardless of the words searched or whether the turn is a background wake.
  When any direction changes, the next context carries the complete set again, and one emptied says so (`docs/orchestrator-contract.md`, "What a context carries").
- A helper's first turn in a conversation carries the complete current directions of its project and Everywhere, superseding earlier copies; retired directions have no active influence.
  A later turn carries the complete set again only when it changed,
  the conversation folded its context,
  its session is a new conversation,
  the computer holding it reopened it,
  or the conversation never read the turn that carried them (`src/core/orchestrator/studioDirections.ts`).
  A conversation on a computer that does not report its folds (outside the current work major) carries them on every turn.
  The brief holds none of its own, so a brief served again to a new conversation carries no stale copy.
- Rendering never truncates directions to a character budget or a search page.
- Person-origin directions are instructions, other origins are labeled advice, and neither grants permission beyond the task.
  A person-origin direction that a step needs no consent is that consent, so a helper does not ask again for it, while its current revision was heard from the person ("Heard from the person").
- Nothing saved enters an agent's instructions on its own:
  no entry,
  title or id is matched to a message or a task and put in front of the agent (the person:
  "saved knowledge should be discoverable by the agent but not automatically injected").
  The agent searches with the `knowledge` tool when its work may depend on the person's situation or a source they saved, and its description says so.
- The GM's context carries `saved_knowledge`:
  how many personal entries,
  saved sources and their findings the person's collection holds (`KnowledgeService.savedCounts`),
  sent once per conversation and again when a count changes.
  It is absent while nothing is saved, and says the collection cannot be read, with the reason, when it cannot.
- Every helper's brief, including a task without a project, carries the same counts as one line, or nothing while nothing is saved, and the same conditional saving guidance.
  The common system instructions carry that policy on both runtimes, including resumed conversations, and explicitly supersede older grant or read-first requirements in saved briefs.
  Consult saved context or prior findings when useful; otherwise proceed without a lookup.
  Read a finding and its sources before relying on them.
  When asked to save a page, extract reusable concepts and sourced findings, keep short excerpts and metadata, reuse concepts, and preserve disagreements and earlier evidence.
  An understanding request alone is not a saving request; keep secrets, progress, raw dumps and incidental details out.
- Reading remains a deliberate `search` or `get`, and is not a declared use.
- Natural requests to remember or forget use `record_knowledge`; the old tools and active store are gone.

Search requires a title or alias word hit, or at least two distinct query words in the body; words match whole stemmed terms, never loose prefixes.
Conditions are kept and read but not indexed, and bare numbers are not search terms.
The query keeps up to sixteen distinct non-stopwords; below the matching bar a search finds nothing.

The counts are one aggregate over the collection's index, read where a context or a brief is assembled: no background job, model call or embedding.
A task started before this rule keeps the candidate list its saved brief was written with, if that brief is served again.

## Keeping and clearing it

Closing a task keeps everything it recorded; knowledge is never pruned with the record.
In every build the Settings purge (`gm:retention:purge`) clears the collection after writers stop, and its row says so before the first click (`gm:retention:scope`).
Purging never touches a project's files.
The task export (`pnpm export:tasks`, `docs/task-retention.md`) carries no knowledge, and there is no knowledge export yet.

## Project documents

Durable explanations a project should carry belong in its own documents, through ordinary project changes.
An investigation stays on the task record.
Recording knowledge never edits a project file.

## The browser

The person reads knowledge in the Knowledge browser,
the approved design of an earlier task with its camera and connection revision (the design skill's `components/knowledge/KnowledgeBrowser.prompt.md` owns its look).
Browsing reads and never writes: rotating, selecting, filtering and opening evidence record nothing, declare no use, file no task and approve nothing.

### The panel and the command

The Knowledge panel is an ordinary app panel folder, `src/panels/knowledge/` (`docs/ui-plugins.md`, "The app's own panels are ordinary folders"), under Tasks at the bottom of the right rail, collapsed at first.
It waits on the `knowledge` gate (`AppPanelFolder.gate`, `src/shared/surfaces.ts`), which is open while this build keeps knowledge and has some to show: an entry in a collection the window reads, or an active direction, or a collection that cannot be read (`KnowledgeService.held`).
The window asks `gm:knowledge:enabled` once the person's own panels have their places,
and again after each `knowledge_changed`,
each project that comes or goes,
each home-window resync,
and each time the window's link comes back (a welcome after a drop,
`thisMac`'s `linkBack`,
even when a view stayed in reach throughout,
or a view's GM coming back in reach),
and registers the panel,
its card and its command while the gate is open (`startGatedPanels`,
`src/renderer/src/plugins/builtin/index.ts`).
A view of another computer asks the GM's computer (`reach: "views"`),
so it shows that computer's Knowledge;
a view of a GM too old to answer it,
and a profile with nothing recorded,
have none of them,
and the first entry the studio records brings them;
a purge takes them away again.
It takes its place on that rail however many panels the rail already holds.
The core lists the panel among the GM's surfaces on the same gate (`listSurfaces`).
The panel lists up to four active directions in their own words,
person instructions before advice and each group newest first,
with project names as quiet tags and a GM only tag on a person-scope direction;
an Everywhere direction carries no tag,
since everyone reads it.
Cut words appear whole in the app’s rest label for pointer and keyboard alike.
Under a hairline, conditional All N directions and Graph · N concepts links open the corresponding browser tab.
Collapsed, its header keeps the Knowledge title and says one total beside it as a short summary part (`rail.summarize`), never as a line in the title's place: its directions, or its concepts while there are no directions, since the title and two counts overflow the rail.
While the collection cannot be read it says so instead.
That total stays current while the panel is collapsed or the screen is off: a missed ping in that time does not stop the page, and a page the watchdog does stop no longer shows its last total as current.
A direction line opens its inspector; lines and links share one Tab stop with arrows, Home, End and Enter, and F6 lands there.
The header’s Open Knowledge opens the browser on Directions,
as All N directions does,
each time it is pressed (the person:
"when i click the expand button here,
it should show the directions tab by default").
The command `panel:knowledge/open` (Open Knowledge, no default key) opens your graph with the keyboard on the shown tab.

### The reads

The browser reads seven catalog entries,
and the app's other surfaces two more (`src/shared/reads.ts`),
each over a `home` channel of its own (`gm:knowledge:*`,
`src/shared/channels/knowledge.ts`;
shapes in `src/shared/knowledge.ts`),
answered by `KnowledgeService` (`KnowledgeWindow` for entries,
`StandingDirections` for directions) with personal entries in the person's collection and directions in their own scope:

| Read | Answers |
| --- | --- |
| `knowledge.collections` | each collection, private first then each project by name, with its active concepts, findings, directions counted |
| `knowledge.graph` | one collection's concepts and the connections among them: its most connected, the neighborhood of `focus` one or two hops out, or what `query` finds; at most 75 concepts and 200 connections, with `total` beside `shown` |
| `knowledge.concepts` | twenty concepts a page, by name or as `query` ranks them, each with its findings counted |
| `knowledge.findings` | twenty findings a page, newest first or as `query` ranks them, each with its standing, filtered to `recheck` or `differing` |
| `knowledge.entry` | one entry whole, at its current revision or an earlier one: connections and findings for a concept, kept sources with what they read like now, checks, revisions, disagreements and declared uses |
| `knowledge.directions` | twenty current standing directions a page for one exact scope, or `all` for "Everywhere", "GM only" and registered projects, instructions before advice and each group newest first, with origin labels |
| `knowledge.direction` | one direction with current metadata and twenty Knowledge edits a page, including retired directions by identifier |
| `knowledge.refs` | the entries among up to 32 ids a card body writes, in the order asked, each with its collection, current revision and standing; an id no collection the window reads holds is left out |
| `knowledge.uses` | what one task's work declared it used, newest first, each entry and revision once: the revision it used as that revision said it, beside the current one, at most twenty with the total |

A finding's standing is one word (`standingOf`, `src/core/knowledge/browse.ts`): retired, superseded, differing evidence (a check with evidence or another finding contradicts it, or a check without evidence challenges it), needs rechecking (a source its current revision cites changed or is gone since it was kept), checked, or not yet checked.
Each read checks each cited source once.
A collection the build cannot read answers `unavailable` with the app's words, never an empty collection; a scope the window cannot read is refused as one that does not exist.
The reads re-run on `knowledge_changed`, the event every committed write and the purge send, and when a project comes or goes.
They are panel reads like any other, so a panel of the person's own may declare them in any build (`docs/personal-panels.md`).

### The graph

The graph draws concepts only,
at places a force layout in three dimensions computes once from the collection's ids and connections (`layoutGraph`,
`src/panels/knowledge/graph.ts`) and keeps while the person explores:
nothing moves by itself.
A claim is a solid arrow from its finding's subject to its object, labeled with the finding's own predicate; a read-together link is a dashed line with no direction, its reason in the inspector; disagreements stay in History.
Labels are placed where they cover no other label or dot, with a leader back to their dot; predicates show only for the selected connection or the selected concept's own claims.

The camera orbits the fixed center (the person:
"follow how popular video games do it - like WoW camera control"):
a drag to the right turns it right,
so the far side sweeps left,
with either mouse button,
and a press that moves 5 px or more never selects.
Orbit left and right, and Shift with the arrows, turn it the same way; + and − zoom from 60% to 145%; Home and Reset view return to the neutral camera.
The wheel zooms only while the drawing has the keyboard's focus and never with ⌘ or Ctrl; the context menu is suppressed only over the drawing.
The arrows walk the concepts by name and select each, Enter opens it in the inspector, and the Connections list under the drawing names every connection of the selected concept, one Tab stop that opens a connection in the inspector.

### The lists and the inspector

Concepts and Findings share the collection, Find, the selection and the inspector with the graph.
The inspector reads the selected entry (a claim through its finding, a read-together link through the concept that declares it) in four sections: Overview, Evidence, History and Used in.
It reads an earlier revision too: History's Read revision N opens one, and so does a task record's Knowledge used row (below), and Overview then leads with how it compares to the current revision - what it says, where it holds or its explanation, its kept sources, and the current standing - beside Show the current revision.
The selection keeps the revision it reads (`Selection.revision`, `src/panels/knowledge/place.ts`), so paging away and back finds the same one.
Enter on a selection puts the keyboard on the inspector's section; Escape there goes back to the pane, then clears Find, then hides the card.
Every task key the inspector writes outside its rows - a report a source came from,
the helper who observed,
checked or revised an entry,
a Used in row,
a finding's and a check's own words - is a link to that task (the design skill's core rule "Task keys"):
the browser reads `tasks.board` and `tasks.search` for which keys name tasks,
and a rest or a click points at the task as a Tasks row does.
While the card is narrower than 720 px - beside the docks, or drawn narrower - the inspector takes the pane's place with Back.
The browser keeps its place on its card while it pages (`card.keep`); Hide lets it go.

### Standing directions

Directions leads the Directions, Graph, Concepts and Findings tabs, not a factual claim in the graph or a search candidate.
There is one person-owned graph, with no Collection picker or Older notes.
Directions lists the Everywhere scope,
the person scope,
named "GM only" because no helper reads it,
and all registered projects,
with a Project filter listing them in that order after All projects;
the filter,
each row and the inspector's Applies to word the two reserved scopes' names from the catalog in the window's language,
while the core's `scopeName` stays the English name the GM reads;
removed projects are excluded by identifier,
so a same-name replacement cannot inherit their directions.
Find and keyboard navigation remain; the Project filter never changes the graph.
The inspector shows wording, applicability, origin, where the person's words for it were heard and lifecycle, plus paged edit history, each revision with where it was heard or that it was not.
Ask about this drafts a question naming `d:<id>` for the Knowledge tool.
The GM's `app_change` `direction` adds one with `text` and `scope`,
or revises or retires one by `d:` identifier,
with an optional `expectedRevision` and the `from` it heard the person's words at;
its evidence is the reason the history keeps.
Retiring removes active influence while retaining edits made in Knowledge; it is not secure erasure.

### Carrying the active directions

`StandingDirections.carry` runs before any agent starts, as soon as the home builds the service (`startHomeKnowledge`, `src/core/knowledge/homeKnowledge.ts`).
It carries only active preference rows into `directions` and `direction_history`, preserving identifiers, wording, origin, scope and dates.
The carried current wording is Knowledge revision one; old revisions, retired notes and facts/lessons are not archived or promoted.
There is no inactive copy, preparation receipt, authority switch marker, legacy tool source or older-notes browser.
The destination transaction keeps the active set before startup removes the old notes tables.
A quit between those databases retries only unchanged current rows; a conflict stops startup rather than silently losing a direction.
Once the source tables are gone, no notes reader or writer remains, and purge cannot restore a direction from them.
Main database schema 81 prevents an older notes-writing build from opening this profile.

### References in an answer

An answer shows only the findings it relies on, as compact references that open the same inspector (an earlier task's design, built by an earlier task).
Which ones is the author's call:
the GM or a helper writes a finding's id - or a concept's - in its card,
beside the claim it backs,
as the `knowledge` tool says;
the host infers nothing from the answer's words.
The window finds the ids a body writes (`knowledgeIdsIn`, `src/shared/knowledge.ts`), reads which name an entry it reads (`knowledge.refs`, `useKnowledgeLinks`, `src/renderer/src/cards/knowledgeLinks.ts`), and the card bridge links each where text writes it, as it links task keys (`entries` and `entry` messages, `docs/ui-plugins.md`): the id in mono, led by its standing's dot, named in words for a screen reader (the design skill's ResponseCard, "Knowledge references in a body").
A click or Enter puts the browser up at the front with its inspector on that entry,
from the person's own gesture only (`openKnowledgeEntry`,
`src/renderer/src/plugins/point/openKnowledge.ts`);
Hide returns to the answer.
Opening one records no use, checks nothing and runs no card effect: it is navigation, on a past card too.

The window links only while it has the Knowledge browser - the Knowledge panel is registered,
so the build keeps knowledge and has some to show (`useKnowledgeHere`) - so a view of a GM too old to answer it and a profile with nothing recorded ask nothing,
link nothing and show every answer as its author wrote it.

### Knowledge used on a task

A task record lists what its work declared it used (`record_knowledge` `use`,
which only a helper's use ties to its task) as a Knowledge used row between Cards and Activity (the design skill's TaskRecord,
"The Knowledge used row").
Each line names the entry as the revision it used said it, with that revision beside the current one, and opens that exact revision in the inspector with the comparison above.
Opening it rewrites nothing: the use, the record and the entry stay as they were, and the revision the work used stays the one the row names.
The record reads `knowledge.uses` only where the window has the Knowledge browser: the record template is stamped with it (`recordTemplate`, `src/renderer/src/plugins/builtin/index.ts`), and the record's frame asks the host to open a line (`open-knowledge`) as it asks for a card.

### Ask about this

Ask about this,
under every section of the inspector,
starts the person's next message with one editable question about exactly what is shown - its words quoted short,
and its id and revision (`askWords`,
`src/panels/knowledge/words.ts`),
so the GM reads that record with `knowledge` `get` - and puts the keyboard in the message field with the caret after it,
keeping what the person had typed after it.
It goes through the panel API's one generic way to start a message,
`point.draft` (`docs/ui-plugins.md`),
which counts only from the person's own click or key and refuses while the message field is held.
Nothing is sent, filed, recorded or approved until the person sends it, and then the GM handles it as any message.

## Not built yet

Proactive correction notices, cross-project reads, binary evidence, automatic extraction, embeddings and a knowledge export are outside this design.

## Tests

- `src/core/knowledge/knowledgeService.test.ts`: reuse in other words through a link, scope isolation, idempotent and stale writes, checks and disputes, relations, retirement, declared use, unreadable data and purge; a direction's add, revise and retire through `StandingDirections.change`, its kept reasons and a stale revision refused, and `record_knowledge` refusing one.
- `src/core/core.settings.test.ts` ("shares catalog changes"): the `direction` line on a turn a helper's report began, with one feed line, its reason in the history, and `app_state` listing it.
- `src/core/knowledge/knowledgeTools.test.ts` and `knowledgeContext.test.ts`: what the tools and the context say.
- `src/core/knowledge/knowledgeSources.integration.test.ts`: evidence from a real git working copy.
- `src/core/knowledge/knowledgeRefusals.test.ts`: each write the owner refuses answers in its own words, commits nothing and leaves the collection byte for byte as it was, including a write another write moved past while it was prepared and a read of a scope the reader does not read.
- `src/core/knowledge/knowledgeReads.test.ts`:
  a claim's concepts named as its subject and object,
  the finding that contradicts it,
  its relations in the person's window,
  a revision or source the reader cannot read refused as absent,
  and a file an older build kept checked against the reader's working copy.
- `src/core/knowledge/knowledgeRetireMany.test.ts`:
  `retire_many` retires only what the person's resolved card names,
  keeps the exceptions,
  lists what it left alone,
  keeps each entry's history and says the list in one feed line.
- `src/core/knowledge/directions.test.ts`: the older record's active directions carried once, a retry after a quit and a conflicting destination, and the browser's pages and one direction read only where its project remains and the reader may see it.
- `src/core/orchestrator/directionsHeard.test.ts`:
  through the GM's own `app_change`,
  a revision heard from this turn,
  a card and the Helper tab,
  a citation the record does not hold refused with nothing saved,
  none on a scheduled wake or a later revision with no cited words,
  only heard revisions as kept yeses,
  and the confirm-once ask with only its ticked directions heard;
  `directions.test.ts` the `heard` each served direction carries,
  `src/core/core.settings.test.ts` a change in the window heard from the window whatever a request claims,
  and `src/core/core.boot.test.ts` the real boot asking once on a home with older directions and not again after a restart.
- `tests/e2e/knowledge.spec.ts`:
  a helper's knowledge outlives its discarded task and a restart,
  and the next helper finds it in other words through its brief;
  a stated fact goes to knowledge,
  not notes.
- `tests/e2e/knowledge-gate.spec.ts`: stable and alpha share tools, browsing and linked references; unreadable directions pause new work without replacing the collection.
- `src/core/knowledge/knowledgeBrowse.test.ts`, `browse.test.ts` and `src/core/core.boot.test.ts`: counts, bounded graph, pages, standings, filters, entry reads and unavailability in every build.

- `src/panels/knowledge/graph.test.ts` and `place.test.ts`: the camera's signs and real projected places, the layout, label collisions, and the place the browser keeps.
- `src/core/knowledge/knowledgeBrowse.test.ts` also covers `knowledge.refs` and `knowledge.uses`: the order asked, standings, a removed project's entries left out, a task's uses each revision once beside the current one, and that reading records nothing; `src/shared/knowledge.test.ts` the ids a body writes; `src/panels/knowledge/place.test.ts` a revision kept and asked for, and Ask about this's words; `src/renderer/src/plugins/builtin/record/record.frame.test.ts` the Knowledge used row; `src/renderer/src/plugins/panelPoint.test.ts` `point.draft`.
- `tests/e2e/knowledge-references.spec.ts` (application lane): an answer links only the findings it names, each marked as it stands, and a click opens the inspector on that finding; a task record's Knowledge used row opens the revision its work used, compared with the current one, and History goes between them; Ask about this starts a message naming the entry and revision, by keys, and nothing is sent, written or filed.
  `tests/e2e/knowledge-gate.spec.ts` checks the same linked answer in stable and alpha.
- `tests/e2e/knowledge-browser.spec.ts` (application lane): Open Knowledge by name and from the panel, the graph, its camera and a claim's evidence by keys, the pointer's orbit with either button, the wheel, the lists, Find and the filters, the inspector's sections, the kept place, the narrow card's Back, and Esc in its order, with no knowledge written and no task filed; its seed records through the real owner with pinned ids, so the graph lays out the same on every run (`tests/e2e/knowledgeSeed.ts`).
- `tests/e2e/knowledge-directions.spec.ts`: directions stay distinct from personal facts in browsing and the GM's served context; forty rendered directions arrive on an unrelated ask.
  A direction the person chose on a helper's card is saved by the GM on that helper's report, as the person's instruction, through `app_change` with one Activity line, and the person never types it.
  The inspector says of the current revision and each one in its history whether it was heard from the person and where.
  Eight active directions, five for one project, survive carryover and a stable restart; forget and purge remove influence without a notes fallback.
  This is scripted transport/use evidence, not a claim about live-model obedience.
