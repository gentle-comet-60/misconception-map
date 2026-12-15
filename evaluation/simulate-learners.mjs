// Scripted learner simulation. Run: node evaluation/simulate-learners.mjs
// Add --json for machine readable output.
//
// Why this exists: there is no classroom pilot yet, so there is no measured
// learning gain to report. What can be measured now is whether the diagnostic
// logic recovers a known ground truth. Each simulated learner has a set of
// truly misconceived concepts, answers with slips and guessing, and the real
// scoreDiagnostic and nextConceptToTeach functions from logic.js are scored
// against that ground truth. This tests the detector. It does not test
// whether reteaching works, and the numbers must not be read that way.
//
// Assumptions, fixed before running and stated so they can be challenged:
//   Ground truth: a concept is misconceived with probability 0.15 when its
//     prerequisites are secure, and 0.55 when a prerequisite is misconceived.
//     Gaps therefore cluster downstream of earlier gaps, as they do in class.
//   Secure concept: 92% correct, 8% careless slip to a random wrong option.
//   Misconceived concept: 70% pick the distractor written for that
//     misconception, 15% pick the other wrong option, 15% still get it right
//     by guessing or rote procedure.
// Two noisier and cleaner variants run alongside, so the headline does not
// rest on one set of guesses about behaviour.
//
// One weakness this exposes on purpose: each question carries a single
// misconception note, shown for either wrong option. When a learner picks
// the other wrong option, the note shown does not match their reasoning.
// Those cases count against naming precision below.

import { TOPICS, scoreDiagnostic, nextConceptToTeach } from "../logic.js";

// Which wrong option each question's misconception note actually describes,
// by question index within the topic. Read off the note text in logic.js.
const MISCONCEPTION_OPTION = {
  fractions:   [1, 1, 0, 0, 1, 0],
  percentages: [0, 1, 0, 0, 0],
  algebra:     [0, 0, 0, 1, 0],
};

const SCENARIOS = {
  clean:   { gapBase: 0.15, gapAfterPrereqGap: 0.55, secureCorrect: 0.97,
             gapMisconception: 0.85, gapOtherWrong: 0.05 },
  central: { gapBase: 0.15, gapAfterPrereqGap: 0.55, secureCorrect: 0.92,
             gapMisconception: 0.70, gapOtherWrong: 0.15 },
  noisy:   { gapBase: 0.20, gapAfterPrereqGap: 0.60, secureCorrect: 0.85,
             gapMisconception: 0.55, gapOtherWrong: 0.25 },
};

const LEARNERS_PER_TOPIC = 2000;
const SEED = 20261215;

// Small deterministic RNG so anyone rerunning this gets the same numbers.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function depthOf(topic, id) {
  const c = topic.concepts.find(x => x.id === id);
  return c.needs.length ? 1 + Math.max(...c.needs.map(n => depthOf(topic, n))) : 0;
}

// Earliest true gap, using the same depth then list order rule the app uses.
function earliestGap(topic, trueGaps) {
  const ordered = topic.concepts
    .filter(c => trueGaps.has(c.id))
    .sort((a, b) => depthOf(topic, a.id) - depthOf(topic, b.id));
  return ordered[0] ? ordered[0].id : null;
}

