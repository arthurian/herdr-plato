// route.js imports Herdr, so Node cannot run it; this checks its source instead.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../route.js", import.meta.url), "utf8");

test("route: no agenda code is left", () => {
  assert.doesNotMatch(src, /agendaMode/);
  assert.doesNotMatch(src, /agendaview|agendaweek|\.\/agenda\.js/);
  assert.doesNotMatch(src, /agenda(At|Cursor|Go|SignOn|Look|Frame)\b|\bclaim\(|showCascade|readDay/);
});

test("route: arrow shows or hides the NEXT1 arrow, and the choice is kept in shared state", () => {
  assert.match(src, /if \(c === "arrow"\) return setShared\(ROUTE_ARROW, shared\(ROUTE_ARROW\) === false\);/);
  // On until it is turned off: a missing key draws the arrow.
  assert.match(src, /const arrow = shared\(ROUTE_ARROW\) !== false;/);
  assert.match(src, /arrow \? this\.run\(run1\) : \[\]/);
  // Only the run is hidden: the WAITING tags and the readout's NEXT1 line do not read it.
  assert.equal(src.match(/ROUTE_ARROW/g).length, 4);
});

test("route: the title note shows TREE and ARROW ON or ARROW OFF, not REVIEW", () => {
  assert.match(src, /this\.routeNote\(tree, arrow\)/);
  assert.match(src, /`ARROW \$\{arrow \? "ON" : "OFF"\}`/);
  assert.doesNotMatch(src, /note-review/);
});

test("route: swap flips the right column between FEED and FILES, kept in shared state", () => {
  assert.match(src, /const next = shared\(SIDE\) === "files" \? "feed" : "files";\n\s*setShared\(SIDE, next\);/);
});

test("route: the line copy records arrivals, before the FOCUS branch, so FOCUS has them too", () => {
  const render = src.slice(src.indexOf("  render(cx) {"));
  const arrive = render.indexOf("this.arrive(");
  assert.ok(arrive > 0, "render calls this.arrive");
  assert.ok(arrive < render.indexOf("this.slimFrame("), "before the FOCUS frame");
  assert.match(src, /arrivalFor\(this\.prev, cur, now, lastAt\)/);
  assert.match(src, /setShared\(ARRIVAL, a\)/);
});

test("route: REVIEW folds back to the side panel", () => {
  assert.match(src, /run\("layout\.select", \{ stack: "box", child: "box-side" \}\)/);
  assert.doesNotMatch(src, /box-line/);
  assert.match(src, /parseReviewCommand\(c\)/);
});

test("route: SWAP while the right column is hidden says what it did", () => {
  assert.match(src, /swapNotice\(/);
  assert.match(src, /setShared\(NOTICE, /);
});
