// Misconception Map core logic: concept graph, diagnostic scoring and
// remediation selection. Pure functions, tested in tests/run-tests.mjs.

export const TOPICS = {
  fractions: {
    title: "Fractions",
    concepts: [
      { id: "part-whole", name: "Part of a whole", needs: [],
        explain: "A fraction names equal parts of one whole. The bottom number says how many equal parts the whole is split into; the top number counts how many you take." },
      { id: "equivalent", name: "Equivalent fractions", needs: ["part-whole"],
        explain: "Multiplying top and bottom by the same number renames the fraction without changing its size: 1/2 = 2/4 = 3/6. The pieces get smaller, but you take proportionally more of them." },
      { id: "common-denominator", name: "Common denominators", needs: ["equivalent"],
        explain: "To add fractions, first rename them so the pieces are the same size. Only then can you add the counts. Adding denominators directly mixes different piece sizes." },
      { id: "add-fractions", name: "Adding fractions", needs: ["common-denominator"],
        explain: "Rename both fractions with a common denominator, add the numerators, keep the denominator. 1/3 + 1/4 = 4/12 + 3/12 = 7/12." },
      { id: "fraction-of-quantity", name: "Fraction of a quantity", needs: ["part-whole"],
        explain: "To find 3/4 of 20, split 20 into 4 equal groups of 5, then take 3 groups: 15. Divide by the denominator, multiply by the numerator." },
    ],
    questions: [
      { concept: "part-whole", prompt: "A pizza is cut into 8 equal slices. You take 3. What fraction did you take?",
        choices: ["3/8", "8/3", "3/5"], answer: 0,
        misconception: "Swapping numerator and denominator: the denominator counts all equal parts, the numerator counts the parts taken." },
      { concept: "equivalent", prompt: "Which fraction is equal to 2/3?",
        choices: ["4/6", "3/4", "2/6"], answer: 0,
        misconception: "Adding the same number to top and bottom (2/3 → 3/4) changes the value; multiplying both by the same number does not." },
      { concept: "common-denominator", prompt: "To add 1/3 + 1/4, which denominator should both fractions be renamed to?",
        choices: ["7", "12", "1"], answer: 1,
        misconception: "Adding denominators (3 + 4 = 7) treats different-sized pieces as if they were the same size." },
      { concept: "add-fractions", prompt: "What is 1/3 + 1/4?",
        choices: ["2/7", "7/12", "2/12"], answer: 1,
        misconception: "Adding numerators and denominators separately (1/3 + 1/4 = 2/7) is the most common fraction error; rename first, then add numerators only." },
      { concept: "fraction-of-quantity", prompt: "What is 3/4 of 20?",
        choices: ["15", "12", "16"], answer: 0,
        misconception: "Multiplying by the denominator instead of dividing: split into 4 groups first, then take 3." },
      { concept: "add-fractions", prompt: "What is 2/5 + 1/5?",
        choices: ["3/10", "3/5", "2/5"], answer: 1,
        misconception: "When denominators already match, add numerators and keep the denominator — the piece size does not change." },
    ],
  },
  percentages: {
    title: "Percentages",
    concepts: [
      { id: "percent-meaning", name: "Percent means per hundred", needs: [],
        explain: "40% means 40 out of every 100. As a fraction it is 40/100, and as a decimal 0.40." },
      { id: "percent-of-quantity", name: "Percent of a quantity", needs: ["percent-meaning"],
        explain: "Find 1% first (divide by 100), then scale up. 30% of 80 = 0.8 × 30 = 24." },
      { id: "percentage-change", name: "Percentage increase and decrease", needs: ["percent-of-quantity"],
        explain: "A 20% increase means the new amount is 120% of the old one. Multiply by 1.20 in one step; a 20% decrease means multiply by 0.80." },
      { id: "reverse-percent", name: "Reverse percentages", needs: ["percentage-change"],
        explain: "If a price after a 20% discount is $64, the original was not $64 + 20%. The $64 is 80% of the original, so divide: 64 ÷ 0.80 = $80." },
    ],
    questions: [
      { concept: "percent-meaning", prompt: "Which decimal is equal to 7%?",
        choices: ["0.7", "0.07", "7.0"], answer: 1,
        misconception: "Place-value slip: percent means per hundred, so 7% = 7/100 = 0.07, not 0.7." },
      { concept: "percent-of-quantity", prompt: "What is 30% of 80?",
        choices: ["24", "30", "11"], answer: 0,
        misconception: "Treating 30% as the number 30 rather than 30 per hundred of the quantity." },
      { concept: "percentage-change", prompt: "A $50 jacket increases in price by 20%. New price?",
        choices: ["$70", "$60", "$52"], answer: 1,
        misconception: "Adding 20 (dollars) instead of 20% of $50, which is $10." },
      { concept: "percentage-change", prompt: "Which multiplier decreases an amount by 15%?",
        choices: ["0.15", "1.15", "0.85"], answer: 2,
        misconception: "Using the percentage itself as the multiplier; a 15% decrease keeps 85%, so multiply by 0.85." },
      { concept: "reverse-percent", prompt: "After a 20% discount, a game costs $64. What was the original price?",
        choices: ["$76.80", "$80", "$84"], answer: 1,
        misconception: "Adding 20% back on: the discount was 20% of the larger original price, so divide by 0.80 instead." },
    ],
  },
  algebra: {
    title: "Intro algebra",
    concepts: [
      { id: "variable-meaning", name: "A letter stands for a number", needs: [],
        explain: "In 3x + 2, x is an unknown number. 3x means 3 × x — the number glued to the letter is a multiplier, not a digit." },
      { id: "like-terms", name: "Collecting like terms", needs: ["variable-meaning"],
        explain: "Only terms with the same letter part can merge: 3x + 2x = 5x, but 3x + 2 stays as it is, because x-terms and plain numbers are different kinds of thing." },
      { id: "inverse-operations", name: "Undoing operations", needs: ["variable-meaning"],
        explain: "To solve x + 5 = 12, undo the +5 by subtracting 5 from both sides. Whatever you do to one side, do to the other." },
      { id: "two-step-equations", name: "Two-step equations", needs: ["inverse-operations", "like-terms"],
        explain: "For 3x + 2 = 14: undo the +2 first (3x = 12), then undo the ×3 (x = 4). Work backwards through the operations." },
    ],
    questions: [
      { concept: "variable-meaning", prompt: "If x = 4, what is 3x?",
        choices: ["34", "12", "7"], answer: 1,
        misconception: "Reading 3x as the digits '3' and 'x' side by side; it means 3 × x." },
      { concept: "like-terms", prompt: "Simplify 3x + 2 + 2x.",
        choices: ["7x", "5x + 2", "5x + 2x"], answer: 1,
        misconception: "Merging unlike terms: 3x + 2 cannot become 5x, because 2 is not an x-term." },
      { concept: "inverse-operations", prompt: "Solve x + 5 = 12.",
        choices: ["x = 17", "x = 7", "x = 60"], answer: 1,
        misconception: "Repeating the operation instead of undoing it: subtract 5 from both sides." },
      { concept: "two-step-equations", prompt: "Solve 3x + 2 = 14.",
        choices: ["x = 4", "x = 5.33", "x = 36"], answer: 0,
        misconception: "Undoing in the wrong order: remove the +2 before dividing by 3." },
      { concept: "like-terms", prompt: "Simplify 4a + 3b − a.",
        choices: ["6ab", "3a + 3b", "3b + 3"], answer: 1,
        misconception: "Combining different letters: a-terms and b-terms stay separate." },
    ],
  },
};

