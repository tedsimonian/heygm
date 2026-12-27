import type React from "react";
import { useLayoutEffect, useRef } from "react";

export type SelectGroupProps = {
  /** The group's name: its band in the list, and what a screen reader says for it. */
  label: string;
  /** The group's `option`s. */
  children: React.ReactNode;
};

/**
 * A named group inside a dropdown (design skill SelectGroup): an `optgroup`
 * whose name stands on a band of its own (design/controls.css). Only a
 * `legend` in the group can be styled, and React does not accept one in an
 * `optgroup`, so it is put there once the group is drawn.
 */
export function SelectGroup({ label, children }: SelectGroupProps) {
  const group = useRef<HTMLOptGroupElement>(null);
  useLayoutEffect(() => {
    const legend = document.createElement("legend");
    legend.textContent = label;
    group.current?.prepend(legend);
    return () => legend.remove();
  }, [label]);
  return (
    <optgroup ref={group} label={label}>
      {children}
    </optgroup>
  );
}
