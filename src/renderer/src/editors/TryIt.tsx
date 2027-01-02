import { type Json, sameValue } from "@shared/editors/data";
import { type EditorData, TRY_WRONG, type TryScript } from "@shared/editors/editor";
import type { PartProps } from "@shared/editors/parts";
import { withPicks } from "@shared/editors/rows";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { Button, GameField } from "../design";
import { useRolled, written } from "../design/game/parts";
import { Disclosure } from "../design/panel/Disclosure";
import { type TryResult, useTryRun } from "./tryRun";

/** The hand rests this long before the bars are worked out again. */
const REST_MS = 150;

const saysSchema = z.union([
  z
    .string()
    .min(1)
    .transform((says) => ({ says, more: undefined })),
  z.object({ says: z.string().min(1), more: z.string().optional() }),
]);
/** A number, or Infinity for what never happens. */
const amountSchema = z.number().or(z.literal(Number.POSITIVE_INFINITY));

type Said = z.output<typeof saysSchema>;
type Read<T> = { value: T } | { problem: string };

/** One answer of the test, read; what is wrong with it is for the helper that made it. */
function readAs<T>(
  schema: z.ZodType<T, unknown>,
  got: TryResult | undefined,
  wants: string,
): Read<T> {
  if (got?.problem !== undefined) return { problem: got.problem };
  const read = schema.safeParse(got?.value);
  return read.success ? { value: read.data } : { problem: wants };
}

export type TryItProps = Omit<PartProps<"Try">, "run"> & {
  /** The script, or none while the editor says what is wrong with it. */
  script: TryScript | undefined;
  /** What the game holds, and the same with the person's changes. */
  saved: EditorData;
  data: EditorData;
  /** The record that is open in this editor, when it is one of the list to pick from. */
  opened?: string | undefined;
  /** It stands under the fields of the one it tries, so it asks for none. */
  inside?: boolean | undefined;
  /** Hears why the test fails with the game's own numbers too, so it is the test that is wrong. */
  onBroken: (why: string) => void;
};

/**
 * Try it: a press shows once what the numbers do, and bars show what the
 * change does over many tries. It changes nothing in the game.
 */
export function TryIt(props: TryItProps) {
  const { script, saved, data, button, label, unit, pick, name, opened, inside, onBroken } = props;
  const { ready, stuck, run, view } = useTryRun(script?.code, button);
  const [choice, setChoice] = useState<Json | undefined>(undefined);
  const options = useMemo(
    () =>
      pick
        ? (withPicks([{ key: "/", label, kind: "pick", from: pick, name }], data)[0]?.options ?? [])
        : [],
    [pick, name, label, data],
  );
  useEffect(() => {
    if (opened !== undefined) setChoice(opened);
  }, [opened]);
  const picked =
    options.find(({ value }) => String(value) === String(choice))?.value ?? options[0]?.value;
  const changed = !sameValue(saved, data);

  /** What the last press gave, for the numbers it was pressed with. */
  const [once, setOnce] = useState<{ said: Read<Said>; data: EditorData; picked: Json } | null>(
    null,
  );
  const [bars, setBars] = useState<{ before?: Read<number>; now: Read<number> } | null>(null);
  const turn = useRef(0);
  const broken = useRef(onBroken);
  broken.current = onBroken;
  const numbers = useMemo(() => ({ saved, data, picked, changed }), [saved, data, picked, changed]);
  /** Numbers the test never came back from: the fresh frame is not sent into them again. */
  const stopped = useRef<unknown>(null);
  useEffect(() => {
    if (!ready || stopped.current === numbers) return;
    const mine = ++turn.current;
    const { saved, data, picked, changed } = numbers;
    const timer = setTimeout(async () => {
      const got = await run({
        many: true,
        numbers: changed ? [data, saved] : [data],
        pick: picked,
      });
      if (!got) stopped.current = numbers;
      if (mine !== turn.current) return;
      const [now = { problem: TRY_WRONG.slow }, before] = (got ?? []).map((one) =>
        readAs(amountSchema, one, TRY_WRONG.many),
      );
      setBars({ now, ...(before ? { before } : {}) });
      // With the person's numbers alone it may be the numbers; with the game's own it is the test.
      const own = changed ? before : now;
      if (own && "problem" in own && "problem" in now) broken.current(own.problem);
    }, REST_MS);
    return () => clearTimeout(timer);
  }, [ready, run, numbers]);
  useEffect(() => {
    if (stuck) broken.current(TRY_WRONG.start);
  }, [stuck]);

  const press = async () => {
    const got = await run({ many: false, numbers: [data], pick: picked });
    const said = got ? readAs(saysSchema, got[0], TRY_WRONG.once) : { problem: TRY_WRONG.slow };
    setOnce({ said, data, picked: picked ?? null });
  };
  // A result of other numbers would be read as a result of these.
  const said =
    once && once.picked === (picked ?? null) && sameValue(once.data, data) ? once.said : null;
  const amounts = [bars?.before, bars?.now].map((one) =>
    one && "value" in one ? one.value : undefined,
  );
  const full =
    props.max ??
    Math.max(...amounts.filter((one) => one !== undefined && Number.isFinite(one)).map(Number), 0);
  const wrong = [bars?.now, said].find((one) => one && "problem" in one);
  const bar = (words: string, amount: number | undefined, now: boolean) =>
    amount !== undefined && (
      <div data-try-bar={now ? "now" : "before"}>
        <span>{words}</span>
        <Amount of={amount} unit={unit} />
        <i>
          <i
            style={{
              width: `${amount > 0 ? Math.min(100, (100 * amount) / full) : 0}%`,
            }}
          />
        </i>
      </div>
    );
  return (
    <section data-try={inside ? "inside" : ""} aria-label={m.editorTry()}>
      {view}
      <h3>{m.editorTry()}</h3>
      {pick && !inside && (
        <GameField
          field={{ label: m.editorTryWhich(), kind: "choice", options }}
          value={picked}
          onChange={setChoice}
        />
      )}
      <Button size="lg" variant="secondary" disabled={!ready} onClick={() => void press()}>
        {button}
      </Button>
      <p role="status" data-try-said="">
        {said && "value" in said ? (
          <>
            {said.value.says}
            {said.value.more && <small>{said.value.more}</small>}
          </>
        ) : (
          <small>{m.editorTryHint()}</small>
        )}
      </p>
      <div data-try-bars="">
        <h4>{label}</h4>
        {changed && bar(m.editorTryBefore(), amounts[0], false)}
        {bar(changed ? m.editorTryNow() : m.editorTryGame(), amounts[1], changed)}
      </div>
      {script?.copy && <small>{m.editorTryCopy()}</small>}
      {wrong && "problem" in wrong && (
        <div data-try-wrong="">
          <p>{m.editorTryWrong()}</p>
          <Disclosure label={m.editorProblemWhy()}>
            <p>{wrong.problem}</p>
          </Disclosure>
        </div>
      )}
    </section>
  );
}

function Amount({ of, unit }: { of: number; unit: string | undefined }) {
  const drawn = useRef<HTMLElement>(null);
  const now = useRolled(of, drawn);
  return (
    <b ref={drawn}>
      {Number.isFinite(now)
        ? `${written(now, Math.abs(of) < 100 ? 1 : 0)}${unit ? ` ${unit}` : ""}`
        : m.editorTryNever()}
    </b>
  );
}
