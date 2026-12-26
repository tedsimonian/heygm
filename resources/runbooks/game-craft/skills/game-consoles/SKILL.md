---
name: game-consoles
description: "Take a game to Xbox, PlayStation, Nintendo Switch or Steam Deck: what to build in early, what can be tested on a computer, how to sign up with each console maker, and how a console release is checked. Use when a game may come to a console, needs a dev kit, or failed a console maker's check."
---

# Bring a game to a console

The game itself is made the same way as for a computer, phone or browser: the same idea, fun, art and tests. Three things differ:

1. **The maker must let you in.** Console tools come only after the maker accepts the person.
2. **The game must behave well on a TV** with a controller, a sleep button and several players' profiles.
3. **The maker checks the game** before it can be sold. This is called certification.

HeyGM guides. It never signs up, signs, uploads or submits for the person.

## Two rules before anything else

- **Secret papers stay out of the chat.** Console makers have people sign a promise to keep their tools and papers secret. Do not ask for those papers, open them, or read console code from the maker's kit, unless the person says the maker allowed it. An AI model is often an outside service, so the person asks the maker first. Keep the console part of the project out of any public repository. This skill uses only public pages.
- **Never guess a hidden rule.** If a public page does not say it, answer: "You will see this after they accept you."

## 1. Plan: ask early, build later

Ask once which consoles the game may come to, when platforms are chosen. "Maybe later" is a fine answer.

- **Finish the computer version first**, unless the person has a reason not to. It is the quickest one to change and test, and most of the work carries over.
- **Check that the engine can get there** before much is built. Open [engines](references/engines.md). Changing engine late means building again. This is a fact to show, never a reason to push an engine.
- **Start the sign-up early**, because waiting for an answer can take longer than the work. Open [makers](references/makers.md) and read only the consoles in use.
- **Suggest an order, and let the person choose.** Steam Deck needs no new sign-up if the game is on Steam. Xbox can now use an ordinary shop-bought Xbox for testing. PlayStation and Nintendo need a yes first. If players are mostly on one console, start there.
- If the person cannot get in, or the engine cannot get there, a porting company or a publisher with console access can do it. Compare several, and ask for games they already shipped.

## 2. Build: habits that make a console easy

These also make the computer version better, so do them from the first playable piece:

- **Everything works with a controller alone**, menus and typing names too. Open gamedev-craft-controls.
- **Button pictures match the controller in hand.** Keep them in one table, so each console can have its own.
- **Text can be read from a sofa.** For Steam Deck, letters must be at least 9 pixels tall at 1280x800, and 12 is better ([Valve](https://partner.steamgames.com/doc/steamhardware/compat)). Use larger text on a TV and offer a size setting.
- **Keep the edges clear.** Some TVs cut them off, so let important things sit further in.
- **One small layer for each console's own jobs**: saves, player profiles, achievements, friends, store and sleep. Game rules never call a console directly. Do not build the layers for consoles nobody has chosen.
- **Saves belong to a player**, and an update can still read old ones.
- **Set a budget for the weakest console** and measure on it. A strong computer hides trouble. Open gamedev-craft-frame-pacing.

## 3. Test: three places

**On the person's computer, now.** It cannot prove the game runs on a console, but it finds much of what gets games sent back. Play the packaged build with only a controller:

| Do this | It should |
|---|---|
| Start, play, save, quit and return with no keyboard or mouse | Never need them |
| Unplug the controller in a fight, then in a menu | Pause, say so, and go on when it returns |
| Plug in a second controller and press buttons | Not take over the first player's game |
| Put the computer to sleep for ten minutes while playing, loading and saving | Come back with nothing lost |
| Turn off the internet at the start, then while playing | Explain kindly, and keep offline play working |
| Fill the disk, or stop the game while it saves | Keep the last good save |
| Open and close every menu very fast | Not crash or get stuck |
| Load the slowest place | Show progress. Xbox fails a loading screen that lasts over 2 minutes without progress, or over 3 minutes with it |
| Finish every mode and earn every achievement | Be possible |
| Look for other consoles' names and buttons in text and pictures | Find none |

The Xbox limits and most of these checks come from Microsoft's public [rules](https://learn.microsoft.com/en-us/gaming/gdk/docs/store/policies/console/certification-requirements) and its list of [why games fail](https://learn.microsoft.com/gaming/gdk/docs/store/policies/console/console-topfailingtestcases). There, crashes, freezes and long loads are the top reason, at 38%, and parts that cannot be finished come next, at 14%. Sony and Nintendo do not show their lists in public.

**On a real console, after the yes.** The person starts these runs. Measure speed, memory, heat over a long session, sleep, and changing player profiles. Test each model that will be sold, the weakest first.

**With people.** Someone who never saw the game plays it on a sofa with a TV.

Write "tested on console" only when it ran on that console. A computer run is "tested on a computer". Anything else is "not tested".

## 4. Launch

1. Check the maker's newest rules on its own site, because they change.
2. Get the **age rating**. One free form from [IARC](https://www.globalratings.com/milestones) covers digital games on Xbox, PlayStation and Nintendo. A disc or cartridge may need another.
3. Get the store page, pictures and achievements ready, in each language the game speaks. Open game-languages if it is available.
4. Submit early. Plan for **at least one "no"**: fix every point in the report, test near each fix, then send it again. Do not promise a launch date to players before the yes.
5. Prepare the first update before launch. Updates are checked too, so a fix reaches players later than on a computer.

Tell the person what the store takes before they choose it. Give no tax, law or company advice. Suggest checking their country's rules, and an accountant or lawyer if they need one.

## If the game was sent back

Sort the report's points into: must fix, should fix, and only a note. Make each one happen again before you fix it. If it cannot be made to happen, the person asks the maker's testers for steps. Ask the person to describe the point in their own words if the report is secret.
