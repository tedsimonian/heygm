import type { Core } from "@core/index";
import { seedTask } from "@core/tasks/seedTask";
import type { GmEvent } from "@shared/events";
import type { TaskService } from "../../src/core/tasks/taskService";
import { plainProblem } from "../../src/shared/plainProblem";

/** The existing multiline reply fixture, copied from the person's an earlier task screenshot. */
export const REPLY_NOTE_WORDS = [
  "I've started a read-only helper to check the Mac mini. It's looking at:",
  "- which Linux checks your project runs today;",
  "- whether the Mac mini has room alongside the Mac checks;",
  "- the security risk of running other people's pull request code.",
  "It won't change anything on the Mac mini.",
].join("\n");

/** An earlier task's actual request, long enough to exercise the accepted two-line question fold. */
export const REPLY_READING_QUESTION =
  "also, can we improve the UI of the card that pops open when clicking on these bubbles? the card should probably render something that looks more like chat messages. give me a few prototype options to choose between";

/**
 * The GM's answer on the harbour chart's thread (a plan, part 2): it names the survey's page as
 * words, which the thread links, and an older public http page, which the opener refuses and the thread keeps as words.
 */
const THREAD_ADDRESS = "https://www.charts.noaa.gov/ChartCatalog/";
export const THREAD_WORDS = {
  threadAnswer: `I kept your harbour reply with this chart. Its survey is at ${THREAD_ADDRESS}, and the older copy at http://www.charts.noaa.gov/old.`,
  threadAddress: THREAD_ADDRESS,
};

/** Real saved-round shapes through the task owner, not a replacement reply store or renderer hook. */
export function seedReplyReading(tasks: TaskService, broadcastEvent?: (event: GmEvent) => void) {
  const problemWords = plainProblem(undefined);
  const at = Date.now();
  for (const [index, round] of [
    {
      id: "reading-long",
      text: REPLY_READING_QUESTION,
      reply: { text: REPLY_NOTE_WORDS.replace(/\s+/g, " "), words: REPLY_NOTE_WORDS },
    },
    { id: "reading-picture", text: "", reply: { text: problemWords, problem: true } },
  ].entries()) {
    tasks.capture.openAsk({
      id: round.id,
      at: at + index,
      text: round.text,
      ...(round.text ? {} : { images: [{ mimeType: "image/png" }] }),
    });
    tasks.capture.setAskReply(round.id, round.reply);
    tasks.capture.setAskDelivery(round.id, "covered");
    tasks.capture.closeAsk(round.id, "closed");
    tasks.capture.markAnswered(round.id, null);
  }
  // A turn ends by sending its reply line, which is when a connected phone reads the last turn again. These rounds had
  // no turn, so without the line a phone back from the background replays what it missed and keeps the older round.
  broadcastEvent?.({
    type: "gm_reply",
    text: problemWords,
    problem: true,
    askId: "reading-picture",
  });
  return { question: REPLY_READING_QUESTION, words: REPLY_NOTE_WORDS, problemWords };
}

/**
 * An earlier task's cards on the phone's home, each answered from the phone so the strip and the Conversation show the act
 * as a card round: `conversation-card`, a GM card answered with its own button; `conversation-waiting`, one
 * left waiting for the Cards view and then pressed, so two card acts follow a message; `conversation-studio-card`, a
 * helper's note to type a line under, which is not a message; and `conversation-gm-card`, a GM card to
 * type a line under, which is also a message and keeps its reply line.
 */
export function raiseConversationCard(core: Core, command?: string) {
  const gm = (card: Parameters<Core["services"]["supervisor"]["addGmCard"]>[0]) => ({
    id: core.services.supervisor.addGmCard(card),
    title: card.title,
  });
  switch (command) {
    case "conversation-card":
      return {
        ...gm({
          id: "phone-conversation-chart",
          title: "Pick the chart style",
          body: "<p>Bars read best for a week of counts; lines read best for a trend.</p>",
          actions: [
            { id: "bars", label: "Use bars", default: true },
            { id: "lines", label: "Use lines" },
          ],
        }),
        label: "Use bars",
      };
    case "conversation-waiting":
      return {
        ...gm({
          id: "phone-conversation-waiting",
          title: "Which harbour goes first?",
          body: "<p>Both harbours need a fresh chart this week.</p>",
          actions: [
            { id: "north", label: "North first", default: true },
            { id: "south", label: "South first" },
          ],
        }),
        label: "North first",
      };
    case "conversation-gm-card":
      return gm({
        id: "phone-conversation-reminder",
        title: "Your reminders",
        body: "<p>The usage check is set for Friday at 9:00 AM.</p>",
        actions: [],
      });
    default: {
      const task = seedTask(core.services.tasks, {
        id: "phone-conversation-studio",
        title: "Chart the harbour soundings",
        status: "idle",
        shape: { kind: "research", deliverable: "answer" },
      });
      const cards = core.services.supervisor.cards;
      const title = "The soundings are charted";
      const id = cards.emitHelperCard(
        task.id,
        {
          id: "phone-conversation-soundings",
          title,
          body: "<p>Both channels hold four fathoms at low water.</p>",
          actions: [],
        },
        "studio",
      );
      cards.closeOut({ kind: "helper", taskId: task.id }, "idle");
      return { id, title };
    }
  }
}
