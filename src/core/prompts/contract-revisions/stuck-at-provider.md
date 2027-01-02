# A task stuck at its provider asks the GM

Approved by the person with "Approve and build" on direction A: "Ask the GM, and stop the retry after three identical refusals".
Before, a helper's guidance was retried at its provider forever, and the GM heard only that the host keeps retrying.

After the same provider refusal three times in a row the host stops retrying and keeps the guidance, and the GM hears it once in the new `provider-stuck` wake, which names the ways that can work.
update_task gains a top-level `unstick` parameter: `restart` continues the task in a fresh conversation, and `move` moves it to the app's pick off the refusing provider, which the GM may do without the person's words for a stuck task only.
The wake is the rule's one home; the parameter's description says only what each value does.
The parameter description adds about 30 tokens to the GM's fixed context; the wake's words are served only with the wake.
