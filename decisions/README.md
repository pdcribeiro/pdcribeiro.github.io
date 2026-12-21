# Decision layer ("jev") — typed decisions via SystemOne

`decide` (on the Pi at `~/.local/bin/decide`) calls Ollama SystemOne with the
**clef** decision model: choice / yes-no (noul) / score questions answered with
calibrated probabilities and a confidence value. One call answers up to 64
questions over one shared `state` — use one call per decision event, not one
call per question.

Clef is input-only ($0.24/use, no chat): cheap, deterministic-shaped, no
autoregressive drift. Fail closed: a down API must default to "don't act".

## Canonical patterns used by the pipeline

| Decision | Type | Question sketch |
|---|---|---|
| Comment gate (`pi-driver.yml` guard) | noul `act` | true = text tasks the agent (build/fix/answer/continue); false = pure chat |
| Issue triage | choice `label` | bug / feature / question / docs / ops |
| Review escalation | noul `risky` | true = a human must review before merge (auth, money, data, prod) |
| QA verdict | choice `verdict` | pass / fail / flaky — from headless browser evidence |
| Release readiness | score `ready` | 0..4 from smoke-QA evidence notes |
| Spec risk | score `risk` | drives how much review a change needs |

Rules of thumb:
- Prefer **score** when the answer should feed a threshold or ranking.
- Prefer **choice** for mutually exclusive routing into named boxes.
- Prefer **noul** for hard gates; act on `noul >= 0.5` and record the raw
  probability (in CI, echo it into the job log) for postmortems.
- Keep `instructions` about the *question*, put the *evidence* into `state`.
- Confidence is a distribution measure, not correctness: use ties/low
  confidence to trigger escalation, never as "proof of right".
