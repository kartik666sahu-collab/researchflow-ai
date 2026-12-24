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

console.log("\nAll Planner schema tests passed.");
