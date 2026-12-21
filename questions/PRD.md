# Deep Talk — v1 PRD (draft)

App version of the "Deep Talk" question card game (~100 plays of the physical game; ~400 questions, DE + EN already in Excel).

**Goal of v1:** replace the physical deck with a phone-passed-around app that runs the *core played loop* well. Everything speculative stays out.

**Decisions (locked after clarification):**
- Platform: **web app** (single page, local storage, no backend/accounts)
- Scope: **core + action cards** (Ask someone else, Everyone answers, Bullshit, Guess someone's story) — **no drinking mode**
- Ratings: **skip** (revisit after playtests)
- Anti-redraw: **pick ends the round** — the undealt N−1 cards are discarded, no redraw
- Action cards: **twist on the picked question** — never dealt; revealed shortly after the pick (mobile equivalent of the physical "draw a replacement" rule, without the extra draw)

**Product philosophy (from rule set, German original needs translation):** honesty is the key rule; no right/wrong answers; you cannot win; the goal is conversations that make people feel not alone with their experiences.

---

## In scope for v1

1. **Question bank** — all ~400 questions (DE/EN), imported from the Excel file. Language toggle.
2. **Deck selection by topic** — multi-category tagging (one question can sit in several topics). Player picks 1+ topics at setup.
3. **Core loop = "draw 3, choose 1"** — pull 3, the puller picks the one that fits the current vibe. Card count configurable (2 / 3 / 5 deal) as a setting, default 3.
4. **Anti-redraw rule** — no endless skipping: the choice is final once picked. (Exactly how strict: see Open points.)
5. **Answer modes** — the puller either answers themselves or asks someone else (they pick the person). Simple toggle/copy on the play screen: "Answer it" / "Ask someone"; free choice, no forced randomization in v1.
6. **Group-size modes** — first setup button trio 2 / 3–4 / 5+:
   - **2 (1-on-1):** fewer cards dealt (default 2), hint text: slow down, take time, no superficial answers.
   - **3–4:** standard; default 3 cards.
   - **5+ (party):** deal only 1 card per person, answer timer (2 min/person) on by default, one-time pop-up explaining why (big groups fragment focus; timer keeps it engaging).
7. **Setup = 4 buttons, zero config** — first screen shows exactly 4 big buttons: **2 / 3–4 / 5+ / custom**. Tapping a group size starts the game immediately with that mode's defaults. "Custom" opens the full setup (players → topics → options) for everyone who wants control.
8. **Question display** — all dealt questions visible at once as text (no card-flip friction). Long questions: short core-question preview first; tap to open full question + its 3–5 sub-questions. In 1-card mode show full detail immediately.
9. **Assignment types** (data axis, every question has exactly one): *Tell us*, *Story time*, *Topic card*, *Sentence completion*. Shown as a small badge on the card; topic cards open their sub-questions.
10. **Add your own question** — quick add form (question text, topic, assignment). Only local, no community features.
11. **Action cards** (togglable at setup) — never dealt as cards. On ~1/4 of picks a random enabled action lands as a **twist** on the picked question: the question opens normally, then an accent badge fades in next to the assignment badge and the card takes the accent tint. Tap the badge for its explanation.
    - *Ask someone else* — the puller assigns this question to a person of their choice.
    - *Everyone answers* — everyone answers this question in turn (optionally vote to pass, >50% required).
    - *Bullshit* — answer with a made-up, ludicrous story with a straight face.
    - *Guess someone's story* — the puller guesses what another player would answer.

## Out of scope for v1 (parked)

- **Drinking mode** — parked: unresolved ethical concern in the brief.
- **Gender-only cards** (only men/women answer) — parked: author notes they'd get backlash, dated.
- **Bullshit mode as a game-wide switch** — parked; Bullshit exists in v1 as an action twist only.
- **Quality ratings** — (decision below). Parked by default: tentative idea even from the author.
- **Community version** (submissions, admin approval, credits) — v2.
- **Library/browse mode** (use app without playing) — v2; cheap to add once bank exists.
- **Use-case tags** (first-date deck, family…) — second tag axis, later; overlaps with topics, launch topics only.
- **AI-generated questions** — separate later idea.
- **Accounts/sync/backend** — local-only app in v1 (questions + added questions live on device). One phone per group.
- **Physical-card-game visual alignment** — unclear if wanted; minimal design first.

## Screens (v1)

1. **Setup:** two levels — first screen = 4 buttons (2 / 3–4 / 5+ / custom); group-size tap = instant start with defaults. "Custom" opens options for people who want control: topics (multi-select), language, card count, timer, action cards (master on/off toggle, visually distinct from individual card toggles). No group size and no names inside custom — group size lives only on the first screen.
2. **Draw:** all dealt questions as text rows/cards + assignment badge; tap a card → straight into the question view (no confirmation; choice is final — no redraw).
3. **Question view:** puller answer / name+pick person; a twist (if any) appears as a second badge after a moment — tap it for the explanation; names come from a free-text picker when someone is asked; timer chip in party mode; sub-questions listed on topic cards; "Answered" → back to Draw. No scores, no history in v1.
4. **Add question** (from setup menu): text, topics, assignment → saved locally, immediately playable.

## Data model

- Question: `id, text_en, text_de, topics[] (multi), assignment (exactly one), sub_questions[] (for topic-card/sentence-completion), own (bool)`.
- ActionCard: `id, type (ask-someone | everyone | bullshit | guess), label_en/label_de, description_en/de`.
- Topic: `id, label_en, label_de`. Expected ~10+ topics from the hand-made 5 (Personality & Interests, Emotional stories, Love & relationships, Sex, Work) + what the bank needs.
- Rule set / intro text gets translated for an in-app "What is this?" screen.

## Build plan

1. Import: Excel → JSON (+ AI assist for multi-category tagging, confidence score, manually review low-confidence ones). **Needs the Excel file placed in the repo.**
2. Translate German rule set (for the in-app "What is this?" screen).
3. Build web app (plain HTML/JS or small framework, local storage) with the 5 screens.
4. Playtest with a real group; delete whatever doesn't feel good; layer more (use-case tags, library mode) only after.

---

## Open points → all answered (scope locked)

- [x] Platform → web app
- [x] v1 scope → core + action cards, no drinking
- [x] Ratings → skip
- [x] Anti-redraw → pick ends the round
- [x] Action cards → twist revealed after the pick (not dealt)
- [ ] Open asset: question Excel file not yet in repo; rule-set translation
