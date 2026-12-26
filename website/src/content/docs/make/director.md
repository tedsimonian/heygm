---
title: The Director and the helpers
description: You talk to one helper. The others work in the background.
status: planned
---

You talk to **one** helper: the Director. Think of a film set. The director talks with you, and then tells the camera person, the actors and the sound person what to do.

## What happens when you ask for something

1. You say, *"Make the first jump easier."*
2. The Director turns that into a small job.
3. One helper changes the jump.
4. Another helper plays the level to see if it still works.
5. The Director shows you the before and after, and asks if you want to keep it.

## The helpers

| Helper | Job |
| --- | --- |
| Designer | Rules, levels and how the game teaches the player |
| Builder | Code |
| Artist | Pictures, models and animation |
| Sound | Sound effects, music and voices |
| Tester | Runs the game and looks for problems |
| Reviewer | Checks risky work with fresh eyes |

This list is our first design and may change.

## Hidden, but not secret

The helpers stay in the background, so you see one calm conversation. If you want to know more, you can click on a helper and watch what it does.

## Why a separate Reviewer?

It is hard to spot your own mistakes, and that goes for AI too. So risky work goes to a helper that did not write it. Anthropic describes this as an [evaluator and optimizer pattern](https://www.anthropic.com/research/building-effective-agents): one AI makes something, another judges it, and they repeat until it is good.
