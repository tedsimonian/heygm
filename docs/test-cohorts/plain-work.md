# A plain job's end

`src/core/orchestrator/plainWork.test.ts` drives real git: a plain job's working copy, the commit the app makes there and the version its card offers.
It runs at the run's own priority with a 10 s budget (Linux slowest case 1.5 s).
