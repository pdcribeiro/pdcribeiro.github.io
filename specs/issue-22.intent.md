# Question draw — single-screen accordion

<!-- approved:spec — human answered the spec interview on issue #22 (interaction = accordion, no separate pick step, answer + "Next" on one screen, "do it"), 2026-12-21 -->

## Problem

Who has it: playtesters of the questions prototype (`questions/prototype/`). What it costs them: the draw flow navigates to a separate full-screen question view, so the dealt cards disappear from view and context is lost mid-round. Why now: the prototype is the active playtest surface; navigation friction breaks the game's "see everything, stay in the moment" loop.

## Acceptance criteria

- Given a deal of ≥2 cards, When the draw screen renders, Then all dealt cards are visible together as compact rows on a single screen (no navigation away).
- Given cards visible on the draw screen, When the user taps a card, Then that card expands in place showing the full question text (emphasis), while the other cards stay visible collapsed — no screen change.
- Given one card expanded, When the user taps a different card, Then emphasis moves: the previous card collapses and the tapped card expands, still on the same screen.
- Given a topic card is expanded, Then its sub-questions render inside the expanded card.
- Given a card expanded, When the user presses "Next", Then the round advances on the same screen: puller rotates, a new deal replaces the cards, undealt cards are discarded (anti-redraw preserved — no redraw).
- Given party mode (timer on), Then a timer chip renders on the question-selection screen outside the card list, auto-starts at 2:00, counts down per second, and resets for each new round.
- Given action cards enabled and a twist assigned to a card (demo rule: 2nd dealt card always; otherwise ~25% per card), When that card becomes the active/emphasized card, Then the twist badge fades in after ~0.8s, the card takes the accent tint, and tapping the badge shows the twist description — same rendering as today, relocated inline.
- Given a 1-card deal (party mode default), When the draw screen renders, Then the single card is rendered expanded (full detail immediately, no change vs today).

## Non-goals

- Redesigning the action-card UI — deferred: build/ship the accordion first, rethink action-card UX afterwards (human decision, issue #22). Current twist rendering is only relocated inline, unchanged.
- Re-instating answer controls ("I answer" / "Ask someone"): removed by design; answering happens off-app.
- Redrawing cards within a round (anti-redraw stays locked).
- Changes to setup, add-question, info screens or the data model.

## Edge cases & error states

- No card ever emphasized this round: "Next" still advances (round is discarded; puller rotates).
- Deck has fewer cards than the deal size or is empty: existing fallback (single card) applies; single card renders expanded.
- Timer reaches 0: chip stops at 0:00 (existing behavior).
- Language toggled mid-round: expanded state and badges re-render in the new language.
- Emphasis switch while a twist fade-in is pending: pending reveal for the previous card is cleared.

## Success metric

- Playtest: a full round (browse cards → expand/pick → answer → Next) completes on one screen without navigation, and the puller perceives no lost "card overview" moment.

## File-level plan

Files: `questions/prototype/app.js`, `questions/prototype/index.html`. Target PR ≤300 lines (prototype is small; expected well under).

1. `app.js` state: drop `picked`/`qview` (and the `"question"` screen); add per-card `active` emphasis (`activeIdx`) and per-card precomputed `twist` on deal (`deal()`: demo card idx 1 always gets a twist when actions on; others ~25% each).
2. `app.js` logic: `pick(i)` → `activate(i)` (set `activeIdx`, schedule/toggle twist reveal via existing `TW` timers, no screen change); `answered()` → `next()` (stop timer, rotate puller, `startRound()` re-deals on the same screen) — keep round/screen state machine, remove `qView()` merge into `drawView()`.
3. `app.js` views: `drawView()` renders collapsed card rows plus the active card's inline detail (badge, question text, sub-questions, twist badge + description — markup reused from today's `.qcard`/`qView()`); footer "Next" CTA; timer chip above the card list when `S.timer`.
4. `index.html` styles: expanded-card state (reuse `.qcard` styles for the emphasized row), dimmed collapsed rows, timer chip placement on the draw screen. No style-system changes.
5. Tests (step 3): zero-dependency Node harness against the pure logic (`deal`, `activate`, `next`, timer reset) plus rendered-string assertions per Given/When/Then above.
