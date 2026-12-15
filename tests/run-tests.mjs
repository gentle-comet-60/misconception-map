// Run: node tests/run-tests.mjs
import assert from "node:assert";
import { TOPICS, scoreDiagnostic, nextConceptToTeach, recheckQuestion } from "../logic.js";

let passed = 0, failed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log(`ok - ${name}`); }
  catch (err) { failed++; console.log(`FAIL - ${name}: ${err.message}`); }
};

test("every question references a real concept and valid answer", () => {
  for (const topic of Object.values(TOPICS)) {
    const ids = new Set(topic.concepts.map(c => c.id));
    for (const c of topic.concepts)
      for (const need of c.needs) assert.ok(ids.has(need), `${c.id} needs ${need}`);
    for (const q of topic.questions) {
      assert.ok(ids.has(q.concept));
      assert.ok(q.answer >= 0 && q.answer < q.choices.length);
      assert.ok(q.misconception.length > 20);
    }
  }
});
test("all correct scores secure everywhere", () => {
  const answers = Object.fromEntries(TOPICS.fractions.questions.map((q, i) => [i, q.answer]));
  const { status, correct, total } = scoreDiagnostic("fractions", answers);
  assert.equal(correct, total);
  assert.ok(Object.values(status).every(s => s === "secure"));
  assert.equal(nextConceptToTeach("fractions", status), null);
});
test("classic 1/3+1/4=2/7 error maps to add-fractions gap", () => {
  const answers = Object.fromEntries(TOPICS.fractions.questions.map((q, i) => [i, q.answer]));
  answers[3] = 0; // 2/7
  const { status, misconceptions } = scoreDiagnostic("fractions", answers);
  assert.equal(status["add-fractions"], "shaky"); // one right, one wrong
  assert.match(misconceptions[0].note, /denominators/);
});
test("root cause taught before symptom", () => {
  // Fail equivalent fractions AND adding: teach equivalent first.
  const answers = Object.fromEntries(TOPICS.fractions.questions.map((q, i) => [i, q.answer]));
  answers[1] = 1; answers[3] = 0; answers[5] = 0;
  const { status } = scoreDiagnostic("fractions", answers);
  assert.equal(nextConceptToTeach("fractions", status).id, "equivalent");
});
test("reverse percent misconception identified", () => {
  const answers = Object.fromEntries(TOPICS.percentages.questions.map((q, i) => [i, q.answer]));
  answers[4] = 0; // add 20% back
  const { status, misconceptions } = scoreDiagnostic("percentages", answers);
  assert.equal(status["reverse-percent"], "gap");
  assert.match(misconceptions[0].note, /divide by 0.80/);
});
test("recheck picks a missed question on the concept", () => {
  const answers = Object.fromEntries(TOPICS.algebra.questions.map((q, i) => [i, q.answer]));
  answers[3] = 1;
  assert.equal(recheckQuestion("algebra", "two-step-equations", answers), 3);
});
// --- Expanded coverage: content graph, per-question and per-concept
// diagnosis, reteach ordering and recheck selection. ---

const allCorrect = key =>
  Object.fromEntries(TOPICS[key].questions.map((q, i) => [i, q.answer]));
const wrongChoice = q => (q.answer + 1) % q.choices.length;
const questionsFor = (key, conceptId) =>
  TOPICS[key].questions.map((q, i) => [q, i]).filter(([q]) => q.concept === conceptId);
const statusMap = (key, overrides, base = "secure") => ({
  ...Object.fromEntries(TOPICS[key].concepts.map(c => [c.id, base])),
  ...overrides,
});

