# Misconception Map

A short diagnostic that finds the prerequisite concept underneath a wrong
answer, names the misconception, teaches the root cause first, and rechecks.

Live site: https://gentle-comet-60.github.io/misconception-map/

## Measured so far

There is no classroom pilot yet, so there is no learning gain to claim. What
has been measured is whether the diagnostic finds a misconception when one is
known to be there. `evaluation/simulate-learners.mjs` creates 6,000 scripted
learners with known gaps, lets them slip and guess, then scores the real
diagnostic logic against that ground truth. Anyone can rerun it and get the
same numbers.

| Measure | Result |
| --- | --- |
| Misconceived concepts detected | 88.8% (4,763 of 5,364) |
| Secure concepts wrongly flagged | 9.4% (1,945 of 20,636) |
| Flagged concepts that were truly misconceived | 71.0% |
| Misconception notes matching the option picked | 73.3% (5,627 of 7,673) |
| Reteach pick was the earliest true gap | 77.1% (2,313 of 3,001 learners with a gap) |
| Reteach pick was a true gap of some kind | 82.7% |

The assumptions are written at the top of the script. In the central run a
secure concept is answered correctly 92% of the time, and a misconceived
concept leads to the matching wrong option 70% of the time, the other wrong
option 15% of the time, and a correct answer 15% of the time. Detection was
92.1% under cleaner behaviour and 84.5% under noisier behaviour, so the
headline does not depend on one favourable setting. By topic, detection was
88.1% for fractions, 88.7% for percentages and 89.7% for intro algebra.

Three findings are less comfortable, and they point at the next fixes.
Learners with no gap at all were still told to reteach something 34.0% of the
time, because one careless slip on a concept with a single question reads as
a gap. Concepts with two questions were detected 98.0% of the time against
85.8% for concepts with one question, so adding a second question per concept
is the clearest improvement available. Each question also carries one
misconception note shown for either wrong option, which is why only 73.3% of
notes matched the option actually picked. Writing a note for each wrong
option would fix that. Finally, picking the concept behind the first wrong
answer found the earliest gap 77.2% of the time, level with the graph based
pick, because the questions already run roughly from foundation to advanced.
The graph earns its keep when question order and concept order part ways,
which this question set does not yet test.

This simulation tests the detector, not the teaching. Whether reteaching the
earliest gap first helps a real learner is still an open question, and the
pilot below is how it gets answered.

## The problem

Scores hide causes. A learner who writes 1/3 + 1/4 = 2/7 does not need more
adding practice; they believe denominators add like numerators. Marking the
answer wrong and moving on leaves that belief intact, and every later topic
built on it wobbles. Grades can stay level while understanding quietly thins.

## How it works

Each topic (fractions, percentages, intro algebra) is a small concept graph:
every concept lists the concepts it builds on. Diagnostic questions are tagged
to one concept and written around a known misconception, with one wrong
option that a learner holding it would pick. After answering, the learner
sees:

- a map of concepts marked secure, shaky or gap, with prerequisites shown;
- the misconception each wrong answer suggests, in plain language;
- the single earliest concept to reteach — root cause before symptom — with a
  short explanation and an immediate recheck question.

The scoring, root-cause selection and recheck logic are pure functions in
`logic.js`, covered by `tests/run-tests.mjs`: 100 tests, all passing. They
check the concept graph itself (prerequisites ordered, every concept
probed, distinct choices and misconception notes), every question answered
wrong on its own flagging its own concept, every concept failed in full
becoming the reteach pick, secure/shaky/gap/untested scoring, reteach
ordering when gaps tie or a foundation is only shaky, and recheck
selection. The site is static: no accounts, no tracking, nothing leaves
the browser.

## Run locally

```sh
python3 -m http.server 8080
node tests/run-tests.mjs   # 100 tests
node evaluation/simulate-learners.mjs
```

## Evaluation plan

The simulation above covers detection. The pilot below covers learning, which
only real learners can settle.

- Pilot with one class or tutoring group: diagnostic before and two weeks
  after teaching, measuring concept-level movement (gap → shaky → secure),
  not just total score.
- Track which misconceptions fire most often; rewrite questions whose wrong
  options nobody picks, and add distractors for errors teachers actually see.
- Compare reteach order: root-cause-first versus score-order, measuring
  recheck pass rate and delayed retention.

## Limitations and next steps

Three topics and hand written questions are a proof of concept, and most
concepts have only one question, which the simulation shows is the main
source of missed and false flags. Next: a second question for every concept,
a misconception note for each wrong option, more topics, a teacher view of
class wide misconception frequency, spaced rechecks, and questions generated
from a misconception library rather than fixed sets.

## License

MIT.
