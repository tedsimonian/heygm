# When the studio status report files were judged

The start of the last finished pass over earlier versions' studio status report files is kept in a settings row of its own,
`studio-reports-judged-at`,
in milliseconds (`docs/task-retention.md`,
"Studio status report files").
An older build ignores the row and goes on writing a file for each reading; those are newer than the row, so the next start of a newer build judges them.
A row that cannot be read counts as no pass, so the next one judges every such file again.
No database migration or saved-data format revision is needed; the settings table takes a new key as it is.