// Content graph integrity.
test("the topic set is exactly fractions, percentages and algebra", () => {
  assert.deepEqual(Object.keys(TOPICS).sort(), ["algebra", "fractions", "percentages"]);
});
test("topic titles name the three school topics", () => {
  assert.equal(TOPICS.fractions.title, "Fractions");
  assert.equal(TOPICS.percentages.title, "Percentages");
  assert.equal(TOPICS.algebra.title, "Intro algebra");
});
for (const [key, concepts, questions] of [["fractions", 5, 6], ["percentages", 4, 5], ["algebra", 4, 5]]) {
  test(`${key} has ${concepts} concepts in its graph`, () => {
    assert.equal(TOPICS[key].concepts.length, concepts);
  });
  test(`${key} has ${questions} diagnostic questions`, () => {
    assert.equal(TOPICS[key].questions.length, questions);
  });
}
test("concept ids are unique across every topic", () => {
  const ids = Object.values(TOPICS).flatMap(t => t.concepts.map(c => c.id));
  assert.equal(ids.length, 13);
  assert.equal(new Set(ids).size, ids.length);
});
test("prerequisites always appear earlier than the concept that needs them", () => {
  for (const topic of Object.values(TOPICS)) {
    const position = new Map(topic.concepts.map((c, i) => [c.id, i]));
    for (const c of topic.concepts)
      for (const need of c.needs)
        assert.ok(position.get(need) < position.get(c.id), `${need} should precede ${c.id}`);
  }
});
test("every concept is probed by at least one question", () => {
  for (const [key, topic] of Object.entries(TOPICS))
    for (const c of topic.concepts)
      assert.ok(questionsFor(key, c.id).length >= 1, `${key}/${c.id} has no question`);
});
test("every question offers three distinct non-empty choices", () => {
  for (const topic of Object.values(TOPICS))
    for (const q of topic.questions) {
      assert.equal(q.choices.length, 3);
      assert.equal(new Set(q.choices).size, 3);
      assert.ok(q.choices.every(choice => typeof choice === "string" && choice.length > 0));
    }
});
test("question prompts are unique and substantive", () => {
  const prompts = Object.values(TOPICS).flatMap(t => t.questions.map(q => q.prompt));
  assert.equal(new Set(prompts).size, prompts.length);
  assert.ok(prompts.every(prompt => prompt.length > 10));
});
test("every concept carries a name and a real explanation for reteaching", () => {
  for (const topic of Object.values(TOPICS))
    for (const c of topic.concepts) {
      assert.ok(c.name.length > 3, c.id);
      assert.ok(c.explain.length > 60, `${c.id} explanation is too thin to teach from`);
    }
});
test("misconception notes are distinct for every question", () => {
  const notes = Object.values(TOPICS).flatMap(t => t.questions.map(q => q.misconception));
  assert.equal(new Set(notes).size, notes.length);
});
test("each topic has exactly one foundation concept and it comes first", () => {
  for (const topic of Object.values(TOPICS)) {
    const roots = topic.concepts.filter(c => c.needs.length === 0);
    assert.equal(roots.length, 1);
    assert.equal(topic.concepts[0], roots[0]);
  }
});
test("two-step equations is the only concept with two prerequisites", () => {
  const multi = Object.values(TOPICS).flatMap(t => t.concepts).filter(c => c.needs.length > 1);
  assert.deepEqual(multi.map(c => c.id), ["two-step-equations"]);
  assert.deepEqual(multi[0].needs, ["inverse-operations", "like-terms"]);
});
test("the fractions chain runs part-whole to adding through renaming", () => {
  const needsOf = id => TOPICS.fractions.concepts.find(c => c.id === id).needs;
  assert.deepEqual(needsOf("equivalent"), ["part-whole"]);
  assert.deepEqual(needsOf("common-denominator"), ["equivalent"]);
  assert.deepEqual(needsOf("add-fractions"), ["common-denominator"]);
  assert.deepEqual(needsOf("fraction-of-quantity"), ["part-whole"]);
});

