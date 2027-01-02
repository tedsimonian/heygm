# DayPicker

A day to come (`design/core/DayPicker.tsx`), where a browser would draw its own date field: a secondary button that says the day, and a month of days under it.

- Use it for one day; the time beside it is an `Input type="time"`, which draws no icon of its own.
- Days before today are dim and cannot be picked.
  Today has a thin ring; the picked day is filled with the accent.
- Keyboard: arrows walk days, Page Up and Page Down walk months, Enter picks, Escape or a press beside it closes and changes nothing.
- It opens from what it is asked about and closes with a pick, so it never stays over the page.
