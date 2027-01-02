# Policy skill switches

The person approved a plan for organizations adopting the app whose first part adds administrator switches for personal resources, Claude Code plugin skills and a project's own skills.

The one served home is the helper system prompt's instructions line in `src/core/pi/piResources.ts`. Under an administrator's `disableRepositorySkills`, a helper is no longer told that its session lists the project's skills; it is told an administrator's policy keeps them out, so none are listed. Without the key the line is unchanged. The GM's fixed prompt is unchanged, and the altered line costs about 10 more tokens only under the key.

## Served sentence ledger

- Added, only under the key: AGENTS.md, or CLAUDE.md where it has none; an administrator's policy keeps its project skills out, so none are listed.

No served sentence is removed or altered: without the key the line reads as before.