// One wrong answer at a time: each question must flag its own concept and
// surface its own misconception note, with everything else secure.
for (const [key, topic] of Object.entries(TOPICS)) {
  topic.questions.forEach((q, i) => {
    test(`${key} question ${i + 1} answered wrong flags ${q.concept}`, () => {
      const answers = allCorrect(key);
      answers[i] = wrongChoice(q);
      const { status, misconceptions, correct, total } = scoreDiagnostic(key, answers);
      assert.equal(correct, total - 1);
      assert.equal(misconceptions.length, 1);
      assert.equal(misconceptions[0].concept, q.concept);
      assert.equal(misconceptions[0].note, q.misconception);
      const probedTwice = questionsFor(key, q.concept).length > 1;
      assert.equal(status[q.concept], probedTwice ? "shaky" : "gap");
      for (const c of topic.concepts)
        if (c.id !== q.concept) assert.equal(status[c.id], "secure", c.id);
    });
  });
}

// A concept failed on every one of its questions is a gap and the reteach
// pick, even when the rest of the topic is secure.
for (const [key, topic] of Object.entries(TOPICS)) {
  for (const c of topic.concepts) {
    test(`${key}: failing every ${c.id} question makes it the reteach pick`, () => {
      const answers = allCorrect(key);
      for (const [q, i] of questionsFor(key, c.id)) answers[i] = wrongChoice(q);
      const { status, misconceptions, correct, total } = scoreDiagnostic(key, answers);
      assert.equal(status[c.id], "gap");
      assert.equal(correct, total - questionsFor(key, c.id).length);
      assert.equal(misconceptions.length, questionsFor(key, c.id).length);
      assert.ok(misconceptions.every(m => m.concept === c.id));
      assert.equal(nextConceptToTeach(key, status).id, c.id);
    });
  }
}

// Answering only one concept, correctly, secures that concept, leaves the
// rest untested and triggers no reteach.
for (const [key, topic] of Object.entries(TOPICS)) {
  for (const c of topic.concepts) {
    test(`${key}: only ${c.id} answered, correctly, is secure with the rest untested`, () => {
      const answers = {};
      for (const [q, i] of questionsFor(key, c.id)) answers[i] = q.answer;
      const { status, misconceptions, correct } = scoreDiagnostic(key, answers);
      assert.equal(status[c.id], "secure");
      assert.equal(correct, questionsFor(key, c.id).length);
      assert.equal(misconceptions.length, 0);
      for (const other of topic.concepts)
        if (other.id !== c.id) assert.equal(status[other.id], "untested", other.id);
      assert.equal(nextConceptToTeach(key, status), null);
    });
  }
}

