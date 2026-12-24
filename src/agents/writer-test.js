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

  // Test 5: Failed research questions are included in the Writer prompt.
  let capturedPrompt = "";

  const mockReport = {
    title: "Test Report",
    executiveSummary: "Test summary.",
    sections: [],
    limitations: [],
    conclusion: "Test conclusion.",
  };

  const abortController = new AbortController();
  let capturedSignal;

  const result = await writerAgent({
    plan: {
      title: "AI in Healthcare",
      objectives: ["Understand AI applications"],
      researchQuestions: [
        "How is AI used in diagnosis?",
        "What are its limitations?",
      ],
    },
    research: {
      sources: [
        {
          title: "Example Source",
          url: "https://example.com",
          content: "AI can assist with medical diagnosis.",
          sourceType: "official",
        },
      ],
      failedQuestions: [
        {
          question: "What are its limitations?",
          error: "Simulated search failure",
        },
      ],
    },
    signal: abortController.signal,
    invokeModel: async (prompt, options) => {
      capturedPrompt = prompt;
      capturedSignal = options.signal;
      return mockReport;
    },
  });

  assert.match(capturedPrompt, /UNANSWERED RESEARCH QUESTIONS/);
  assert.match(capturedPrompt, /What are its limitations/);
  assert.match(capturedPrompt, /Simulated search failure/);
  assert.equal(result, mockReport);
  assert.equal(capturedSignal, abortController.signal);

  console.log("PASS: Writer forwards the cancellation signal to the model.");

  console.log("PASS: Failed research questions reach the Writer prompt.");

  console.log("All Writer validation tests passed.");
}

runTests().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
