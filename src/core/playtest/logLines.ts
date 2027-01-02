const LINES_KEPT = 5_000;
const LINE_MAX = 2_000;

/** What a game prints, by the line: the first and the newest are kept when it prints too much. */
export class LogLines {
  private readonly first: string[] = [];
  private newest: string[] = [];
  private open = "";
  private dropped = 0;

  add(text: string): void {
    const parts = (this.open + text).split(/\r?\n/);
    this.open = (parts.pop() ?? "").slice(0, LINE_MAX);
    for (const line of parts) this.keep(line.slice(0, LINE_MAX));
  }

  lines(): string[] {
    return [
      ...this.first,
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      ...(this.dropped > 0 ? [`(${this.dropped} lines left out here)`] : []),
      ...this.newest,
      ...(this.open ? [this.open] : []),
    ];
  }

  private keep(line: string): void {
    if (this.first.length < LINES_KEPT) this.first.push(line);
    else {
      this.newest.push(line);
      if (this.newest.length <= LINES_KEPT) return;
      this.newest = this.newest.slice(-LINES_KEPT / 2);
      this.dropped += LINES_KEPT / 2 + 1;
    }
  }
}
