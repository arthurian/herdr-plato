// The side role: the right column under SIGNALS. An accordion of FEED and FILES, one open at a
// time, FEED on top. The open one is shared "plato.side" ("feed" or "files", missing is
// "feed"), which the route's SWAP (⌘K w) flips, so the choice holds in every space and after
// Herdr quits. A click on the folded heading runs SWAP too.
// FEED lists today's reports (plato-post report) from the tabs of the current space, newest
// first: the tab code, the time and the report. A click on one opens REVIEW on today, with the
// result of that report picked. It reads the posts again when a file under today's post folder
// changes, and at midnight. FILES is the folder tree (files.js, this role's helper).

import { div } from "gpui-kit";
import { v_flex, h_flex, Scrollbar } from "gpui-base";
import { spaces, panes, focused, shared, run, readTextFile, watchFolder, appHome, checking } from "herdr";
import { C, box } from "./look.js";
import { stops, currentStop } from "./line.js";
import { dayKey, parseDay } from "./day.js";
import { parsePost, postNameOrder, tabFacts, feedRows, feedCountWords } from "./reviewdata.js";
import { LINE, SIDE } from "./shared.js";
import Files from "./files.js";
import * as fs from "fs/promises";

const DATA = "plato-data"; // the day files and posts (recorder.js, plato-post), under the app home
const WATCH_RETRY_MS = 30000; // after a watch that failed or ended, wait this long before the next

export default class Side {
  init(p, cx) {
    this.files = new Files();
    this.files.init(p);
    this.posts = [];
    this.codes = new Map(); // terminal -> tab code, from today's day file (closed tabs too)
    this.day = null; // the day key the posts are from
    this.gen = 0;
    if (checking()) return;
    this.read(cx);
    this.watch(cx);
    this.midnight(cx);
  }

  dir() {
    return `${appHome()}/${DATA}`;
  }

  /** Read today's posts and day file; a later read wins. */
  read(cx) {
    const gen = ++this.gen;
    cx.spawn(async (cx) => {
      const now = Date.now();
      const key = dayKey(now);
      const folder = `${this.dir()}/posts/${key}`;
      const posts = [];
      for (const n of (await fs.readdir(folder).catch(() => [])).filter((f) => f.endsWith(".md")).sort(postNameOrder)) {
        const p = parsePost(n, await readTextFile(`${folder}/${n}`).catch(() => ""));
        if (p) posts.push(p);
      }
      const events = parseDay(await readTextFile(`${this.dir()}/${key}.json`).catch(() => null));
      if (gen !== this.gen) return;
      this.day = key;
      this.posts = posts;
      this.codes = new Map(tabFacts(events, now, true).map((t) => [t.a, t.code]));
      cx.notify();
    });
  }

  /** Watch plato-data (macOS watches it whole); read again when a path under today's post
   *  folder changes, or when a batch names the folder itself (refresh everything). The folder is
   *  made first, as the recorder does, so a first start can watch it. A watch that fails or ends
   *  with [] waits WATCH_RETRY_MS, then reads and watches again, so it never spins or stops. */
  watch(cx) {
    cx.spawn(async (cx) => {
      const root = this.dir();
      await fs.mkdir(root, { recursive: true }).catch(() => {});
      const got = await watchFolder(root).catch(() => null);
      const today = `${root}/posts/${dayKey(Date.now())}/`;
      if (got?.length) {
        if (got.some((f) => f === root || f.startsWith(today))) this.read(cx);
        this.watch(cx);
        return;
      }
      cx.timer.after(WATCH_RETRY_MS, (cx) => { this.read(cx); this.watch(cx); });
    });
  }

  /** At midnight, start on the new day's (empty) post folder. */
  midnight(cx) {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    cx.timer.after(next - now.getTime() + 1000, (cx) => { this.read(cx); this.midnight(cx); });
  }

  render(cx) {
    const all = stops(shared(LINE) ?? null, spaces(), panes());
    const cur = currentStop(all, focused());
    const active = spaces().find((s) => s.active)?.id;
    const letter = cur?.letter ?? (shared(LINE)?.slots ?? []).find((s) => s.space && s.space === active)?.letter ?? null;
    const live = new Map(all.filter((s) => s.terminal).map((s) => [s.terminal, s.code]));
    const rows = this.day === dayKey(Date.now()) ? feedRows(this.posts, (a) => live.get(a) ?? this.codes.get(a) ?? null, letter) : [];
    const count = feedCountWords(rows.length);
    if (shared(SIDE) === "files") {
      return v_flex().id("side").size_full().min_h(0)
        .child(this.folded(`▸ feed · ${count}`, "side-feed"))
        .child(div().flex_1().min_h(0).child(box(`▾ ${this.files.title()}`, scroll("files-scroll", this.files.body(cx)), "files")));
    }
    this.files.pause(); // folded: no folder watch, no redraws for it
    return v_flex().id("side").size_full().min_h(0)
      .child(div().flex_1().min_h(0).child(box(`▾ feed · ${count}`, scroll("feed-scroll", this.feed(rows)), "feed")))
      .child(this.folded("▸ files", "side-files"));
  }

  /** The reports, or a dim line when there are none. */
  feed(rows) {
    if (!rows.length) return div().text_color(C.dim).child("no reports in this space today");
    return v_flex().gap(8).children(rows.map((r, i) => v_flex().id(`feed-${i}`).cursor_pointer()
      .hover((s) => s.bg(C.glow))
      .on_click(() => run(`plato.review:${this.day} day ${r.terminal}@${r.time}`))
      .child(h_flex().gap(8)
        .child(div().font_weight(700).text_color(C.bright).child(r.code))
        .child(div().text_color(C.dim).child(r.clock)))
      .child(div().min_w(0).text_color(C.text).child(r.text))));
  }

  /** A folded section: its heading in a one-line box; a click runs SWAP. */
  folded(label, id) {
    return div().flex_none().p(2).child(
      div().border_1().border_color(C.glow).p(1).child(
        div().id(id).border_1().border_color(C.fg).px(6).py(3).cursor_pointer().text_color(C.dim)
          .hover((s) => s.text_color(C.bright))
          .on_click(() => run("plato.swap"))
          .child(label.toUpperCase())));
  }
}

/** A box that takes the height its parent gives it and scrolls its content, with a bar on top
 *  (Herdr's overflow_y_scrollbar loses the flex size; review.js does the same). */
function scroll(id, content) {
  return div().relative().flex_1().min_h(0)
    .child(v_flex().id(id).absolute().inset_0().overflow_y_scroll().child(content))
    .child(Scrollbar.vertical(id).absolute().inset_0());
}
