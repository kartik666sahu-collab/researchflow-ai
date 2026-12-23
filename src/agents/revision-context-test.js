import assert from "node:assert/strict";
import { createRevisionContext } from "./revision-context.js";

// First draft
const firstDraft = createRevisionContext(null, null);

assert.ok(firstDraft.includes("first draft"));

// Revision
const previousReport = {
  title: "AI in Healthcare",
  conclusion: "AI agents have several applications.",
};

const review = {
  approved: false,
  recommendations: ["Add stronger evidence."],
};

const revision = createRevisionContext(previousReport, review);

assert.ok(revision.includes("REVISION REQUIRED"));
assert.ok(revision.includes("AI in Healthcare"));
assert.ok(revision.includes("Add stronger evidence."));
assert.ok(revision.includes("unsupported claims"));

console.log("PASS: First-draft context is generated.");
console.log("PASS: Revision context includes the previous report.");
console.log("PASS: Revision context includes Critic feedback.");
console.log("PASS: Evidence restrictions are preserved.");