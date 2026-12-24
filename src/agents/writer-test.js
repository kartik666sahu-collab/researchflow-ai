import assert from "node:assert/strict";
import { writerAgent } from "./writer.js";

async function runTests() {
  // Test 1: Invalid research plan.
  await assert.rejects(
    () =>
      writerAgent({
        plan: null,
        research: { sources: [] },
      }),
    /A valid research plan is required/
  );

  console.log("PASS: Invalid research plans are rejected.");

  // Test 2: Missing research sources.
  await assert.rejects(
    () =>
      writerAgent({
        plan: { objectives: [] },
        research: null,
      }),
    /Valid research sources are required/
  );

  console.log("PASS: Missing research sources are rejected.");

  // Test 3: Empty research sources.
  await assert.rejects(
    () =>
      writerAgent({
        plan: { objectives: [] },
        research: { sources: [] },
      }),
    /No research sources are available/
  );

  console.log("PASS: Empty research sources are rejected.");

  // Test 4: Invalid research sources type.
  await assert.rejects(
    () =>
      writerAgent({
        plan: { objectives: [] },
        research: { sources: "invalid" },
      }),
    /Valid research sources are required/
  );

  console.log("PASS: Invalid research source types are rejected.");

  console.log("All Writer validation tests passed.");
}

runTests().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
