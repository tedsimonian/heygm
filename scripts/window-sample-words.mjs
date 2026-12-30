// Testing branch only: prints what each failed test of the sample said, since
// its files cannot be fetched from where they are read.
import { existsSync, readFileSync } from "node:fs";
const plain = (s) => String(s).replace(/\u001b\[[0-9;]*m/g, "");
const result = JSON.parse(readFileSync("nightly/result.json", "utf8"));
const walk = (suite, seen) => {
  for (const inner of suite.suites ?? []) walk(inner, seen);
  for (const spec of suite.specs ?? [])
    for (const test of spec.tests)
      if (test.status === "unexpected") seen.push([spec, test.results.at(-1)]);
};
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
}
