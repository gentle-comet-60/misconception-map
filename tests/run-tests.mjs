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
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
