import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { useShownWord, type WordBox, WordCard } from "../../src/renderer/src/design/core/WordCard";

/**
 * A key press opens a word's card right after the page scrolled that word into
 * view. The browser tells of that scroll a frame later, when the card is
 * already open and the word stands where it stood: the card stays. A scroll
 * that moves the word closes it.
 */

const frames = async (count: number) => {
  for (let n = 0; n < count; n++) await new Promise(requestAnimationFrame);
};

function Page() {
  const { shown, leave, stay, show, close } = useShownWord<{
    box: WordBox;
    opener: HTMLElement;
  }>();
  return (
    <div data-page="" style={{ height: 200, overflow: "auto" }}>
      <div style={{ height: 600 }} />
      <button
        type="button"
        data-word=""
        onClick={({ currentTarget: opener }) =>
          show({ box: opener.getBoundingClientRect(), opener })
        }
      >
        Word
      </button>
      <div style={{ height: 600 }} />
      {shown ? (
        <WordCard label="Word" {...shown} onStay={stay} onLeave={leave} onClose={close}>
          <button type="button">Fix</button>
        </WordCard>
      ) : null}
    </div>
  );
}

test("a card opened right after the page scrolled to its word stays, and closes when the word moves", async () => {
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<Page />));
    const page = host.querySelector<HTMLElement>("[data-page]");
    const word = host.querySelector<HTMLElement>("[data-word]");
    if (!page || !word) throw new Error("The page was not drawn.");
    const card = () => document.querySelector("[data-word-card]");
    await frames(2);
    word.scrollIntoView({ block: "center" });
    flushSync(() => word.click());
    await frames(4);
    expect(card()).not.toBeNull();
    page.scrollTop += 40;
    await expect.poll(card).toBeNull();
  } finally {
    root.unmount();
    host.remove();
  }
});

test("a card opened while its page still slides in stays", async () => {
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<Page />));
    const word = host.querySelector<HTMLElement>("[data-word]");
    if (!word) throw new Error("The page was not drawn.");
    await frames(2);
    // A page arrives from 8px below; here the slide ends just after the press, as on a slow computer.
    host.style.transform = "translateY(8px)";
    word.scrollIntoView({ block: "center" });
    flushSync(() => word.click());
    host.style.transform = "";
    await frames(4);
    expect(document.querySelector("[data-word-card]")).not.toBeNull();
  } finally {
    root.unmount();
    host.remove();
  }
});
