import * as m from "@shared/i18n/messages.generated";

/**
 * A model on a computer that runs work whose check that counts there is the
 * GM's computer's, taken on Use or Approve again: its folded detail
 * names that computer. `home` is its name as the window words it.
 */
export function CustomCheckedOnHome({ home }: { home: string }) {
  return (
    <details className="gm-custom-hint" data-custom-checked-on-home>
      <summary>{m.accountsCustomApiCheckDetail()}</summary>
      <span>{m.accountsCustomApiCheckedOnHome({ home })}</span>
    </details>
  );
}
