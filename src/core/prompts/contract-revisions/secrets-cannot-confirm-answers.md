# Secrets answers where no use can be allowed

An approved plan, the person's pick "Keep it for your sign-ins; turn off the studio's part and say why": on a computer that keeps Secrets but cannot confirm the person, with no phone or Mac set up to approve secret uses, no helper's use that needs a new approval can be allowed, so asking only for a card that offers Not now was a dead end; a use a saved Allow or the task's own allowance covers still runs.
What Secrets answers the studio and the GM now says so before any card.
The studio's `check` answers the new typed problem `confirmation` for a run only the person's card could allow, with words saying nothing was asked and to report that the work needs the secret; a run a saved decision already allows still answers `allow`, and one the task's own allowance covers answers as before.
`inject` of such a run answers `unavailable` with `reason: "confirmation"` on its receipt and the same reason in its help, and raises no card.
A new ask to keep a secret, the GM's `ask_secret` among them, and a new bring answer `unavailable` with words to say so in a report, and raise no card; asking again for one already waiting still answers that it waits.
A computer that runs work hears the same answers when it lists `secret-use-confirmation`, and `unavailable` with no reason when it does not.

Each rule has one home: the words are host answers in `src/core/secrets/commandWords.ts`, read when asked, and the helper's line at task start and every tool description are unchanged.
The fixed context does not grow; only answers to those calls carry the new words.
