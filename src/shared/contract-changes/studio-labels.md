The look may carry `studioLabels`, what each helper's label in the studio animation shows: `model`, `key`, `short` or `off`; without it the look's `showStudioModelNames` says whether model names show.
Views without this change are not sent the field.
A panel's `settings.current` read and change may name `studio-labels`, whose value is `{ label }`; a home without the change refuses the name, so the panel reads `studio-model-names` instead.
