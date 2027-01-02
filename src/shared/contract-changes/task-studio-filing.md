A task's view may carry `studioFiling`, the state of a studio filing waiting in the backlog: `unread` before the GM's verdict, `yours` after it, with that verdict.
A studio filing's `queueWait` then carries `said` naming `taskQueueWaitFilingUnread` or `taskQueueWaitFilingYours`.
An older side reads neither and shows the filing's `queueWait.line` as before; an older home sends no `studioFiling`.
