import assert from "node:assert/strict";
import { criticAgent } from "./critic.js";

async function runTests() {
  const abortController = new AbortController();
  let capturedSignal;

  const mockReview = {
    approved: true,
    score: 9,
    issues: [],
    strengths: ["Claims are supported."],
    recommendations: [],
    summary: "The report meets the evidence requirements.",
  };

  const result = await criticAgent({
    report: {
      sections: [
        {
          heading: "Introduction",
          content: "AI supports medical diagnosis.",
          sourceUrls: ["https://example.com"],
        },
      ],
    },
    research: {
      sources: [
        {
          title: "Example Source",
          url: "https://example.com",
          content: "Evidence about AI diagnosis.",
          sourceType: "official",
        },
      ],
    },
    signal: abortController.signal,
    invokeModel: async (prompt, options) => {
      capturedSignal = options.signal;
      return mockReview;
    },
  });

  assert.equal(result, mockReview);
  assert.equal(capturedSignal, abortController.signal);

  console.log("PASS: Critic forwards the cancellation signal to the model.");
}

runTests().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
