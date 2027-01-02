# Local app source

An earlier task gives the GM `self_source_facts` beside its existing local source path in the context block.
These dynamic facts identify its computer, installed version, source commit, availability and mutable development checkouts; they add no fixed prompt tokens.
The helper session's source block is the one home of the rule to compare known immutable commits before reading for another computer, and to request the existing verified handoff rather than substitute a different build.
