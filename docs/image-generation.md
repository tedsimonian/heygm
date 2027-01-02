# Image generation

A helper makes a picture its work needs,
such as an icon,
a sprite or an illustration,
with its `generate_image` tool:
OpenAI's image model through the person's Codex plan,
or xAI's Grok Imagine through their Grok subscription,
counted on that plan's allowance;
or OpenAI's image model, with Google's as its backup, through their OpenRouter account,
paid from its balance.
HeyGM picks the service and its model at each call, and the next one when that is not available; neither the person nor the helper names one.
The Image generation list in Settings > Intelligence, after Web search, names where a helper may make pictures, each with a switch.

## The list

- **Codex**: the person's Codex plan, counted on its allowance; prompts and pictures go to OpenAI.
  Shown only while a Codex account that is on and whose plan is not Free is connected, here or on a computer that runs work.
- **Grok**: the person's Grok subscription, counted on its allowance; prompts and pictures go to xAI.
  Shown only while a Grok subscription sign-in that is on is connected, here or on a computer that runs work; a Grok API key, which xAI bills per picture in dollars, never shows it or makes pictures.

- **OpenRouter**: the person's OpenRouter balance, which each picture costs a few cents of; prompts and pictures go to OpenRouter, which passes them on to OpenAI,
  or to Google when OpenAI is not available.
  Shown only while an OpenRouter account that is on is connected, here or on a computer that runs work.

The Codex and Grok rows start on.
The OpenRouter row starts off, because each picture costs money: turning it on is the person's yes to that (`imageRowAllowed`).
`SettingsStore` is the one writer of the choice (`getImageGeneration`,
`setImageGenerationRow`) under the key `image-generation`,
which keeps only a row the person switched;
a row never switched is as it starts,
and a row a newer build added is kept as it is.
The renderer reads and writes it through `gm:settings:image-generation:get` and `gm:settings:image-generation:set` (`src/shared/channels/settings.ts`),
and the list is drawn by `ImageGenerationSection.tsx`,
read again whenever the accounts or allowance readings here or on a computer that runs work change.
The rows shown and their switches are one function, `imageGenerationView` (`src/shared/imageGeneration.ts`); with no row the list takes no room.
Each row is a Settings row with a switch, so Tab reaches it and Space turns it on or off.
A view from before the `grok-pictures` change (`src/shared/contract-changes/grok-pictures.md`) reads the row ids as a closed set,
so it gets the list without the Grok row,
and a view from before `openrouter-pictures` without the OpenRouter row (`pictureRowsFor`,
`src/core/connection/grokPicturesCompatibility.ts`).

The phone shows no Image generation list: turning it on or off stays on the computer (`docs/ios.md`).

## Which helper is served the tool

A helper session is served `generate_image`,
and one line saying it may make pictures with it (`HELPER_PICTURES_LINE`,
`src/core/orchestrator/studioSession.ts`),
when it opens and all of these hold (`studioImages`,
`src/core/orchestrator/studioImages.ts`):

- the computer the helper runs on has an account whose row's switch is on,
  that is on and that no refusal for its plan marked:
  a Codex account whose plan is not Free,
  a Grok subscription,
  or an OpenRouter account (`imageAccountServes`,
  `src/shared/imageGeneration.ts`);
- the helper is not an unsafe data reader, which writes no file;
- on a computer that runs work,
  that computer's hello lists the `image-generation` change (`src/shared/contract-changes/image-generation.md`),
  and its Grok subscriptions count only when its hello also lists `grok-pictures`,
  and its OpenRouter accounts only when it lists `openrouter-pictures`,
  so an older computer is never served either.

The home reads each computer's accounts and allowance the same way, through the computer port's `signIns` side (`ComputerPort.atMachine`, `src/core/computers/computers.ts`): its own as they stand, another computer's as it last said them.
After the home restarts, a computer says them again as it connects, and a resume there asks for them first, so a helper opened there again is served as before.
A conversation the home opens there again after either side restarts keeps `generate_image` as it opened with it (`docs/work-mode.md`,
"That computer restarts"),
so the tool never drops and comes back with the instructions unchanged.
OpenAI's Free plans make no pictures; the Codex usage reading names them `free` or `free_workspace` (`isFreePlan`).
A plan not yet read is not called Free, and the provider's own refusal then stops the call.
A request refused for the account's plan marks that account (`PlanRefusals`, `src/core/image/imageService.ts`) until its plan reading changes, for as long as the app runs; the computer whose account it is keeps the mark and tries that account no more meanwhile.
Here the mark also stops serving the tool and showing the row for that account. xAI's 403 on a picture request is its refusal for the plan, and marks a Grok subscription the same way, but a Grok reading names no plan, so that mark lasts until the app restarts and hides the Grok row and the tool for that account until then.
On a computer that runs work the home decides serving and the row from that computer's own readings, which carry no marks, so a marked account there keeps the tool, its line and the row, and each call there answers with the plan words and sends nothing.
After an app restart the marks are gone, so one more request per marked account goes out before its refusal marks it again.

