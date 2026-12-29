import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { hideShownPrivate, revealPrivate } from "../app/privateOnScreen";
import {
  FirstmateModelRow,
  FirstmateModelSelect,
  firstmateModelByName,
  firstmateModelChoices,
  firstmateModelKey,
  firstmateModelOptionLabel,
  firstmatePinIsOffered,
  firstmateSeatDescription,
  nextFirstmateModel,
} from "./GeneralTab";
import { FirstmateAccountSelect } from "./SubscriptionsTab";

describe("Firstmate model options", () => {
  it("names the catalog provider, never the machinery id", () => {
    const claude = { provider: "anthropic-claude", id: "opus" };
    expect(firstmateModelOptionLabel(claude)).toBe("Claude · opus");
    expect(firstmateModelOptionLabel(claude)).not.toMatch(/anthropic-claude/i);
    expect(firstmateModelOptionLabel({ provider: "openai-codex", id: "gpt-5.5" })).toBe(
      "Codex · gpt-5.5",
    );
  });

  it("uses the name the model's own row gives it, saying its provider once", () => {
    const claude = { provider: "anthropic-claude", id: "claude-opus-5-5" };
    const codex = { provider: "openai-codex", id: "gpt-5.5" };
    const names = new Map([
      [firstmateModelKey(claude), "Claude Opus 5.5"],
      [firstmateModelKey(codex), "GPT-5.5"],
    ]);
    expect(firstmateModelOptionLabel(claude, names)).toBe("Claude Opus 5.5");
    expect(firstmateModelOptionLabel(codex, names)).toBe("Codex · GPT-5.5");
  });

  it("offers Claude beside the Pi providers, omits retired ones, keeps custom ones from models.json", () => {
    expect(
      firstmateModelChoices([
        { provider: "anthropic-claude", id: "opus" },
        // A leftover from a provider this build no longer offers.
        { provider: "cursor", id: "composer" },
        { provider: "openai-codex", id: "gpt-5.5" },
        { provider: "fm-mock", id: "mock-1" },
      ]),
    ).toEqual([
      { provider: "anthropic-claude", id: "opus" },
      { provider: "openai-codex", id: "gpt-5.5" },
      { provider: "fm-mock", id: "mock-1" },
    ]);
  });

  it("offers a custom-provider pin without the cannot-run verdict", () => {
    const pin = { provider: "fm-mock", id: "mock-1" };
    const available = [pin, { provider: "openai-codex", id: "gpt-5.5" }];
    const choices = firstmateModelChoices(available);
    expect(firstmatePinIsOffered(pin, choices)).toBe(true);
    expect(nextFirstmateModel("fm-mock/mock-1", pin, choices)).toEqual(pin);

    const html = renderToStaticMarkup(
      <FirstmateModelSelect chosen={pin} available={available} onChange={() => {}} />,
    );
    expect(html).toContain('value="fm-mock/mock-1"');
    expect(html).not.toContain("cannot run your GM");
  });

  it("renders a pin plainly while the model list is loading, then judges it", () => {
    const pin = { provider: "openai-codex", id: "gpt-5.5" };
    const loading = renderToStaticMarkup(
      <FirstmateModelSelect chosen={pin} available={null} onChange={() => {}} />,
    );
    expect(loading).toContain('value="openai-codex/gpt-5.5"');
    expect(loading).toContain("Codex · gpt-5.5");
    expect(loading).not.toContain("cannot run your GM");

    const loaded = renderToStaticMarkup(
      <FirstmateModelSelect chosen={pin} available={[pin]} onChange={() => {}} />,
    );
    expect(loaded).not.toContain("cannot run your GM");

    const judged = renderToStaticMarkup(
      <FirstmateModelSelect
        chosen={{ provider: "anthropic-claude", id: "claude-sonnet-5" }}
        available={[pin]}
        onChange={() => {}}
      />,
    );
    expect(judged).toContain("cannot run your GM");
  });

  it("keeps a stranded pin visible and Auto clears it", () => {
    // A pin on a provider this build no longer offers.
    const pin = { provider: "cursor", id: "composer" };
    const offered = { provider: "openai-codex", id: "gpt-5.5" };
    const available = [pin, offered];
    const choices = firstmateModelChoices(available);
    expect(firstmatePinIsOffered(pin, choices)).toBe(false);
    expect(nextFirstmateModel("", pin, choices)).toBeNull();
    expect(nextFirstmateModel("cursor/composer", pin, choices)).toEqual(pin);
    expect(nextFirstmateModel("openai-codex/gpt-5.5", pin, choices)).toEqual(offered);

    const html = renderToStaticMarkup(
      <FirstmateModelSelect chosen={pin} available={available} onChange={() => {}} />,
    );
    expect(html).toContain('value="cursor/composer"');
    expect(html).toContain("cannot run your GM");
  });
});

