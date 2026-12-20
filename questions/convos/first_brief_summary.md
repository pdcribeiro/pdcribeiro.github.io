# Deep Talk — App Brief

Extracted from `deep-talk-transcript.txt` (transcript of the idea conversation). Only app-related content; unrelated chatter excluded.

> ⚠️ **Read with a grain of salt.** The conversation was exploratory brainstorming, so most of this is ideas and loose leanings, **not settled decisions**. Only the game mechanics reflect how he has actually played ~100 times. Treat everything else — especially anything about ratings, action-card defaults, UI flow, and tagging — as tentative and open to change.

## The idea
App version of **"Deep Talk"**, a physical question card game the friend has played ~100 times, mostly with strangers/fellow travelers. Purpose: enable deep connecting conversations — they build friendships, trust, learning, and relieve the feeling of being alone with your experiences.

Philosophy (from the game's rule set, written in German, needs translating for the app):
- Only humans needed; communication is the goal
- Most important rule: **honesty**
- No right or wrong answers; you cannot win

## Existing assets
- ~400 questions in an Excel file, already in German **and** English
- A German rule set / intro text (translation needed)
- A first hand-made categorization (see below)

## Question data model
Each question carries:

- **Topic categories (one or more).** Questions often fit multiple categories (work, private, love, relationship, sex…), so multi-tagging is explicitly wanted. Decks are built from these: e.g. a first-date deck, a family deck, a sex+love deck for a partner.
  - His current hand-made categories: Personality & Interests (intro/get-to-know), Emotional stories, Love & relationships, Sex, Work. Expecting ~10+ total.
- **One "assignment" per question (exactly one, second axis):**
  - *Tell us* — straightforward answer
  - *Story time* — tell your own story (e.g. breakups: been dumped, bad rejection, dumped someone)
  - *Topic card* — one topic + ~5 sub-questions (e.g. topic "Birth": opinions on birth, natural vs C-section, how you'd want your own child to come into the world…)
  - *Sentence completion*
  - Total ~5 assignments planned
- **Quality rating** (up/down votes; some pre-rated, users can vote).
  - Purpose (idea): people play the best-rated questions first.
  - Tentative leaning: rating **not** visible during play (avoid pre-judging a question); working in the background via a "high rated only" filter toggle. He himself said "this is just an idea". Sorting/auto-ordering: openly undecided.

## Game mechanics (from how the physical game is played)
- **Draw 3 questions, choose one** that fits the current vibe of the conversation (prevents jarring jumps, e.g. party story → abortion). Setting optional: always deal 2 / 3 / 5 cards.
  - Anti-abuse: must not enable endless skipping/redrawing — people skip through cards in real play.
- **The puller either** answers the chosen question themselves (lighter; people avoid the uncomfortable) **or** asks it to someone else (bolder; you hear things people wouldn't volunteer). Could be a randomized in-app mix.
- **Group size changes dynamics** — app should adapt:
  - **1-on-1:** fewer cards drawn = better game; guidance: take time for answers, don't accept superficial answers, goal is the best conversation with the least cards, not going through them fast.
  - **3–4 players:** standard mode.
  - **5–8 players:** party mode — enable an answer **timer (e.g. 2 min/person)** and deal **only 1 card per person** (dealing/choosing 3 is too slow and kills the vibe). Show a pop-up explaining recommendations for big groups, since new players don't know this. 6+ without a timer tends to fragment focus; alcohol makes big groups harder, small groups (2–4) deeper.

## Action cards
Drawn among the 3 cards; if one comes up, its effect applies that round (e.g. you draw an extra card to replace it). Toggled at game setup.

- **Ask someone else** — pull extra card(s), the puller assigns a question to a person of their choice.
- **Everyone answers** — the whole round answers the question. Played variant: round votes to pass a question around (needs >50%); passing *every* question around is boring in bigger groups.
- **Bullshit** — answer with a completely made-up, ludicrous story with a straight face; reveal the card at some point (maybe in the end). Adds humor; people may also suspect you wrongly.
- **Guess someone's story** — you invent/tell what you think another person's answer was (e.g. their first kiss).
- **Only men / only women answer** (non-binary people choose themselves) — he notes this would probably get backlash nowadays; dated.
- **Drinking mode** — toggled via a button (drinking version of the game). What worked: voted drinking rules (if people didn't like your answer enough, they vote and you drink). What failed: "answer or drink" options — people dodge all interesting questions by drinking. Concern was raised about the app promoting drinking culture (unresolved; alternatives like charity donations or stretching were mentioned but dismissed as unrealistic).
- **Bullshit mode** — also a switchable version.
- **Rejected idea:** scoring points for tricking people (turns it into a different game; people would stop telling funny stories to optimize points).

Action cards should be **visible as cards** in the draw (keeps the randomness tangible; also keeps parity with a possible future physical card game). Tapping an action card shows its explanation in-game.

## Other planned features
- **Add new questions** yourself as you come up with them (AI-generated questions mentioned as a later, separate idea).
- **Community version (v2 idea):** users submit questions, an admin approves them, approved questions enter the game credited with the contributor's name. Many existing questions came from travelers worldwide.
- **Library mode:** browse all decks and questions without playing — for people who just want good questions for real situations (questions to ask your grandmother, a first date) without making it a "game".
- **Use-case tags (later):** a second, optional tag axis — pre-made assortments per social situation (first date, family…). Distinct from topic; overlap risk acknowledged. Leaning (tentative): launch with topics only, add use-case tags later.

## Setup & UI direction (tentative — discussed, not settled)
- Setup must be **fast**: confirm-default, confirm-default, confirm-default (players / categories / action cards), then start immediately. Changing a default opens the options; otherwise you don't see the detail.
- First screen: **choose number of players** (e.g. three buttons: 2 / 3–4 / 5+), with group-size adaptive defaults (timer, card count, suggested decks) and a short pop-up explaining why.
- Screen-by-screen, minimal reading suggested by the other speaker; an "advanced/more configuration" option for those who want it. Action cards may not even need to be explained upfront — learn in play.
- **Question display:** show all 3 (or 1) questions at once as text, not simulated card-tapping (too much friction). Long questions show a **core question/preview** first; tapping opens the full question with its 3–5 sub-questions (showing everything at once would be overwhelming). In party mode (single card) show full detail immediately.
- Design vision: minimal. He likes simple design; not a design person. Possibly make app visuals match a future physical card game (unclear if desirable).

## Tech / scope notes
- One phone passed around in a group setting (whoever asks picks the person).
- Build **simple first**: base game (questions, deck selection, core mechanics) before all the layers/modes; prototype fast, delete what doesn't feel good.
- AI can help categorize the 400 questions (with confidence scores for manual review of low-confidence ones).
- Suggested flow: feed the data in, generate the app with AI assistance.
