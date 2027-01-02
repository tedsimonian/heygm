# A Claude helper's background command wakes it

An earlier task found that Claude helpers waited on their own background commands with `until ! pgrep -f ...` loops: 142 such loops ran in 78 tasks over 14 days, and two copies of one loop matched each other's shells, so neither ended until a 15-minute limit.
The Claude client's own text suggests a Monitor with an until-loop, while Pi helpers are already told that a long command's result arrives as their next message.
The person chose to give Claude helpers the same rule on an earlier task's card.

What a helper is now told:

- A Claude helper's backend note, in both its tools and commands forms, adds after the pull request check sentence: "A command you started in the background wakes you when it ends, so keep working or end your turn; never wait on it with sleep, pgrep or an until-loop, in your bash or a Monitor."

Home: the Claude case of `helperBackendNote` (`src/core/pi/piResources.ts`); Pi's note keeps its own wording, and the GM's text is unchanged.
A Claude helper's fixed context grows by about 40 tokens; the GM's is unchanged.

Served sentences altered: none; the sentence is added.
