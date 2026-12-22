# Question draw — single-screen accordion

<!-- approved:spec — human answered the spec interview on issue #22 (interaction = accordion, no separate pick step, answer + "Next" on one screen, "do it"), 2026-12-21 -->
<!-- amended: human comment "@pi remove the action card display ui for now. approved" — plan approved with the action-card display UI removed from the play flow, 2026-12-21 -->

## Problem

Who has it: playtesters of the questions prototype (`questions/prototype/`). What it costs them: the draw flow navigates to a separate full-screen question view, so the dealt cards disappear from view and context is lost mid-round. Why now: the prototype is the active playtest surface; navigation friction breaks the game's "see everything, stay in the moment" loop.

## Acceptance criteria

- Given a deal of ≥2 cards, When the draw screen renders, Then all dealt cards are visible together as compact rows on a single screen (no navigation away).
- Given cards visible on the draw screen, When the user taps a card, Then that card expands in place showing the full question text (emphasis), while the other cards stay visible collapsed — no screen change.
- Given one card expanded, When the user taps a different card, Then emphasis moves: the previous card collapses and the tapped card expands, still on the same screen.
- Given a topic card is expanded, Then its sub-questions render inside the expanded card.
- Given a card expanded, When the user presses "Next", Then the round advances on the same screen: puller rotates, a new deal replaces the cards, undealt cards are discarded (anti-redraw preserved — no redraw).
- Given party mode (timer on), Then a timer chip renders on the question-selection screen outside the card list, auto-starts at 2:00, counts down per second, and resets for each new round.
- Given action cards on during play, Then no action/twist UI renders on any play surface (twist badge, accent tint, fade-in and description all removed from the draw flow) — the setup toggles remain as configuration for the future action-card feature.
- Given a 1-card deal (party mode default), When the draw screen renders, Then the single card is rendered expanded (full detail immediately, no change vs today).

## Non-goals

- Any action-card display during play — REMOVED per human amendment ("remove the action card display ui for now"): no twist badge, tint or fade-in until a dedicated follow-up design. Setup toggles stay.
- Re-instating answer controls ("I answer" / "Ask someone"): removed by design; answering happens off-app.
- Redrawing cards within a round (anti-redraw stays locked).
- Changes to setup, add-question, info screens or the data model.

## Edge cases & error states

- No card ever emphasized this round: "Next" still advances (round is discarded; puller rotates).
- Deck has fewer cards than the deal size or is empty: existing fallback (single card) applies; single card renders expanded.
- Timer reaches 0: chip stops at 0:00 (existing behavior).
- Language toggled mid-round: expanded state and badges re-render in the new language.

## Success metric

- Playtest: a full round (browse cards → expand/pick → answer → Next) completes on one screen without navigation, and the puller perceives no lost "card overview" moment.

## File-level plan

Files: `questions/prototype/app.js`, `questions/prototype/index.html`. Target PR ≤300 lines (prototype is small; expected well under).

1. `app.js` state: drop `picked`/`qview` (and the `"question"` screen); add `activeIdx` emphasis. Remove ALL twist machinery from the play flow (`pick`, `qView`, `TWIST_*`, `DEMO_TWIST_CARD`, `TW`/`clearTwist`) per amendment — no replacement action UI yet.
2. `app.js` logic: `pick(i)` → `activate(i)` (set `activeIdx`, no screen change); `answered()` unchanged as Next handler (stop timer, rotate puller, re-deal on the same screen).
3. `app.js` views: `drawView()` renders collapsed card rows plus the active card's inline detail (badge, question text, sub-questions reused from today's `.qcard` markup); footer "Next" CTA; timer chip above the card list when `S.timer`; timer auto-start/refactor extracted into `timerTick` for testability, replacing the file-end render wrapper.
4. `index.html` styles: expanded-card state (reuse `.qcard` styles for the emphasized row), dimmed collapsed rows, timer chip placement on the draw screen. No style-system changes.
5. Tests (step 3): zero-dependency Node harness against the pure logic (`deal`, `activate`, `next`, timer reset) plus rendered-string assertions per Given/When/Then above.
