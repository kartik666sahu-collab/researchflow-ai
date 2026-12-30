import assert from "node:assert/strict";
import { ResearchPlanSchema } from "./planner-schema.js";

const validPlan = {
  title: "AI in Healthcare",
  objectives: [
    "Understand current AI applications in healthcare.",
  ],
  researchQuestions: [
    "How is AI used in medical diagnosis?",
    "What are the risks of AI in healthcare?",
  ],
  tasks: [
    "Research current AI applications.",
    "Find evidence about risks and limitations.",
  ],
};

// 1. Valid plan should pass.
assert.equal(
  ResearchPlanSchema.safeParse(validPlan).success,
  true
);
console.log("PASS: Valid research plans are accepted.");

// 2. Empty title should fail.
assert.equal(
  ResearchPlanSchema.safeParse({
    ...validPlan,
    title: "   ",
  }).success,
  false
);
console.log("PASS: Empty titles are rejected.");

// 3. Empty research questions should fail.
assert.equal(
  ResearchPlanSchema.safeParse({
    ...validPlan,
    researchQuestions: [],
  }).success,
  false
);
console.log("PASS: Plans without research questions are rejected.");

// 4. More than five questions should fail.
assert.equal(
  ResearchPlanSchema.safeParse({
    ...validPlan,
    researchQuestions: Array(6).fill("Research question"),
  }).success,
  false
);
console.log("PASS: More than five research questions are rejected.");

// 5. Empty task should fail.
assert.equal(
  ResearchPlanSchema.safeParse({
    ...validPlan,
    tasks: ["   "],
  }).success,
  false
);
console.log("PASS: Empty research tasks are rejected.");

// 6. Title exceeding 150 characters should fail.
assert.equal(
  ResearchPlanSchema.safeParse({
    ...validPlan,
    title: "A".repeat(151),
  }).success,
  false
);
console.log("PASS: Oversized titles are rejected.");

// 7. Objective exceeding 300 characters should fail.
assert.equal(
  ResearchPlanSchema.safeParse({
    ...validPlan,
    objectives: ["A".repeat(301)],
  }).success,
  false
);
console.log("PASS: Oversized objectives are rejected.");

// 8. Research question exceeding 300 characters should fail.
assert.equal(
  ResearchPlanSchema.safeParse({
    ...validPlan,
    researchQuestions: ["A".repeat(301)],
  }).success,
  false
);
console.log("PASS: Oversized research questions are rejected.");

// 9. More than five objectives should fail.
assert.equal(
  ResearchPlanSchema.safeParse({
    ...validPlan,
    objectives: Array(6).fill("Research objective"),
  }).success,
  false
);
console.log("PASS: Too many objectives are rejected.");

// 10. More than ten tasks should fail.
assert.equal(
  ResearchPlanSchema.safeParse({
    ...validPlan,
    tasks: Array(11).fill("Research task"),
  }).success,
  false
);
console.log("PASS: Too many research tasks are rejected.");

// 11. Task exceeding 300 characters should fail.
assert.equal(
  ResearchPlanSchema.safeParse({
    ...validPlan,
    tasks: ["A".repeat(301)],
  }).success,
  false
);
console.log("PASS: Oversized research tasks are rejected.");

console.log("\nAll Planner schema tests passed.");
