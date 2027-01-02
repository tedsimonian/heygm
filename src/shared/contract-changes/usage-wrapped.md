# Usage reads its Wrapped numbers

A new request, `gm:usage:wrapped`, answers what the studio did over a period (this year, the last 30 days or all time) as counts and measures only, with no project name, task title or card text (`usageWrappedSchema`).
The read catalog serves it as `usage.wrapped`.
A view talking to an older home gets no answer, so a Wrapped view says its numbers could not be read.