// Whole-topic scoring patterns.
test("all correct in percentages scores secure everywhere", () => {
  const { status, correct, total, misconceptions } =
    scoreDiagnostic("percentages", allCorrect("percentages"));
  assert.equal(correct, total);
  assert.equal(misconceptions.length, 0);
  assert.ok(Object.values(status).every(s => s === "secure"));
  assert.equal(nextConceptToTeach("percentages", status), null);
});
test("all correct in algebra scores secure everywhere", () => {
  const { status, correct, total, misconceptions } =
    scoreDiagnostic("algebra", allCorrect("algebra"));
  assert.equal(correct, total);
  assert.equal(misconceptions.length, 0);
  assert.ok(Object.values(status).every(s => s === "secure"));
  assert.equal(nextConceptToTeach("algebra", status), null);
});
for (const [key, root] of [["fractions", "part-whole"], ["percentages", "percent-meaning"], ["algebra", "variable-meaning"]]) {
  test(`all wrong in ${key} gaps every concept and reteaches the foundation`, () => {
    const answers = Object.fromEntries(
      TOPICS[key].questions.map((q, i) => [i, wrongChoice(q)]));
    const { status, misconceptions, correct, total } = scoreDiagnostic(key, answers);
    assert.equal(correct, 0);
    assert.equal(misconceptions.length, total);
    assert.ok(Object.values(status).every(s => s === "gap"));
    assert.equal(nextConceptToTeach(key, status).id, root);
  });
  test(`no answers in ${key} leaves every concept untested with no reteach`, () => {
    const { status, misconceptions, correct, total } = scoreDiagnostic(key, {});
    assert.equal(correct, 0);
    assert.equal(total, TOPICS[key].questions.length);
    assert.equal(misconceptions.length, 0);
    assert.ok(Object.values(status).every(s => s === "untested"));
    assert.equal(nextConceptToTeach(key, status), null);
  });
}
test("answers for question indexes that do not exist are ignored", () => {
  const answers = { ...allCorrect("fractions"), 99: 0, "-1": 1 };
  const { status, correct, total, misconceptions } = scoreDiagnostic("fractions", answers);
  assert.equal(correct, total);
  assert.equal(misconceptions.length, 0);
  assert.ok(Object.values(status).every(s => s === "secure"));
});
test("an out-of-range choice counts as a wrong answer", () => {
  const answers = allCorrect("percentages");
  answers[0] = 99;
  const { status, correct, total, misconceptions } = scoreDiagnostic("percentages", answers);
  assert.equal(correct, total - 1);
  assert.equal(status["percent-meaning"], "gap");
  assert.equal(misconceptions.length, 1);
});
test("misconceptions are reported in question order, not answer order", () => {
  const answers = allCorrect("fractions");
  answers[5] = wrongChoice(TOPICS.fractions.questions[5]);
  answers[3] = wrongChoice(TOPICS.fractions.questions[3]);
  answers[1] = wrongChoice(TOPICS.fractions.questions[1]);
  const { misconceptions } = scoreDiagnostic("fractions", answers);
  assert.deepEqual(misconceptions.map(m => m.concept),
    ["equivalent", "add-fractions", "add-fractions"]);
});
test("foundations right and applications wrong reteaches the shallower gap", () => {
  const answers = allCorrect("fractions");
  for (const i of [3, 4, 5]) answers[i] = wrongChoice(TOPICS.fractions.questions[i]);
  const { status, correct } = scoreDiagnostic("fractions", answers);
  assert.equal(correct, 3);
  assert.equal(status["part-whole"], "secure");
  assert.equal(status["add-fractions"], "gap");
  assert.equal(status["fraction-of-quantity"], "gap");
  // fraction-of-quantity builds straight on part-whole, so it is shallower
  // than add-fractions at the end of the renaming chain.
  assert.equal(nextConceptToTeach("fractions", status).id, "fraction-of-quantity");
});

// Two-question concepts with one right and one wrong are shaky, whichever
// of the pair was missed.
test("add-fractions is shaky when the same-denominator question is missed", () => {
  const answers = allCorrect("fractions");
  answers[5] = 0; // 3/10: adding denominators that already match
  const { status, misconceptions } = scoreDiagnostic("fractions", answers);
  assert.equal(status["add-fractions"], "shaky");
  assert.equal(misconceptions.length, 1);
  assert.equal(nextConceptToTeach("fractions", status).id, "add-fractions");
});
test("percentage-change is shaky when the increase question is missed", () => {
  const answers = allCorrect("percentages");
  answers[2] = 0; // $70: adding 20 dollars instead of 20 percent
  const { status, misconceptions } = scoreDiagnostic("percentages", answers);
  assert.equal(status["percentage-change"], "shaky");
  assert.match(misconceptions[0].note, /20% of \$50/);
  assert.equal(nextConceptToTeach("percentages", status).id, "percentage-change");
});
test("like-terms is shaky when the collecting question is missed", () => {
  const answers = allCorrect("algebra");
  answers[1] = 0; // 7x: merging the plain 2 into the x terms
  const { status, misconceptions } = scoreDiagnostic("algebra", answers);
  assert.equal(status["like-terms"], "shaky");
  assert.match(misconceptions[0].note, /unlike terms/);
  assert.equal(nextConceptToTeach("algebra", status).id, "like-terms");
});

