// side.js imports Herdr, so Node cannot run it; this checks its source instead.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../side.js", import.meta.url), "utf8");
const files = readFileSync(new URL("../files.js", import.meta.url), "utf8");
const sign = readFileSync(new URL("../signpage.js", import.meta.url), "utf8");

test("side: the watch makes plato-data first, and waits before it watches again after a reject or []", () => {
  const watch = src.slice(src.indexOf("  watch(cx) {"), src.indexOf("  midnight(cx) {"));
  assert.ok(watch.indexOf("fs.mkdir(") >= 0 && watch.indexOf("fs.mkdir(") < watch.indexOf("watchFolder("), "mkdir before the watch");
  assert.doesNotMatch(watch, /got === null\) return/, "a reject never ends the watch");
  assert.match(watch, /WATCH_RETRY_MS/, "a reject or [] waits before the next watch");
});

test("side: folded FILES stops its folder watch; FILES picks it up again when it opens", () => {
  assert.match(src, /this\.files\.pause\(\)/);
  assert.match(files, /^ {2}pause\(\) \{/m);
});

test("signpage: no letter is sent to a reader that is gone", () => {
  assert.doesNotMatch(sign, /\btell\(/);
});
