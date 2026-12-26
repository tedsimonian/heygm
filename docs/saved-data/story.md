# A game's story

The story tables came with the migration `story` and start empty, so an older record opens with no story.
Pages, versions, suggestions and the outline are JSON read through the schemas in `src/shared/story/types.ts`.
A new field needs a default there, so a page saved before it still reads.
The `story-writer` setting holds a provider and a model id, and an unreadable one counts as no pick.
