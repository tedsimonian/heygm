import type { HostNotifications } from "@core/host";
import { CardNotifier } from "@core/notifications";
import { cardsSnapshotSchema } from "@shared/cards";
import type { CoreInvokeChannel } from "@shared/ipc";
import { readKeepingUnknown } from "@shared/openLists";

/**
 * A window's card notifications for a GM in another program
 * (docs/view.md, "Notifications"): the same notifier reads the card pushes
 * that GM sends, and posts on the computer the window is on, while
 * no window here is in front. A window on another computer posts this
 * way, and so does the window opened beside a GM a command
 * started, which never posts itself (docs/run.md, "The window opened
 * beside it"). The switch is the GM's: it is read before each one,
 * and unknown is off.
 */
export class ViewNotices {
  private readonly notifier: CardNotifier;
  private stopped = false;

  constructor(
    private readonly notifications: HostNotifications,
    private readonly ask: (channel: CoreInvokeChannel, args: unknown[]) => Promise<unknown>,
  ) {
    this.notifier = new CardNotifier({
      enabled: () => notifications.supported(),
      focused: () => notifications.focused(),
      show: (notification) => void this.post(notification),
    });
  }

  /** One `gm:cards` push. */
  observe(payload: unknown): void {
    const cards = readKeepingUnknown(cardsSnapshotSchema, payload);
    if (cards.success) this.notifier.observe(cards.data);
  }

  /** What the GM shows now, so the next card it gains is news here. */
  async seed(): Promise<void> {
    try {
      const cards = readKeepingUnknown(cardsSnapshotSchema, await this.ask("gm:cards:list", []));
      if (cards.success) this.notifier.seed(cards.data);
    } catch {
      // The next push seeds it instead.
    }
  }

  /** The window reads everything again: what that read finds is old news, as restored cards are. */
  startOver(): void {
    this.notifier.forget();
    void this.seed();
  }

  stop(): void {
    this.stopped = true;
  }

  private async post(notification: { title: string; body: string; cardId: string }): Promise<void> {
    let on: unknown = false;
    try {
      on = await this.ask("gm:settings:notifications:get", []);
    } catch {
      return;
    }
    if (on !== true || this.stopped || this.notifications.focused()) return;
    this.notifications.show(notification);
  }
}
