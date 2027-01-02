# Declare only the person's own part

A plan, part 3, which the person approved with a careful review: a helper declared a merge card step for setup another open task was already doing in its own browser, with the person only signing in there.
The merge raised the step as a card of its own, and the GM could not take it down when it saw the other task carried the work.
The wording asked helpers to keep studio work with the studio, but named neither where that work goes nor what to do about work another task already owns.

What the studio and the GM are now told, in `emit_card`'s `required_actions` description (every role's emit_card and the card command's `--required-actions` carry it):

- Declare only the person's own part, such as a device in hand, a payment or a click only they can make, and ask for consent, not manual work, when consent is all you lack.
- Studio work goes in the story's `afterMerge`, website work a task's browser can do included: that task's browser asks for the sign-in it needs, so the sign-in is never declared.
- For studio work an open task already does, name that task's key in your report instead of declaring it or listing it in afterMerge; a person step another task also needs is still declared, with that step's `sharedId`.

A sign-in is not an example of a step to declare, since a browser task's hand-over already asks for it.
The open-task clause covers studio work only, so a person step two changes need still reaches the person through `sharedId`, and it keeps that task out of `afterMerge`, which starts only a task that has not started.

Home: the `required_actions` description alone; `prepare_change`'s "keep studio work in afterMerge" points at it and is unchanged.
The words cost about 80 more tokens on the `required_actions` description.
The three new sentences are protected entries under "what reaches the person" in both fixed-context tests.

Served sentences altered (`node scripts/served-sentences.ts`):

1. tool emit_card · required_actions: "Check available access and tools first, and whether the criterion already holds: declare no step already done; keep studio work with the studio and ask for consent, not manual work, when consent is all you lack." now ends at "declare no step already done." Mark: moved. "keep studio work with the studio" now reads "Studio work goes in the story's afterMerge, website work a task's browser can do included", and "ask for consent, not manual work, when consent is all you lack" now ends the new sentence "Declare only the person's own part, such as a device in hand, a payment or a click only they can make, and ask for consent, not manual work, when consent is all you lack."
2. command heygm-card-axi emit · --required-actions: the same sentence, served from the same description. Mark: moved, as 1.
