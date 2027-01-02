import {
  type KeptOutsideData,
  type OutsideDataDeleted,
  SAVED_OUTSIDE_DATA_WORDS,
} from "@shared/savedOutsideData";
import { useRef, useState } from "react";
import { Button } from "../design";
import { AgreeDialog } from "../design/core/AgreeDialog";
import { useGmName } from "../devices/useGmPlace";
import { SettingRow } from "./settingRows";

/**
 * The delete for the words from outside, in Settings → Integrations' Data
 * section (docs/task-retention.md, "Words from outside"):
 * every saved conversation, on this computer and on the computers that run
 * its work, keeps a note where the Google or X content was, and every
 * other word stays. With `label`, the row is one kind's and deletes only
 * that kind's words, since removing Google and deleting X content are the
 * person's separate choices; without one, every kind in `kept` goes, as a
 * home without the `x-integration` change does. It asks in the
 * box for what cannot be undone (`AgreeDialog`). Absent where this build keeps none.
 */
export function OutsideDataRow({
  kept,
  label,
}: {
  kept: readonly KeptOutsideData[];
  label?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const inFlight = useRef(false);
  const gmName = useGmName();
  if (kept.length === 0) return null;
  const words = SAVED_OUTSIDE_DATA_WORDS;

  const remove = () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setDeleting(true);
    setNote(null);
    void window.heygm.retention
      .deleteOutside(label)
      .then((done: OutsideDataDeleted) => setNote(words.done(done)))
      .catch((caught) => setNote(caught instanceof Error ? caught.message : String(caught)))
      .finally(() => {
        inFlight.current = false;
        setDeleting(false);
        setAsking(false);
      });
  };

  const goes = words.description(kept, gmName ?? undefined);
  return (
    <>
      <SettingRow
        id="delete-outside-data"
        title={words.title(kept)}
        description={note ?? goes}
        control={
          <Button
            variant="danger"
            onClick={() => {
              setNote(null);
              setAsking(true);
            }}
          >
            {words.delete}
          </Button>
        }
      />
      {asking && (
        <AgreeDialog
          name="outside-data"
          title={words.title(kept)}
          lines={[goes]}
          act={words.confirm}
          pending={deleting}
          pendingLabel={words.pending}
          onAct={remove}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}
