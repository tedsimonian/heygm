# The blind test for a writing model

The maintainer asked for a way to pick the writing model by reading, without seeing names.
Adds the request `inf:story:taste`, which asks two to four connected models for the same short moment and answers with their texts in a random order (`docs/story.md`, "The writing model").
It saves nothing; the pick goes through the existing `inf:story:writer:set`.
A home older than the window does not know the request, so the window says the models could not be reached.
