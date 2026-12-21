# Deep Talk v1 — Mockups (ASCII)

Design: minimal, phone-width, big tap targets. Language EN/DE everywhere.

## 1 — Setup
```
┌──────────────────────────────┐
│                   [EN] [?]  │
│                              │
│         DEEP TALK            │
│                              │
│   ┌──────────────────────┐   │
│   │          2           │   │   ← tap = start
│   ├──────────────────────┤   │      immediately
│   │         3–4          │   │      with defaults
│   ├──────────────────────┤   │
│   │          5+          │   │   ← party defaults:
│   ├──────────────────────┤   │      1 card + timer
│   │        custom        │   │   ← opens full setup
│   └──────────────────────┘   │
└──────────────────────────────┘
```
Custom setup (opened by "custom") — no group size, no names here:
```
┌──────────────────────────────┐
│  ← back                      │
│  TOPICS (default: 3 checked) │
│  ☑ Personality  ☑ Emotional  │
│  ☑ Love         ☐ Sex        │
│  ☐ Work        [+ own]       │
│                              │
│  OPTIONS                     │
│  Cards: [3]   Timer: [off]   │
│                              │
│  ACTION CARDS                │
│  ┌──────────────────────┐    │
│  │ Action cards    [ON] │    │   ← master toggle: dark
│  └──────────────────────┘    │      when on
│   Ask someone else      ○─   │   ← individual: dashed,
│   Everyone answers      ○─   │      dimmed
│   Bullshit              ○─   │
│   Guess someone's story ○─   │
│                              │
│  ┌────────────────────────┐  │
│  │        START           │  │
│  └────────────────────────┘  │
└──────────────────────────────┘
```

## 2 — Draw (3-card deal)
```
┌──────────────────────────────┐
│ [End]                        │
│ Pick one — choice is final   │
│                              │
│ ▸ Tell us                    │
│ What's the best compliment   │
│ you've ever received?    …   │  ← tap = straight into
│                              │     the question view
│ ▸ Story time                 │     (no confirm step)
│ A time you were completely   │
│ wrong about someone.         │
│                              │
│  (others are discarded after │
│   the tap — no redraw)       │
└──────────────────────────────┘
```

## 3 — Question view
```
┌──────────────────────────────┐
│ TELL US · [EVERYONE ANSWERS] │  ← twist badge (accent) fades in
│ What's the best compliment   │     ~1s after the pick; tap = explanation
│ you've ever received?        │
│                              │
│ ┌──────────┐ ┌────────────┐ │
│ │          │ │            │ │
│ │ I answer │ │ Ask someone│ │   ← puller decides
│ └──────────┘ └────────────┘ │
│        (if asked:)           │
│  Who?  [Tom ✕]  [+ Name…]    │   ← free-text name picker
│                              │
│ ⏱ 1:43   (party mode only)   │
│                              │
│       [ ✓ Answered  ]        │   ← next puller, new deal
└──────────────────────────────┘
```
Action cards are never dealt — they surface as a **twist** on the picked question (25% of rounds when toggled on; the question card gets the accent tint):
- *Ask someone else*: puller assigns this question to a person.
- *Everyone answers*: everyone answers in turn.
- *Bullshit*: made-up ludicrous story, straight face.
- *Guess someone's story*: puller guesses a person's answer.

## 4 — Add question
```
┌──────────────────────────────┐
│ NEW QUESTION                 │
│ [ text                   ]   │
│ Topics: ☐ ☐ ☐ …              │
│ Assignment: [Tell us ▾]      │
│ [ Save ]     plays instantly │
└──────────────────────────────┘
```

## 5 — What is this? (info overlay)
Short translated rules: honesty first, no right/wrong, nobody wins, goal = not feeling alone. Group-size guidance text.