describe("the Firstmate picker's by-name path (docs/model-lists.md)", () => {
  const listed = { provider: "openai-codex", id: "gpt-6-sol" };
  const unlisted = [
    { provider: "openai-codex", id: "gpt-5.6-sol", label: "Codex · GPT-5.6 Sol" },
    // A provider this build no longer offers: it runs no Firstmate.
    { provider: "cursor", id: "composer-2", label: "cursor · composer-2" },
  ];

  /** One account that serves hundreds, as OpenRouter does. */
  const hundreds = Array.from({ length: 200 }, (_, index) => ({
    provider: "openrouter",
    id: `vendor/model-${index}`,
    label: `OpenRouter · Model ${index}`,
  }));

  it("lists every connected account's models under its company, older ones too", () => {
    const html = renderToStaticMarkup(
      <FirstmateModelSelect
        chosen={null}
        available={[{ provider: "anthropic-claude", id: "claude-opus-5-5" }, listed]}
        byName={unlisted}
        onChange={() => {}}
      />,
    );
    const groups = html.split("<optgroup").slice(1);
    expect(groups.map((group) => /label="([^"]*)"/.exec(group)?.[1])).toEqual(["Claude", "Codex"]);
    expect(groups[1]).toContain('value="openai-codex/gpt-6-sol"');
    expect(groups[1]).toContain('value="openai-codex/gpt-5.6-sol"');
    // Nothing is left to find by name, and a retired provider runs no GM.
    expect(html).not.toContain("Another model by name…");
    expect(html).not.toContain("composer-2");
  });

  it("offers another model by name only when a Firstmate-capable account serves too many", () => {
    const html = renderToStaticMarkup(
      <FirstmateModelSelect
        chosen={null}
        available={[listed]}
        byName={hundreds}
        onChange={() => {}}
      />,
    );
    expect(html).toContain("Another model by name…");
    expect(html).not.toContain("vendor/model-7");
    const retired = renderToStaticMarkup(
      <FirstmateModelSelect
        chosen={null}
        available={[listed]}
        byName={[unlisted[1] as (typeof unlisted)[number]]}
        onChange={() => {}}
      />,
    );
    expect(retired).not.toContain("Another model by name…");
  });

  it("sets only a name some subscription serves", () => {
    expect(firstmateModelByName(" openai-codex/gpt-5.6-sol ", unlisted)).toEqual({
      provider: "openai-codex",
      id: "gpt-5.6-sol",
    });
    expect(firstmateModelByName("openai-codex/gpt-9", unlisted)).toBeNull();
  });

  it("shows a pin chosen by name as itself, not as one that cannot run", () => {
    const html = renderToStaticMarkup(
      <FirstmateModelSelect
        chosen={{ provider: "openai-codex", id: "gpt-5.6-sol" }}
        available={[listed]}
        byName={unlisted}
        onChange={() => {}}
      />,
    );
    expect(html).toContain('value="openai-codex/gpt-5.6-sol"');
    expect(html).not.toContain("cannot run your GM");
  });
});

