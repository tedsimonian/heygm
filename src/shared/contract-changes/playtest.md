Adds game tests on the GM's computer (`docs/playtest.md`): `gm:playtest:get`, `gm:playtest:look`, `gm:playtest:place`, `gm:playtest:answer` and `gm:playtest:forget`, each answering the whole `PlaytestView`, and the push `gm:playtest:changed`, which carries the same view.
The view's `system` names the computer's system, for the steps that install a missing engine, and is null where the app has none.
The view's `android` says whether the person's own Android emulator was found and has a virtual phone, and is null until it is looked for or where no Android game is tested.
An ask's `target` may be `android`.
An ask's `holdsMs` is the longest a test holds the person's own screen, keys and mouse, and null when it never does; such an ask offers no yes for good.
A view whose home does not list this change gets no answer to `gm:playtest:get` and shows neither the question nor the Game tests section.
An older view shows nothing of a test, so a game waiting for a yes is asked only at a window that has this change, and is reported as not tested when nobody answers.
