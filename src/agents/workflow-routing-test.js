import assert from "node:assert/strict";
import { routeAfterCritic } from "./workflow-routing.js";

// Approved report should finish.
assert.equal(
  routeAfterCritic({
    review: { approved: true },
    revisionCount: 0,
  }),
  "end"
);

// Rejected report should return to Writer.
assert.equal(
  routeAfterCritic({
    review: { approved: false },
    revisionCount: 0,
  }),
  "writer"
);

// One revision completed: allow another.
assert.equal(
  routeAfterCritic({
    review: { approved: false },
    revisionCount: 1,
  }),
  "writer"
);

// Maximum revisions reached: finish.
assert.equal(
  routeAfterCritic({
    review: { approved: false },
    revisionCount: 2,
  }),
  "end"
);

console.log("PASS: Approved reports finish the workflow.");
console.log("PASS: Rejected reports return to Writer.");
console.log("PASS: One revision still allows another.");
console.log("PASS: Maximum revision limit is enforced.");