// Score a set of answers: { questionIndex: choiceIndex }.
// Returns per-concept status: "secure", "shaky" (some right, some wrong),
// "gap" (all wrong) or "untested", plus the misconceptions triggered.
export function scoreDiagnostic(topicKey, answers) {
  const topic = TOPICS[topicKey];
  const perConcept = {};
  for (const c of topic.concepts) perConcept[c.id] = { right: 0, wrong: 0 };
  const misconceptions = [];
  topic.questions.forEach((q, i) => {
    if (!(i in answers)) return;
    if (answers[i] === q.answer) perConcept[q.concept].right++;
    else { perConcept[q.concept].wrong++;
           misconceptions.push({ concept: q.concept, note: q.misconception }); }
  });
  const status = {};
  for (const c of topic.concepts) {
    const s = perConcept[c.id];
    status[c.id] = s.right && !s.wrong ? "secure"
      : s.right && s.wrong ? "shaky"
      : s.wrong ? "gap" : "untested";
  }
  return { status, misconceptions,
           correct: topic.questions.filter((q, i) => answers[i] === q.answer).length,
           total: topic.questions.length };
}

// The next thing to teach: the earliest concept (fewest prerequisites first)
// that is not secure, so remediation starts at the root cause, not the
// symptom. Returns null when everything tested is secure.
export function nextConceptToTeach(topicKey, status) {
  const topic = TOPICS[topicKey];
  const depth = id => {
    const c = topic.concepts.find(x => x.id === id);
    return c.needs.length ? 1 + Math.max(...c.needs.map(depth)) : 0;
  };
  const candidates = topic.concepts
    .filter(c => status[c.id] === "gap" || status[c.id] === "shaky")
    .sort((a, b) => depth(a.id) - depth(b.id));
  return candidates[0] || null;
}

// A recheck question for a concept: a question on that concept the learner
// has not just seen answered correctly, or any question on it.
export function recheckQuestion(topicKey, conceptId, answers) {
  const topic = TOPICS[topicKey];
  const idx = topic.questions.findIndex((q, i) =>
    q.concept === conceptId && answers[i] !== q.answer);
  return idx >= 0 ? idx : topic.questions.findIndex(q => q.concept === conceptId);
}
