# The studio summary's label column

The labels beside a helper's summary (`StudioSummary`) stand in one side column,
as wide as the widest label the task's rows can take,
so every label shows whole in the app's language and every value starts at one edge.
The column is at least 66 dp and at most a third of the row, where a longer label ends in an ellipsis (`FactRow`), as on the iPhone (`docs/ios.md`).
`StudioSummaryLabelsTest` reads each label as it is drawn, in every language and at large text.
