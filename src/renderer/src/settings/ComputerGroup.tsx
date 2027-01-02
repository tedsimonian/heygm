import type { ReactNode } from "react";

/**
 * One computer's group in Settings -> Integrations' Where your projects live
 * box (docs/integrations.md, "Settings -> Integrations"; design skill
 * `components/devices/SignInOnAMac`): a hairline, the computer's name as a
 * micro label, one line on what its sign-ins do, a row per code host with
 * its Commits as row, and a foot of chips for the hosts it is not signed in
 * to yet. The GM's computer and every other computer draw through
 * this one component, so no computer is a special case of the layout.
 */
export function ComputerGroup({
  id,
  label,
  line,
  children,
  foot,
  quiet,
}: {
  /** "home" for the GM's computer, otherwise its device id. */
  id: string;
  label: string;
  line: string;
  children?: ReactNode;
  /** Nothing is signed in on it: its name and line show only beside another computer's group. */
  quiet?: boolean;
  /** The chips, then the forms and codes they open, under the rows. */
  foot?: ReactNode;
}) {
  return (
    <section
      className="gm-forges-group"
      data-forge-group={id}
      data-quiet={quiet ? "" : undefined}
      aria-label={label}
    >
      <div className="gm-forges-group-head">
        <div className="gm-forges-group-label" data-forge-group-label="">
          {label}
        </div>
        <p className="gm-forges-group-line">{line}</p>
      </div>
      {children}
      {foot && (
        <div className="gm-forges-add" data-forge-group-foot={id}>
          {foot}
        </div>
      )}
    </section>
  );
}
