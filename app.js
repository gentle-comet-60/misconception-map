import { TOPICS, scoreDiagnostic, nextConceptToTeach, recheckQuestion } from "./logic.js";

const $ = id => document.getElementById(id);
let topicKey = null;

$("topics").innerHTML = Object.entries(TOPICS)
  .map(([key, t]) => `<button type="button" class="secondary" data-topic="${key}" aria-pressed="false">${t.title}</button>`)
  .join("");
document.querySelectorAll("[data-topic]").forEach(btn =>
  btn.addEventListener("click", () => startTopic(btn.dataset.topic)));

function startTopic(key) {
  topicKey = key;
  document.querySelectorAll("[data-topic]").forEach(b =>
    b.setAttribute("aria-pressed", String(b.dataset.topic === key)));
  const topic = TOPICS[key];
  $("questions").innerHTML = topic.questions.map((q, i) => `
    <div class="q"><fieldset>
      <legend>${i + 1}. ${q.prompt}</legend>
      ${q.choices.map((c, j) => `<label><input type="radio" name="q${i}" value="${j}"> ${c}</label>`).join("")}
    </fieldset></div>`).join("");
  $("quiz").hidden = false;
  $("result").hidden = true;
  $("quiz-error").textContent = "";
  $("quiz").scrollIntoView({ behavior: "smooth" });
}

$("score-btn").addEventListener("click", () => {
  const topic = TOPICS[topicKey];
  const answers = {};
  topic.questions.forEach((q, i) => {
    const picked = document.querySelector(`input[name="q${i}"]:checked`);
    if (picked) answers[i] = Number(picked.value);
  });
  if (Object.keys(answers).length < topic.questions.length) {
    $("quiz-error").textContent = "Answer every question first — an honest guess still tells us something.";
    return;
  }
  $("quiz-error").textContent = "";
  showResult(answers);
});

function showResult(answers) {
  const topic = TOPICS[topicKey];
  const { status, misconceptions, correct, total } = scoreDiagnostic(topicKey, answers);
  $("score-line").textContent =
    `Score: ${correct}/${total}. The score is the least useful number here — the map below is the point.`;
  const nameOf = id => topic.concepts.find(c => c.id === id).name;
  $("map").innerHTML = topic.concepts.map(c => `
    <div class="concept ${status[c.id]}">
      <div><strong>${c.name}</strong>
      ${c.needs.length ? `<div class="needs">builds on: ${c.needs.map(nameOf).join(", ")}</div>` : `<div class="needs">foundation concept</div>`}
      </div><span class="badge">${status[c.id]}</span>
    </div>`).join("");
  $("misconceptions").innerHTML = misconceptions.length
    ? `<h3>What the wrong answers suggest</h3><ul>${misconceptions.map(m =>
        `<li><strong>${nameOf(m.concept)}:</strong> ${m.note}</li>`).join("")}</ul>`
    : `<p>No misconceptions detected on this pass. Try a harder topic, or retest in a week — retention is the real test.</p>`;

  const next = nextConceptToTeach(topicKey, status);
  if (!next) {
    $("teach").innerHTML = `<h3>Nothing to reteach</h3><p>Every tested concept is secure.
      The next step is transfer: mixed problems where you must choose the method yourself.</p>`;
  } else {
    const idx = recheckQuestion(topicKey, next.id, answers);
    const q = topic.questions[idx];
    $("teach").innerHTML = `
      <h3>Start here: ${next.name}</h3>
      <p>${next.explain}</p>
      <p><strong>Recheck:</strong> ${q.prompt}</p>
      <div class="row">${q.choices.map((c, j) =>
        `<button type="button" class="secondary" data-recheck="${j}">${c}</button>`).join("")}</div>
      <p id="recheck-result" role="status"></p>`;
    document.querySelectorAll("[data-recheck]").forEach(btn =>
      btn.addEventListener("click", () => {
        $("recheck-result").textContent = Number(btn.dataset.recheck) === q.answer
          ? "Correct. That concept is repaired for now — retest it mixed with others tomorrow."
          : `Not yet. ${q.misconception}`;
      }));
  }
  $("result").hidden = false;
  $("result").scrollIntoView({ behavior: "smooth" });
}
