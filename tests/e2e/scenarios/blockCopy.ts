import type { Scenario } from "../mockProvider";

/** The GM's card holding a drafted email and a command for the person to take out (#501). */
export const BLOCK_COPY_PROMPT = "Draft the reply to the venue";
export const BLOCK_COPY_TITLE = "Your reply to the venue is drafted";
const EMAIL_HTML =
  "<p>Hi Dana,</p><p>Thanks for holding the hall for March 14. We would like to confirm the booking for 80 guests.</p><p>Best,<br>Sam</p>";
/** The email as the person sees it: a paragraph break is one blank line, a <br> one line break. */
export const BLOCK_COPY_EMAIL =
  "Hi Dana,\n\nThanks for holding the hall for March 14. We would like to confirm the booking for 80 guests.\n\nBest,\nSam";
export const BLOCK_COPY_COMMAND =
  "cd ~/venue-site\n\n  npm run build\n\trsync -a dist/ host:/srv/venue";
const BODY = `<p>I drafted the reply to the venue below. Nothing is sent.</p>
<div data-gm-copy id="email">${EMAIL_HTML}</div>
<p id="explained">Publish the site with these commands after you send it:</p>
<pre class="gm-mono" data-gm-copy id="command">${BLOCK_COPY_COMMAND}</pre>`;

export function blockCopy(): Scenario {
  return () =>
    ({ isGm, wantsStream, latestUserTail, hasToolResults }) => {
      if (!wantsStream || hasToolResults || !isGm) return undefined;
      if (!latestUserTail.includes(BLOCK_COPY_PROMPT)) return undefined;
      return {
        calls: [
          {
            name: "emit_card",
            args: { id: "block-copy", title: BLOCK_COPY_TITLE, body: BODY, actions: [] },
          },
        ],
      };
    };
}
