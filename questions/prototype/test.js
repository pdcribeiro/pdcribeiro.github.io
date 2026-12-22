// Zero-dependency test harness for the Deep Talk prototype (issue #22 spec).
// Loads app.js in a stubbed DOM context and asserts each Given/When/Then criterion.
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

// ---- stubs -------------------------------------------------------------
const appEl = {
  innerHTML: "",
  insertAdjacentHTML(_pos, html) { this.innerHTML += html; },
};
const sandbox = {
  appEl,
  document: { querySelector: () => appEl },
  window: { addEventListener() {} },
  localStorage: { getItem: () => null, setItem() {} },
  setTimeout: (fn) => { sandbox.__timeout = fn; return 1; },
  clearTimeout: () => { sandbox.__timeout = null; return 0; },
  setInterval: (fn) => { sandbox.__interval = fn; return 1; },
  clearInterval: () => { sandbox.__interval = null; return 0; },
  console, Math, JSON, Object, Array, String, Number, Date,
};
vm.createContext(sandbox);
const CWD = __dirname;
vm.runInContext(fs.readFileSync(path.join(CWD, "app.js"), "utf8"), sandbox, { filename: "app.js" });
// top-level let/const stay in the context's lexical scope: read via evaluation
const E = (expr) => vm.runInContext(expr, sandbox);

// ---- tiny assert suite ---------------------------------------------------
let passed = 0; const failures = [];
function ok(name, cond) { if (cond) { passed++; } else { failures.push(name); } }
function check(name, fn) {
  try { const r = fn(); if (r === false) throw new Error("returned false"); ok(name, true); }
  catch (e) { failures.push(`${name} → ${e.message}`); }
}
const html = () => appEl.innerHTML;

// ---- helpers -------------------------------------------------------------
function quickStart() { E('quickStart("3-4")'); } // default deal: 3 cards
function cardTexts() { return E('S.drawn.map(c => S.lang==="de" ? c.q.text_de : c.q.text_en)'); }

// AC1 — all dealt cards visible together, one screen, no navigation
check("AC1: fresh deal renders all cards as compact rows on the draw screen", () => {
  quickStart();
  const n = E("S.drawn.length");
  return E('S.screen') === "draw" && n >= 2 && html().split('class="card ').length - 1 === n;
});
check("AC1: each dealt card's text is present in the rendered board", () => cardTexts().every(t => html().includes(t.replace(/</g, "&lt;").replace(/&/g, "&amp;"))));

// AC2 — tap a card: expands in place, others stay visible collapsed
check("AC2: tapping a card expands it inline (no screen change)", () => {
  E("activate(1)");
  return E("S.screen") === "draw" && html().includes("expanded") && html().includes(cardTexts()[1].replace(/</g, "&lt;"));
});
check("AC2: other cards remain visible collapsed next to the expanded one", () => html().split('class="card expanded"').length - 1 === 1 && html().includes(cardTexts()[0].replace(/</g, "&lt;")));

// AC3 — tap another card: emphasis moves on the same screen
check("AC3: tapping a different card moves emphasis (previous collapses)", () => {
  E("activate(2)");
  return E("S.activeIdx") === 2 && E("S.screen") === "draw" && html().split("expanded").length - 1 >= 1 && html().includes(cardTexts()[2].replace(/</g, "&lt;"));
});
check("AC3: only one card carries the expanded class", () => html().split('class="card expanded"').length - 1 === 1);

// AC4 — topic card expanded shows sub-questions inside the card
check("AC4: sub-questions render inside the expanded card", () => {
  E('S.drawn=[{kind:"question", q:allQ().find(q => q.sub_questions.length), open:false}]; S.activeIdx=0; render()');
  const subs = E("S.drawn[0].q.sub_questions");
  return html().includes("sub") && subs.every(s => html().includes(s.replace(/</g, "&lt;")));
});

// AC5 — Next: round advances on the same screen, puller rotates, undealt discarded
check("AC5: Next advances the round on one screen and rotates the puller", () => {
  E('S.names=["A","B"]; S.pullerIdx=0');
  const before = E("S.drawn.slice(0).map(c=>c.q.id)");
  E("answered()");
  const after = E("S.drawn.slice(0).map(c=>c.q.id)");
  return E("S.screen") === "draw" && E("S.pullerIdx") === 1 && JSON.stringify(after) !== JSON.stringify(before);
});
check("AC5: no redraw control exists — anti-redraw preserved (pick implicit, no redraw UI)", () => !html().includes("redraw") && !html().includes("Redraw"));

// AC6 — party timer: chip on the screen outside cards, auto-start, per-second, reset per round
check("AC6: timer chip renders above the card list when timer is on", () => {
  E('S.timer=true; S.tleft=120; render()');
  return html().includes('class="timer') && html().indexOf('class="timer') < html().indexOf('<div class="cards');
});
check("AC6: timer auto-starts at 2:00 and ticks down each second", () => {
  E("startRound()");
  const t0 = E("S.tleft");
  const tick = sandbox.__interval;
  if (typeof tick !== "function") throw new Error("no interval started");
  if (t0 !== 120) throw new Error("tleft=" + t0);
  tick();
  return E("S.tleft") === 119;
});
check("AC6: timer stops at 0:00", () => { E("S.tleft=1"); sandbox.__interval(); const t = E("S.tleft"); return t === 0 && sandbox.__interval === null; });
check("AC6: Next resets the timer for the new round", () => { E("answered()"); return E("S.tleft") === 120; });

// AC7 (amended) — action/twist display UI removed from the play flow
check("AC7: no action-card twist UI on the play surface (badge/tint/fade removed)", () => E("S.actionsOn=true") === true && !html().includes("badge action") && !html().includes("actioncard") && !html().includes("reveal"));
check("AC7: old question screen and twist machinery are gone", () => E("typeof qView") === "undefined" && E("typeof pick") === "undefined" && E("typeof TWIST_CHANCE") === "undefined");

// AC8 — 1-card deal renders expanded immediately
check("AC8: single-card deal renders expanded (full detail) immediately", () => {
  E("quickStart('5+')"); // party default: 1 card
  return E("S.drawn.length") === 1 && html().split('class="card expanded"').length - 1 === 1;
});

// Edge — language toggled mid-round keeps expanded state
check("Edge: language switch mid-round keeps the expanded card (translated)", () => {
  quickStart();
  E("activate(0)");
  E("setLang()");
  const before = E("S.activeIdx");
  return before === 0 && html().includes("expanded") && E('S.lang') === "de";
});

// Edge — Next without any expanded card still advances
check("Edge: Next without emphasis advances the round", () => {
  E('quickStart("3-4"); S.activeIdx=null; render()');
  E("answered()");
  return E("S.screen") === "draw" && E("S.activeIdx") === null;
});

// ---- report --------------------------------------------------------------
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { for (const f of failures) console.log("FAIL: " + f); E("stopTimer()"); process.exit(1); }
E("stopTimer()");
process.exit(0);
