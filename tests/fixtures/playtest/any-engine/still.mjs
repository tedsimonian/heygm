// A game that shows no window, and notes its own number so a test can see it end.
import { writeFileSync } from "node:fs";

writeFileSync("pid", `${process.pid}`);
setInterval(() => {}, 1_000);