function simulate(topicKey, params, rand) {
  const topic = TOPICS[topicKey];
  const m = {
    learners: 0, learnersWithGap: 0, learnersNoGap: 0, falseReteach: 0,
    trueGapConcepts: 0, detectedGapConcepts: 0,
    secureConcepts: 0, falseFlaggedConcepts: 0,
    notesShown: 0, notesMatchingPick: 0,
    rootExact: 0, rootIsTrueGap: 0, rootMissed: 0, naiveRootExact: 0,
    singleQ: { gaps: 0, detected: 0, secure: 0, falseFlagged: 0 },
    doubleQ: { gaps: 0, detected: 0, secure: 0, falseFlagged: 0 },
  };
  const questionsPerConcept = {};
  for (const q of topic.questions)
    questionsPerConcept[q.concept] = (questionsPerConcept[q.concept] || 0) + 1;

  for (let n = 0; n < LEARNERS_PER_TOPIC; n++) {
    // Ground truth, in concept list order so prerequisites are decided first.
    const trueGaps = new Set();
    for (const c of topic.concepts) {
      const prereqGap = c.needs.some(need => trueGaps.has(need));
      const p = prereqGap ? params.gapAfterPrereqGap : params.gapBase;
      if (rand() < p) trueGaps.add(c.id);
    }

    // Answers. Track whether each wrong pick was the misconception option.
    const answers = {};
    const pickedMisconceptionOption = {};
    topic.questions.forEach((q, i) => {
      const wrongOptions = q.choices.map((_, j) => j).filter(j => j !== q.answer);
      const otherWrong = wrongOptions.find(j => j !== MISCONCEPTION_OPTION[topicKey][i]);
      const roll = rand();
      if (trueGaps.has(q.concept)) {
        if (roll < params.gapMisconception) {
          answers[i] = MISCONCEPTION_OPTION[topicKey][i];
          pickedMisconceptionOption[i] = true;
        } else if (roll < params.gapMisconception + params.gapOtherWrong) {
          answers[i] = otherWrong;
        } else {
          answers[i] = q.answer;
        }
      } else if (roll < params.secureCorrect) {
        answers[i] = q.answer;
      } else {
        answers[i] = wrongOptions[Math.floor(rand() * wrongOptions.length)];
        pickedMisconceptionOption[i] =
          answers[i] === MISCONCEPTION_OPTION[topicKey][i];
      }
    });

    const { status, misconceptions } = scoreDiagnostic(topicKey, answers);
    const flagged = id => status[id] === "gap" || status[id] === "shaky";

    m.learners++;
    for (const c of topic.concepts) {
      const bucket = questionsPerConcept[c.id] >= 2 ? m.doubleQ : m.singleQ;
      if (trueGaps.has(c.id)) {
        m.trueGapConcepts++; bucket.gaps++;
        if (flagged(c.id)) { m.detectedGapConcepts++; bucket.detected++; }
      } else {
        m.secureConcepts++; bucket.secure++;
        if (flagged(c.id)) { m.falseFlaggedConcepts++; bucket.falseFlagged++; }
      }
    }

    // A note is shown for every wrong answer. It matches the learner's
    // reasoning only when they picked the option the note describes.
    topic.questions.forEach((q, i) => {
      if (answers[i] !== q.answer) {
        m.notesShown++;
        if (pickedMisconceptionOption[i]) m.notesMatchingPick++;
      }
    });
    if (misconceptions.length !==
        topic.questions.filter((q, i) => answers[i] !== q.answer).length)
      throw new Error("note count does not match wrong answers");

    const next = nextConceptToTeach(topicKey, status);
    if (trueGaps.size === 0) {
      m.learnersNoGap++;
      if (next) m.falseReteach++;
    } else {
      m.learnersWithGap++;
      const truth = earliestGap(topic, trueGaps);
      if (!next) m.rootMissed++;
      else if (next.id === truth) { m.rootExact++; m.rootIsTrueGap++; }
      else if (trueGaps.has(next.id)) m.rootIsTrueGap++;
      // Baseline a score sheet gives you: reteach the concept behind the
      // first wrong answer in question order.
      const firstWrong = topic.questions.findIndex((q, i) => answers[i] !== q.answer);
      if (firstWrong >= 0 && topic.questions[firstWrong].concept === truth)
        m.naiveRootExact++;
    }
  }
  return m;
}

function merge(a, b) {
  const out = { ...a, singleQ: { ...a.singleQ }, doubleQ: { ...a.doubleQ } };
  for (const k of Object.keys(b)) {
    if (k === "singleQ" || k === "doubleQ")
      for (const j of Object.keys(b[k])) out[k][j] += b[k][j];
    else out[k] += b[k];
  }
  return out;
}

const pct = (num, den) => den ? (100 * num / den) : 0;
const fmt = (num, den) => `${pct(num, den).toFixed(1)}% (${num.toLocaleString("en-US")}/${den.toLocaleString("en-US")})`;