describe("Firstmate account picker", () => {
  const choices = [
    { id: "acct_cx1", label: "Personal" },
    { id: "acct_cx2", label: "Work" },
    { id: "acct_cx3", label: "Old team", unavailable: "paused" },
  ];
  const select = (chosen: string | null) => (
    <FirstmateAccountSelect choices={choices} chosen={chosen} saving={false} onChoose={() => {}} />
  );
  const render = (chosen: string | null) => renderToStaticMarkup(select(chosen));

  // docs/private-details.md, "Stand-ins": a native list's option, which no bar can cover, names an account by its
  // stand-in until a press shows it.
  it("names accounts labelled by their emails by two numbered stand-ins until they are shown", () => {
    const emails = ["sam@studio.example", "sam.rivera@example.com"];
    const byEmail = emails.map((label, index) => ({ id: `acct_claude_${index}`, label }));
    const options = () =>
      [
        ...renderToStaticMarkup(
          <FirstmateAccountSelect
            choices={byEmail}
            chosen="acct_claude_0"
            saving={false}
            onChoose={() => {}}
          />,
        ).matchAll(/<option[^>]*>([^<]*)<\/option>/g),
      ].map((match) => match[1]);
    // A detail keeps the number the window first drew it with, so other files run in this worker may have taken 1.
    const hidden = options();
    expect(hidden).toEqual([
      expect.stringMatching(/^Email \d+$/),
      expect.stringMatching(/^Email \d+$/),
    ]);
    expect(hidden[0]).not.toBe(hidden[1]);
    revealPrivate(emails);
    try {
      expect(options()).toEqual(emails);
    } finally {
      hideShownPrivate();
    }
    expect(options()).toEqual(hidden);
  });

  it("sits beside the model's dropdown in the one Firstmate row, which names both", () => {
    const html = renderToStaticMarkup(
      <FirstmateModelRow
        account={{ providerName: "Codex", error: null, select: select("acct_cx1") }}
      />,
    );
    // One row: one setting hook, holding both dropdowns, model first.
    expect(html.match(/data-setting="/g)).toHaveLength(1);
    expect(html).toContain('data-setting="firstmate-model"');
    expect(html.indexOf('aria-label="Your GM’s AI model"')).toBeLessThan(
      html.indexOf('aria-label="GM account"'),
    );
    expect(html).toContain("GM model and account");
    expect(html).toContain("Your GM answers on this Codex account.");
    expect(html).toContain("A change starts with the next answer.");
  });

  it("keeps the model row as it was when there is no account to choose", () => {
    const html = renderToStaticMarkup(<FirstmateModelRow />);
    expect(html).not.toContain('aria-label="GM account"');
    expect(html).not.toContain("GM model and account");
    expect(firstmateSeatDescription()).toBe(
      "Auto picks a good one for each question. A change starts with the next answer.",
    );
  });

  it("shows a refused pick in the row", () => {
    const html = renderToStaticMarkup(
      <FirstmateModelRow
        account={{
          providerName: "Codex",
          error: "Could not change your GM's account: Work is paused.",
          select: select("acct_cx1"),
        }}
      />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("Work is paused.");
  });

  it("shows the account Firstmate answers on, by the captain's label, never its id", () => {
    const html = render("acct_cx2");
    expect(html).toMatch(/<option value="acct_cx2" selected="">Work<\/option>/);
    expect(html).toContain(">Personal</option>");
    expect(html).not.toMatch(/>acct_/);
  });

  it("lists an account that cannot run Firstmate with why, and never lets it be picked", () => {
    const html = render("acct_cx1");
    expect(html).toMatch(/<option value="acct_cx3" disabled="">Old team · paused<\/option>/);
  });

  it("says nothing is chosen yet rather than showing the first account as chosen", () => {
    const html = render(null);
    expect(html).toMatch(/<option value="" disabled="" selected="">Not chosen yet<\/option>/);
    expect(render("acct_gone")).toContain("Not chosen yet");
  });
});
