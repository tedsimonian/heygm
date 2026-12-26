---
name: game-voice
description: "Plan, write, cast, make and check spoken lines for a game, with human actors, the person's own voice or AI voices. Use when a game may need voices, when lines sound flat or repeat too often, or before paying for any voice."
---

# Voices that sound like someone means it

Lines marked **Ours** are this project's judgment. Start from the pillars in `game-approach` and the approved story pages. Mixing and loudness belong to `gamedev-craft-audio`.

## 1. Decide if the game needs voices
Director Khris Brown's view is that no voice beats poor voice, and that fewer, better lines win ([interview](https://www.gamedeveloper.com/audio/q-a-veteran-director-khris-brown-on-the-secrets-of-great-voice-acting)). Offer four sizes, smallest first (**Ours**):
1. Text only.
2. Text with short sounds, such as a mumble or beep for each speaker.
3. A few voiced moments: the hero's effort sounds, warnings and one key scene.
4. Every line voiced.

Say what each means in lines, cost and rework. The person picks.

## 2. Give each speaker a voice page
Put it beside the character's approved story page (**Ours**):
- Who they are, what they want and what they hide.
- Sound: age range, pitch, speed, energy, accent only if the story needs it.
- Three words they use and three they never would.
- Two sample lines: one calm, one under pressure.

Describe the voice itself. Never ask for a real person's voice or "sounds like" a named actor. Two speakers who share scenes should be easy to tell apart with eyes closed. **Ours.**

## 3. Write lines for the ear
- Read every line aloud. Cut any part the picture already shows. **Ours.**
- A bark is a short line set off by an event. It should answer the event, tell the player something useful and sound like that character ([bark guide](https://howtowriteagame.substack.com/p/how-to-write-video-game-barks)).
- Write several versions of barks heard often. That guide practices with 5 to 10. Start there for the most common events, and one or two for rare ones. **Ours.**
- Let the most specific fitting line win, and remember what was said. Valve's system matches each line to facts about the moment, picks the line with the most matching facts, and stores what was used ([talk slides](https://cdn.fastly.steamstatic.com/apps/valve/2012/GDC2012_Ruskin_Elan_DynamicDialog.pdf)).
- Set a rest time per event, and let danger interrupt chatter. **Ours.**

## 4. Keep one line sheet
One row per line. The fields extend a [published voice sheet](https://gamedeveloper.com/audio/screen-play-documenting-voice-assets):

| Field | Example |
|---|---|
| id and file | `vo_guard_greet_01` |
| speaker | Guard |
| text | You again? |
| what just happened | The player spared him yesterday |
| said to, how far away | The player, two steps |
| how to say it | Tired, a little pleased |
| trigger, rest time | Player within 3 m, once a day |
| story page and version | Guard, version 4 |
| state | draft, approved, made, in game |

**The person approves the text before any voice is made.** A changed line means making it again. Use a rough read or silent captions to test timing first. **Ours.**

## 5. Make them

**With people**
- Hold auditions using real lines. Brown calls directing "mostly casting" and auditions any role over 20 lines.
- Give actors the scene, the line before theirs, and the distance to the listener. Keep file names and edit notes off their page ([two directors](https://www.gamedeveloper.com/audio/insights-into-audio-recording-from-two-voice-directors)).
- One person gives direction. Ask for a few different readings. Plan yells and death sounds with care for the actor's voice, and pay people for their time (Brown).
- Use a quiet, soft room and test it before the session. Record a few seconds of the empty room. **Ours.**

**With the person's own voice**
- It is free and honest. Same sheet, same room test. **Ours.**

**With an AI voice**
- State the likely cost and wait for a yes. Check that the plan allows use in a game that is sold, before making anything.
- Pick a voice whose natural style fits the part. ElevenLabs says a calm voice will not shout well, and advises making more than one take and choosing the best ([its guide](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices)). Read the tool's current guide first, because models change.
- Make one test scene with two speakers. Let the person listen before the full batch. **Ours.**
- Keep the voice name, model and settings in the asset record so later lines match. **Ours.**

**Consent, always.** Never copy a voice without that person's clear, written yes for this use. As a benchmark, the 2025 US actors' union game agreement asks for separate, specific consent for a digital copy of a voice ([law firm summary](https://technologylaw.fkks.com/post/102mewu/inside-the-new-sag-aftra-interactive-media-agreement-new-standards-for-ai-and-di)). Keep the proof with the asset record. This is not legal advice.

## 6. Give every line text on screen
From the [Xbox caption guideline](https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/104):
- Name each new speaker, and do not rely on color alone.
- At most two lines at a time, about 40 characters each, on a solid background the player can adjust.
- Let players make text at least twice the guideline's minimum size.
- Have captions on, or easy to turn on, before the first sound.
- Caption important sounds that the picture does not show, such as footsteps behind a door.

Give voice its own volume control. Captions must match the spoken words. **Ours.**

## 7. Check
**A script can check:** every approved line has a file and every file a line; names match the sheet; no clipped or silent file; every line has a caption; every file has a license or consent record; no line uses an out-of-date story page.

**A person must listen:** is it clear over the busiest scene, does it sound like that character, does the emotion fit, and is it still welcome after 20 minutes? An agent that cannot hear says "not listened to". It never says "sounds good".

Try it with sound off too. The player should still know what to do. **Ours.**

## What the evidence says
In one study, 31 people rated a human voice more likeable, more expressive and easier to understand than an artificial one. Ratings of the character itself did not clearly change ([2017 study](https://www.isca-archive.org/interspeech_2017/cabral17_interspeech.pdf)). It used older technology and short clips, not a game, so test with your own players.

## Hand back
The size chosen, voice pages, line sheet, test scene, cost used, records, and what nobody has listened to yet.