function summarise(m) {
  return {
    learners: m.learners,
    detectionRate: pct(m.detectedGapConcepts, m.trueGapConcepts),
    detection: fmt(m.detectedGapConcepts, m.trueGapConcepts),
    falseFlagRate: pct(m.falseFlaggedConcepts, m.secureConcepts),
    falseFlag: fmt(m.falseFlaggedConcepts, m.secureConcepts),
    flagPrecision: pct(m.detectedGapConcepts,
      m.detectedGapConcepts + m.falseFlaggedConcepts),
    namingPrecision: pct(m.notesMatchingPick, m.notesShown),
    naming: fmt(m.notesMatchingPick, m.notesShown),
    rootExact: pct(m.rootExact, m.learnersWithGap),
    rootExactFmt: fmt(m.rootExact, m.learnersWithGap),
    rootIsTrueGap: pct(m.rootIsTrueGap, m.learnersWithGap),
    rootMissed: pct(m.rootMissed, m.learnersWithGap),
    naiveRootExact: pct(m.naiveRootExact, m.learnersWithGap),
    naiveRootExactFmt: fmt(m.naiveRootExact, m.learnersWithGap),
    falseReteach: pct(m.falseReteach, m.learnersNoGap),
    falseReteachFmt: fmt(m.falseReteach, m.learnersNoGap),
    singleQDetection: pct(m.singleQ.detected, m.singleQ.gaps),
    singleQFalseFlag: pct(m.singleQ.falseFlagged, m.singleQ.secure),
    doubleQDetection: pct(m.doubleQ.detected, m.doubleQ.gaps),
    doubleQFalseFlag: pct(m.doubleQ.falseFlagged, m.doubleQ.secure),
    raw: m,
  };
}

// Guard the option map before trusting any number it produces.
for (const [key, topic] of Object.entries(TOPICS)) {
  if (MISCONCEPTION_OPTION[key].length !== topic.questions.length)
    throw new Error(`${key}: option map length mismatch`);
  topic.questions.forEach((q, i) => {
    const opt = MISCONCEPTION_OPTION[key][i];
    if (opt === q.answer || opt < 0 || opt >= q.choices.length)
      throw new Error(`${key} question ${i}: bad misconception option`);
  });
}

const results = {};
for (const [name, params] of Object.entries(SCENARIOS)) {
  const rand = mulberry32(SEED);
  const perTopic = {};
  let total = null;
  for (const key of Object.keys(TOPICS)) {
    const m = simulate(key, params, rand);
    perTopic[key] = summarise(m);
    total = total ? merge(total, m) : m;
  }
  results[name] = { perTopic, total: summarise(total) };
}

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(results, null, 2));
} else {
  const c = results.central;
  console.log(`Simulated learners: ${c.total.learners.toLocaleString("en-US")} ` +
    `(${LEARNERS_PER_TOPIC.toLocaleString("en-US")} per topic, seed ${SEED})`);
  console.log("");
  console.log("Central scenario");
  console.log(`  Misconceived concepts detected:  ${c.total.detection}`);
  console.log(`  Secure concepts wrongly flagged: ${c.total.falseFlag}`);
  console.log(`  Flagged concepts truly misconceived: ${c.total.flagPrecision.toFixed(1)}%`);
  console.log(`  Misconception notes matching the option picked: ${c.total.naming}`);
  console.log(`  Reteach pick is the earliest true gap: ${c.total.rootExactFmt}`);
  console.log(`  Reteach pick is a true gap at all: ${c.total.rootIsTrueGap.toFixed(1)}%`);
  console.log(`  No reteach suggested despite a true gap: ${c.total.rootMissed.toFixed(1)}%`);
  console.log(`  Baseline, first wrong answer concept is earliest gap: ${c.total.naiveRootExactFmt}`);
  console.log(`  Learners with no gap told to reteach something: ${c.total.falseReteachFmt}`);
  console.log(`  One question concepts: detection ${c.total.singleQDetection.toFixed(1)}%, ` +
    `false flag ${c.total.singleQFalseFlag.toFixed(1)}%`);
  console.log(`  Two question concepts: detection ${c.total.doubleQDetection.toFixed(1)}%, ` +
    `false flag ${c.total.doubleQFalseFlag.toFixed(1)}%`);
  console.log("");
  console.log("By topic, central scenario (detection / false flag / earliest gap)");
  for (const [key, s] of Object.entries(c.perTopic))
    console.log(`  ${TOPICS[key].title}: ${s.detectionRate.toFixed(1)}% / ` +
      `${s.falseFlagRate.toFixed(1)}% / ${s.rootExact.toFixed(1)}%`);
  console.log("");
  console.log("Sensitivity (detection / false flag / earliest gap)");
  for (const [name, r] of Object.entries(results))
    console.log(`  ${name}: ${r.total.detectionRate.toFixed(1)}% / ` +
      `${r.total.falseFlagRate.toFixed(1)}% / ${r.total.rootExact.toFixed(1)}%`);
}
