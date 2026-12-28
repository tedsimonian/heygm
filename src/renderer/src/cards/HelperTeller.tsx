import * as m from "@shared/i18n/messages.generated";
import type { TaskView } from "@shared/tasks";
import { helperTitle } from "../character/cartridge/helperOf";
import { jobPlaceOf } from "../character/cartridge/places";
import { SmallCartridge } from "../character/cartridge/SmallCartridge";
import { GmPicture } from "../game/GmPicture";
import "./helperTeller.css";

/**
 * Who tells the card when something is in the way of a job: its helper, or
 * the GM for a card about no job (docs/advanced-information.md, "When something is in
 * the way"). A choice or finished work shows its picture instead. The AI's name
 * stays off the cartridge: a card keeps it in Advanced information.
 */
export function HelperTeller({ task }: { task: TaskView | undefined }) {
  return (
    <div className="fm-teller" data-card-teller={task ? "helper" : "gm"}>
      {task ? (
        <SmallCartridge place={jobPlaceOf(task)} look="asking" model="" think={0} width={60} />
      ) : (
        <GmPicture face="ask" small />
      )}
      <b>{task ? helperTitle(task) : m.cardTellerGm()}</b>
    </div>
  );
}
