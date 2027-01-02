// Prints what each failed test of a night said, and the last words of the apps it
// started, so the job log tells why without downloading its files.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const plain = (s) => String(s).replace(/\u001b\[[0-9;]*m/g, "");
const result = JSON.parse(readFileSync("nightly/result.json", "utf8"));
const walk = (suite, seen) => {
  for (const inner of suite.suites ?? []) walk(inner, seen);
  for (const spec of suite.specs ?? [])
    for (const test of spec.tests)
      if (test.status === "unexpected") seen.push([spec, test.results.at(-1)]);
};
// What each app that started during the failed test wrote, newest last.
const RUNS = "test-results/runs";
const launches = (existsSync(RUNS) ? readdirSync(RUNS) : []).flatMap((run) => {
  const dir = join(RUNS, run, "launches");
  return existsSync(dir) ? readdirSync(dir).map((name) => join(dir, name)) : [];
});
function appWords(last) {
  const from = Date.parse(last.startTime);
  for (const dir of launches) {
    const began = statSync(join(dir, "launch.json")).mtimeMs;
    if (began < from || began > from + last.duration) continue;
    for (const name of ["main.stdout.log", "main.stderr.log"]) {
      const text = plain(readFileSync(join(dir, name), "utf8"))
        .split("\n")
        .filter((line) => line.trim() && !/Debugger|DevTools listening|ERROR:.*gpu|punycode/.test(line))
        .join("\n");
      if (text) console.log(`  [${name}]\n${text.slice(-1500)}`);
    }
  }
}
const failed = [];
for (const suite of result.suites) walk(suite, failed);
for (const [spec, last] of failed) {
  console.log(`\nWORDS ${spec.file}:${spec.line} | ${spec.title.slice(0, 90)} | ${last.duration} ms`);
  for (const error of last.errors.slice(0, 2)) console.log(plain(error.message).slice(0, 700));
  const at = last.errors[0]?.location;
  if (at) console.log(`  at ${at.file}:${at.line}`);
  for (const one of last.attachments) {
    if (one.contentType !== "text/plain") continue;
    const text = one.body
      ? Buffer.from(one.body, "base64").toString()
      : one.path && existsSync(one.path)
        ? readFileSync(one.path, "utf8")
        : "";
    console.log(`  [${one.name.slice(0, 80)}]\n${plain(text).slice(-1200)}`);
  }
  appWords(last);
}