The allowance is read at each call, not when the session opens (`imageAccountDraws`): a Codex account may make a picture only while its allowance is left or it keeps going on credits (`answersOnCredits`); a Grok subscription only while the Grok meter's shared credits window (`GROK_CREDITS_WINDOW`, `src/core/quota/providers/grok.ts`) was read with credits left.
Past that pool xAI draws the account's prepaid credit, so a Grok subscription with no meter reading makes no picture.
An OpenRouter account may make a picture until the spending budget the person gave it, if any, is spent (`docs/quota.md`, "A spending budget").

## One call

`generateImage` (`src/core/image/imageService.ts`) runs a call on the helper's own computer and never throws:

1. It refuses before anything is sent: an empty prompt, more than 5 reference pictures, a path that is not a new `.png`, `.jpg` or `.jpeg` file inside the working copy or task folder, a transparent background on a JPEG path, a reference that is not a whole PNG, JPEG or WebP picture inside those folders (`readPicture`, `src/core/pictureFormat.ts`), or references larger than 50 MB together, OpenAI's bound on one request's input (`src/core/image/pictureFiles.ts`).
   A path is resolved through its real folders, so a link never leads out.
2. It orders the accounts that may draw (`imageAccountsToTry`):
   the helper's own Codex account or Grok subscription first when it has one,
   then Codex accounts with allowance left,
   then Codex accounts on credits,
   then Grok subscriptions,
   then OpenRouter accounts, the helper's own one too, so a plan already paid for is used before a picture costs money. xAI answers only JPEG pictures and has no transparent background,
   so a `.png` path or a transparent background goes to Codex or OpenRouter (`imageRowMakes`).
   With none it names why for each row in fixed words,
   OpenRouter only while an account of it is on:
   the switch is off,
   the picture is one Grok cannot make,
   the plan is Free or was refused,
   the Grok meter was not read,
   or the allowance is spent;
   with every switch off,
   or no account on,
   it says that alone.
   A home that cannot be asked for the switches has words of its own, and nothing is sent.
3. Before each later account it reads the switches and that account again, so a switch turned off or an allowance spent meanwhile stops it.
4. On a Codex account it runs one picture session (`runCodexImage`,
   `src/core/pi/codexImage.ts`),
   on the cheapest Codex model work may use,
   at low thinking;
   on a Grok subscription or an OpenRouter account it sends one request (`runGrokImage`,
   `runOpenRouterImage`,
   below).
5. A Codex account with no Codex model in use or no picture session to open is passed over without a request; "no Codex model is in use" stands only when no other account drew.
   Of the requests sent,
   a failure that is the account's or the service's passes the call to the next account (`passesOn`):
   a limit,
   a plan without pictures,
   a balance too low,
   a limit on the key used up,
   a key refused,
   a service that is down or fails,
   and a picture tool or model the Codex backend does not take.
   A declined prompt,
   a request xAI or OpenRouter calls wrong,
   an answer with no picture and a call out of time are the picture's own and stop it,
   so another service is never a way around a refusal,
   and the helper reads fixed words for it,
   never the provider's.

The picture is checked to be a whole picture in the path's format and written as a new file that never replaces one (`writeNewFile`),
and the answer names the service that made it and gives the path,
the size,
whether it has transparent pixels,
and the picture itself for the helper to look at.
To change it, the helper calls again with it as a reference and a new path.

## The picture session