// Reteach ordering from a status map alone.
test("a fully secure status map needs no reteach", () => {
  assert.equal(nextConceptToTeach("percentages", statusMap("percentages", {})), null);
});
test("a fully untested status map needs no reteach", () => {
  assert.equal(nextConceptToTeach("algebra", statusMap("algebra", {}, "untested")), null);
});
test("a shaky foundation is retaught before a deeper gap", () => {
  const status = statusMap("fractions", { "part-whole": "shaky", "add-fractions": "gap" });
  assert.equal(nextConceptToTeach("fractions", status).id, "part-whole");
});
test("a lone deep gap is the reteach pick", () => {
  const status = statusMap("percentages", { "reverse-percent": "gap" });
  assert.equal(nextConceptToTeach("percentages", status).id, "reverse-percent");
});
test("equal-depth algebra gaps resolve in concept order", () => {
  // like-terms and inverse-operations both sit one step from the root;
  // like-terms is listed first, so it wins the tie.
  const status = statusMap("algebra", { "like-terms": "gap", "inverse-operations": "shaky" });
  assert.equal(nextConceptToTeach("algebra", status).id, "like-terms");
});
test("equal-depth fractions gaps resolve in concept order", () => {
  const status = statusMap("fractions", { equivalent: "gap", "fraction-of-quantity": "shaky" });
  assert.equal(nextConceptToTeach("fractions", status).id, "equivalent");
});
test("missing status entries are treated as nothing to reteach", () => {
  assert.equal(nextConceptToTeach("fractions", {}), null);
});
test("unrecognised status values do not trigger a reteach", () => {
  const status = statusMap("algebra", { "two-step-equations": "weak" });
  assert.equal(nextConceptToTeach("algebra", status), null);
});
test("a secure foundation with a gapped child reteaches the child", () => {
  const status = statusMap("fractions", { "common-denominator": "gap" });
  assert.equal(nextConceptToTeach("fractions", status).id, "common-denominator");
});
test("a shaky final concept is retaught when everything before it is secure", () => {
  const status = statusMap("algebra", { "two-step-equations": "shaky" });
  const next = nextConceptToTeach("algebra", status);
  assert.equal(next.id, "two-step-equations");
  assert.ok(next.explain.length > 60);
});

// Recheck question selection.
test("recheck with no answers returns the first question on the concept", () => {
  assert.equal(recheckQuestion("fractions", "add-fractions", {}), 3);
});
test("recheck prefers the missed second add-fractions question", () => {
  const answers = allCorrect("fractions");
  answers[5] = 0;
  assert.equal(recheckQuestion("fractions", "add-fractions", answers), 5);
});
test("recheck prefers the missed first percentage-change question", () => {
  const answers = allCorrect("percentages");
  answers[2] = 0;
  assert.equal(recheckQuestion("percentages", "percentage-change", answers), 2);
});
test("recheck prefers the missed second like-terms question", () => {
  const answers = allCorrect("algebra");
  answers[4] = 0; // 6ab: combining different letters
  assert.equal(recheckQuestion("algebra", "like-terms", answers), 4);
});
test("recheck falls back to the concept question when it was answered correctly", () => {
  assert.equal(recheckQuestion("percentages", "reverse-percent", allCorrect("percentages")), 4);
});
test("recheck for an unknown concept returns -1", () => {
  assert.equal(recheckQuestion("fractions", "long-division", {}), -1);
});
test("recheck returns the single question of a single-question concept", () => {
  const answers = allCorrect("fractions");
  answers[0] = 1; // 8/3: swapped numerator and denominator
  assert.equal(recheckQuestion("fractions", "part-whole", answers), 0);
});
test("recheck ignores wrong answers belonging to other concepts", () => {
  const answers = allCorrect("fractions");
  answers[0] = 1;
  assert.equal(recheckQuestion("fractions", "equivalent", answers), 1);
});
test("recheck after an all-wrong run returns a missed question for every concept", () => {
  for (const [key, topic] of Object.entries(TOPICS)) {
    const answers = Object.fromEntries(topic.questions.map((q, i) => [i, wrongChoice(q)]));
    for (const c of topic.concepts) {
      const idx = recheckQuestion(key, c.id, answers);
      assert.ok(idx >= 0, `${key}/${c.id}`);
      assert.equal(topic.questions[idx].concept, c.id);
      assert.notEqual(answers[idx], topic.questions[idx].answer);
    }
  }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
