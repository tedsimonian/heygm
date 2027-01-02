# A game's story

The story tables came with the migration `story` and start empty, so an older record opens with no story.
Pages, versions, suggestions and the outline are JSON read through the schemas in `src/shared/story/types.ts`.
A new field needs a default there, so a page saved before it still reads.
The `story-writer` setting holds a provider and a model id, and an unreadable one counts as no pick.
Things to find were plain words before they could hint at a secret, and `storyContentSchema` reads such a word as a piece that stands on its own.
A page saved before lines and casts reads with none, and an outline without `parts` shows the parts it already uses, read from its pages and from the `tools` it picked before there were parts.
`tools` is only read, never written.
The migration `story-placed` adds `story_placed` and `story_asked`, both empty, so an older story opens with nothing in the game yet.