`runCodexImage` opens a one-turn Pi session with no tools of its own,
from the drive's root so no path of a working copy leaves with it,
told only `IMAGE_INSTRUCTION`;
its one prompt is the helper's prompt,
with the reference pictures attached.
The session,
its runtime proxy and its run are the ones Codex web search uses (`src/core/pi/hostedToolSession.ts`);
the proxy rewrites each request body (`imagePayload`):
the hosted `image_generation` tool as its one tool,
with `output_format` `png` or `jpeg` as the path names and the asked background and size,
which the backend may answer with another size;
`tool_choice` `required`;
and `store` false,
so nothing is kept with the provider.
The tool names no picture model: the Codex backend picks its own, so a picture model that OpenAI retires in its API needs no change here.
Never add a name:
OpenAI's API takes `gpt-image-2.6-sunburst` and `gpt-image-2.6-flare`,
but the Codex backend has refused both in this tool ([openai/codex#59890](https://github.com/openai/codex/issues/59890)).
Pi drops hosted-tool items from the assistant message, so the proxy reads the provider's own stream events (`ImageCapture`): the picture is the base64 `result` of the finished `image_generation_call` item.
An error in the stream is read by its code only: a moderation refusal, a limit, an unsupported request or a plan without image generation each have fixed words.
A call takes at most 5 minutes (`IMAGE_TIMEOUT_MS`).

Only the prompt and the reference pictures leave the computer, to OpenAI.

## The Grok request

`runGrokImage` (`src/core/image/grokImage.ts`) sends one request to xAI's images API, `https://api.x.ai/v1/images/generations`, or `images/edits` with the reference pictures as `data:` addresses, with the account's own subscription sign-in as Pi resolves it, the one the Grok meter reads with.
Its body (`grokImageBody`) asks for `grok-imagine-image-2.0` at `quality` `low` and `resolution` `1k`, one `b64_json` picture, and the size as an aspect ratio: `1:1`, `3:2` or `2:3`, and none for `auto`, which lets the model choose. xAI answers a JPEG; it has no PNG setting.
A status is read by its code only: 403 is the refusal for the plan, 402 and 429 a limit, 400 and 422 an unsupported request.
An API-key sign-in sends nothing.

Only the prompt and the reference pictures leave the computer, to xAI.

## The OpenRouter request

`runOpenRouterImage` (`src/core/image/openRouterImage.ts`) sends one request to OpenRouter's images endpoint,
`https://openrouter.ai/api/v1/images` ([its guide](https://openrouter.ai/docs/guides/overview/multimodal/image-generation)),
with the account's own key.
Its body (`openRouterImageBody`) asks for one picture from `openai/gpt-image-2.6-flare`,
the model OpenRouter's own image tool uses by default,
in the path's format,
with the asked background,
the size as an aspect ratio as for Grok,
and the reference pictures as `data:` addresses in `input_references`.
It always names `quality` `medium`, because the quality alone can change a picture's price by ten times.
A status is read by its code only:
401 is a key refused,
402 a balance too low,
403 a prompt declined,
429 a limit,
400,
413 and 422 an unsupported request,
and 404 and every 5xx a model that is not available.
With a 402 or 403,
the code in `error.metadata.limit_source` ([its page on limits](https://openrouter.ai/docs/api/reference/limits)) tells a limit set on the key or its workspace from an empty balance,
so the person hears which one to raise.

When that model is limited or not available,
the same call asks the backup,
`google/gemini-nano-banana-3`,
within the same 5 minutes:
another company's model,
so one company's outage never stops both.
It costs about the same at the `1K` resolution the request names,
and it takes no `quality` and no `output_format`:
it answers a transparent picture as PNG and any other as JPEG.
A picture that comes back in the other format is saved under its own ending, and the answer names that path.
OpenRouter bills no failed request, so the two count as one picture toward the limit below, and what the picture cost is booked under the model that made it.
OpenRouter answers 402 while $1 or less is left,
whatever the picture costs ([its page on image errors](https://openrouter.ai/blog/tutorials/image-generation-models/)),
and the helper's fixed words say so.

Just before each request the home counts the picture's listed price (`PAID_JOB_PRICES`) toward the person's limit for paid jobs,
in the same sum a connection's paid calls count in (`PaidLimit.spendJob`,
`src/core/integrations/paidLimit.ts`).
A picture that would pass the limit is not sent: the helper is told to stop, to report how many more it needs and what they cost, and that the person allows them by raising the amount in Settings.
A computer that runs work asks its home this with `gm:work:image-paid`, and an unanswered ask sends nothing.
The answer for a picture made names what it cost, so the helper's report can say it.

Only the prompt and the reference pictures leave the computer, to OpenRouter and through it to OpenAI, or to Google when the backup is asked.

## Usage and Activity

What a picture session spent is booked on the account it ran on, under the task that asked (`recordUsage`, `docs/usage.md`): its turns' usage, with the image tool's own tokens, which the Responses API reports apart (`response.tool_usage.image_gen`), added to its input and output.
A Grok request is booked with the cost xAI reports in its answer's `usage.cost_in_usd_ticks` (ten billion ticks to the dollar,
`grokUsage`),
and an OpenRouter request with the dollars in its answer's `usage.cost`,
which a spending budget on that account counts.
A Codex picture's image tokens' estimated cost is priced at the listed rates of `gpt-image-2.6-sunburst`,
the API's default picture model,
which Pi's catalog keeps only among OpenRouter's image models (`openrouter`,
`openai/gpt-image-2.6-sunburst`),
with output picture tokens at its picture rate;
when that listing is missing they add no cost,
and the turns keep their own model's prices.
Its Activity line reads `Made a picture: <path>` once the call's answer says the picture was written (`StudioActions`,
`src/core/tasks/studioActions.ts`);
a refused or unfinished call reads as nothing.

## Where it runs

A picture is made on the helper's own computer, on that computer's own Codex, Grok and OpenRouter accounts, in its own folders; the switches are always the home's.
For a helper here the home makes it (`HomeImages`, `src/core/image/homeImages.ts`).
On a computer that runs work it is made there, beside the helper (`conversationImages`, `src/core/workMode/besideImages.ts`), only when the home named `generate_image` among the session's tools.
That computer asks its home `gm:work:image-choice` before each call and again before each later account,
which answers every row's switch and the Codex model to use,
since only the home knows which models work may use;
a home from before `grok-pictures` leaves the Grok switch out,
which reads as off,
as an OpenRouter switch left out does;
an unanswered ask sends nothing,
and the helper reads that the home could not be asked.
That computer keeps the plan refusals of its own accounts.
What a picture spent there is booked at the home with `gm:work:image-usage`, on the account and model it ran on there.
