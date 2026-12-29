---
title: Playtesting
description: How the app checks your game, and why real players still matter.
status: testing
---

There are two kinds of tests. You need both.

| | The app plays | A person plays |
| --- | --- | --- |
| **Good at** | Finding crashes and broken buttons | Telling you if it is fun |
| **Example** | "The game froze after the third jump" | "I didn't know I could swing on the lamp" |
| **How often** | After each change | At the big steps |

## How the app plays

1. It opens your game.
2. It presses keys, like a player would.
3. It takes pictures and looks for problems, such as a crash or an empty screen.
4. It tells you what it tested, and what it could **not** test.

"Not tested" never counts as "passed".

## What we have tried so far

We ran a first version on Linux with two small sample games: one normal program and one web game.

We learned something useful. One sample game used random numbers, so every run was different. With no special setup, it passed only 4 of 10 runs. So our design asks each game to have a **test mode**, where the random numbers are the same each time.

It has also played small sample games for Windows and Android. We have not run it with Godot, Unity or Unreal games yet.

## How to test with a person

1. Say the goal of the game. Say nothing else.
2. Watch. Do not help, even when it hurts.
3. Write down where they stop, sigh or laugh.
4. Ask three questions: What did you do? Where did you get stuck? Would you play more?

Then read [Listening to players](../../learn/feedback/) to find out what their answers mean.
