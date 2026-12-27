Adds game tests on the first mate's computer (`docs/playtest.md`): `inf:playtest:get`, `inf:playtest:look`, `inf:playtest:place`, `inf:playtest:answer` and `inf:playtest:forget`, each answering the whole `PlaytestView`, and the push `inf:playtest:changed`, which carries the same view.
The view's `system` names the computer's system, for the steps that install a missing engine, and is null where the app has none.
An ask's `holdsMs` is the longest a test holds the person's own screen, keys and mouse, and null when it never does; such an ask offers no yes for good.
A view whose home does not list this change gets no answer to `inf:playtest:get` and shows neither the question nor the Game tests section.
An older view shows nothing of a test, so a game waiting for a yes is asked only at a window that has this change, and is reported as not tested when nobody answers.
