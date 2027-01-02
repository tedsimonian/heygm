# An approved validation write waits at the version it starts at

A validation write the person approved used to need a new request and a new approval after every commit or plan revision, though its request, body and scenario were unchanged: on an earlier task the person approved the same two writes four times.
An earlier task keeps such a write's reviewer clearance and the person's yes across commits, runs and rewordings of other scenarios, so the write now waits at the newest version for a review of that version instead of being asked again.

What the GM is now told:

- The `careful-unreviewed` wake names the version the write waits at, not the version it was asked at: "whose effect … waits at <head> for a review at that version to clear it". Its home is that wake.
- The studio status line for the same wait reads "effect … waiting at <head>, which only a review at that version clears". Its home is the studio status the host serves.

What a helper now reads:

- The careful-change skill's effect paragraph names the validation write as a second exception beside the prerequisite publication, and says a check's approval covers its one run at the version it started at. Its home is that skill; the refusals of a repeated request and of a start before a review of the current version say the same at the moment of the call.

What a reviewer now reads:

- The Careful live validation paragraph of the review brief adds one sentence: "A validation write asked at an earlier version keeps its clearance and the person's yes only while your newest review names it, so list its id in effects again in each later round that still clears it." Its home is that paragraph, beside the rule for the effect ids a review lists; without it, a later round that leaves the write out takes back an approved write, and nothing asks again.

The host keeps only typed facts: the write's request, its scenario as asked, the newest review's clearance and the version the write started at.
The GM's fixed context does not grow: the wake and status words are served only when their wait exists, and the skill is read when its work comes. The reviewer's brief grows by the one sentence above, served only in a Careful review.

Served sentences removed or altered (`node scripts/served-sentences.ts`), against the base this change builds on: none in the GM's or a helper's fixed instructions.
The wake and status words above are served only when their wait exists, so that listing does not read them; their old and new forms sit in `src/core/orchestrator/carefulReview.test.ts`.
