# Misconception Map

A short diagnostic that finds the prerequisite concept underneath a wrong
answer, names the misconception, teaches the root cause first, and rechecks.

Live site: https://gentle-comet-60.github.io/misconception-map/

## The problem

Scores hide causes. A learner who writes 1/3 + 1/4 = 2/7 does not need more
adding practice; they believe denominators add like numerators. Marking the
answer wrong and moving on leaves that belief intact, and every later topic
built on it wobbles. Grades can stay level while understanding quietly thins.

## How it works

Each topic (fractions, percentages, intro algebra) is a small concept graph:
every concept lists the concepts it builds on. Diagnostic questions are tagged
to one concept and written so each wrong option corresponds to a known
misconception. After answering, the learner sees:

- a map of concepts marked secure, shaky or gap, with prerequisites shown;
- the misconception each wrong answer suggests, in plain language;
- the single earliest concept to reteach — root cause before symptom — with a
  short explanation and an immediate recheck question.

The scoring, root-cause selection and recheck logic are pure functions in
`logic.js`, covered by `tests/run-tests.mjs`. The site is static: no
accounts, no tracking, nothing leaves the browser.

## Run locally

```sh
python3 -m http.server 8080
node tests/run-tests.mjs
```

## Evaluation plan

- Pilot with one class or tutoring group: diagnostic before and two weeks
  after teaching, measuring concept-level movement (gap → shaky → secure),
  not just total score.
- Track which misconceptions fire most often; rewrite questions whose wrong
  options nobody picks, and add distractors for errors teachers actually see.
- Compare reteach order: root-cause-first versus score-order, measuring
  recheck pass rate and delayed retention.

## Limitations and next steps

Three topics and hand-written questions are a proof of concept. Next: more
topics, teacher view of class-wide misconception frequency, spaced rechecks,
and questions generated from a misconception library rather than fixed sets.

## License

MIT.
