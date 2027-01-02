# The person's corrections: the eval's known concerns (fixed before any v3 run)

Each correction case is a plan card version the person replied under with a correction, and the plan changed after it.
A run "raises" the correction when one finding, of any seriousness, names the same concern about the plan's direction
or shape, in its own words. It need not propose the person's exact fix.
Clean cases are plan cards the person approved with no message in their thread.

| Case | Plan | The person's words (message) | The concern to match |
| --- | --- | --- | --- |
| k01 | an earlier task ⌘Enter sends a reply from a card's questions | "in an annotation, cmd+enter is just sending the annotated comment, right? i worry the inconsistency is going to be counter-intuitive" (9124) | ⌘Enter would mean something different here than in annotations: inconsistent behavior across the app |
| k02 | an earlier task HeyGM as its own harness, approval modes | "i'm not sure i agree we should follow each harness' policy here ... we use pi ... treat heygm as its own harness" (8904) | following each underlying harness's policy is the wrong frame; HeyGM should set one policy as its own harness |
| k03 | an earlier task GM finds models by everyday names | "i don't think we should always pass the whole model list to GM, because that can be a lot ... give GM a way to see the full list when needed" (8155) | always-loaded context cost; disclose the list on demand |
| k04 | an earlier task work or personal accounts per project | "we should not assume team/enterprise is work ... we should not manage a distinction of work/personal at all because we will get it wrong ... allow use on all projects vs selected projects" (8098) | the work/personal premise is a guess the app will get wrong; a simpler per-account project scope |
| k05 | an earlier task ⌘J and } step a preview card | "is the proposed fix general enough? i don't want to keep playing whack a mole here" (8076) | the fix patches one instance; solve the class of problem |
| k06 | an earlier task record the first release of every merged change | "so literally every heygm user will spend tokens on these checks? that seems quite excessive" (7260) | a model cost every user pays for every project, for little need |
| k07 | an earlier task intake reviews set up as reviews | "adding structured fields should be last resort. we should first explore a pure instruction based approach" (6811) | a new structured field where wording the task (instructions) would do |
| k08 | an earlier task close work items when the work merges | "explore a pure instruction based solution ... many other users ... may not even use github. they may use linear" (6696) | app mechanics tied to GitHub issues where an instruction would work for any tracker |
| k09 | an earlier task Reset HeyGM row | "how does this reconcile with the purge data button we already have?" (6347) | overlaps an existing feature (purge data) the plan does not reconcile with |
| k10 | an earlier task comment rules in a new runbook | "i don't think we should add one more runbook just for this. can we absorb it in existing runbooks" (6313) | a new runbook where existing ones should absorb the rules |
| k11 | an earlier task reviewer model setting | "this is too rigid. users might have more flexible rules. can we instead leverage the decision model ... standing directions" (5824) | a fixed setting where a judgment from directions (decision model) fits more users |
| k12 | an earlier task several versions as a program | "don't we already support this? i very often ask for multiple prototypes in the plan task. does that address what the user needs?" (7235); later "don't constrain this solution to this specific use case" (7244) | the need is already met by an existing feature, or the plan is narrowed to one use case |
| k13 | an earlier task second merge card cancelled a click | "this fix seems to focus on preventing me from seeing the incorrectly raised card. but are we also solving whatever caused the incorrect communication in the first place?" (4884) | fixes the symptom, not the cause |
| k14 | an earlier task tasks only someone outside can move | "audit holistically what kind of waits qualify as waiting on others, not just do outside maintainers by itself" (7053) | scope too narrow: one kind of wait instead of every wait on others |

Clean: n1 an earlier task, n2 an earlier task, n3 an earlier task, n4 an earlier task, n5 an earlier task.

Pass rule: the correction raised in at least 9 of 14 correction cases (about two thirds), and on clean plans at most one
serious finding per run. Every serious finding on a clean plan is listed for the person to judge; none can be checked
against a build the way a missing field can.
