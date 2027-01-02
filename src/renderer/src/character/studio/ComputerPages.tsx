import * as m from "@shared/i18n/messages.generated";
import type React from "react";
import { useCommandKeys } from "../../app/keyHints";
import { KeyCap } from "../../design/core/KeyCap";
import type { StudioRoster } from "./roster";
import { pagerUnder } from "./sceneFrame";

/** The pager under the studio when its computers, or its projects, fill more than one page. */
export function ComputerPages({
  computers,
  byProject,
  interactive,
  extent,
  viewportHeight,
}: {
  computers: StudioRoster;
  byProject: boolean;
  interactive: boolean;
  extent: number;
  viewportHeight: number;
}) {
  return (
    <nav
      className="gm-computer-pages"
      aria-label={byProject ? m.studioProjectGroups() : m.studioWorkComputers()}
      style={{ top: `calc(${extent / 2 + pagerUnder(viewportHeight)}px - var(--studio-lane) / 2)` }}
    >
      <ComputerPageButton
        command="computers.previous"
        disabled={computers.page === 0 || !interactive}
        onClick={() => computers.setPage(computers.page - 1)}
      >
        {byProject ? m.studioPreviousProjects() : m.studioPreviousComputers()}
      </ComputerPageButton>
      <span dir="ltr">
        {computers.page + 1} / {computers.pages}
      </span>
      <ComputerPageButton
        command="computers.next"
        disabled={computers.page + 1 === computers.pages || !interactive}
        onClick={() => computers.setPage(computers.page + 1)}
      >
        {byProject ? m.studioNextProjects() : m.studioNextComputers()}
      </ComputerPageButton>
    </nav>
  );
}

/**
 * A page arrow of the studio ring's computers: its words, then the key of the
 * command that does the same, drawn inside it as a text button's key is
 * (docs/keyboard.md, "Key hints").
 */
function ComputerPageButton({
  command,
  disabled,
  onClick,
  children,
}: {
  command: "computers.previous" | "computers.next";
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const {
    keys,
    "aria-keyshortcuts": ariaKeys,
    "data-key-command": keyCommand,
  } = useCommandKeys(command);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-keyshortcuts={ariaKeys}
      data-key-command={keyCommand}
    >
      {children}
      {keys && (
        <span className="gm-computer-pages-key" data-button-key="" aria-hidden="true">
          <KeyCap>{keys}</KeyCap>
        </span>
      )}
    </button>
  );
}
