import assert from "node:assert/strict";
import { researcherAgent } from "./researcher.js";

const plan = {
  researchQuestions: [
    "Question A",
    "Question B",
    "Question C",
  ],
};

const mockSearch = async (question) => {
  if (question === "Question B") {
    throw new Error("Simulated search failure");
  }

  if (question === "Question A") {
    return [
      {
        title: "NIH Study",
        url: "https://nih.gov/study#section",
        content: "Research evidence A",
        score: 0.7,
      },
    ];
  }

  return [
    {
      title: "NIH Study",
      url: "https://nih.gov/study/",
      content: "Research evidence C",
      score: 0.9,
    },
  ];
};

async function runTests() {
  // Test 1: Partial failure does not stop successful searches.
  const result = await researcherAgent({
    plan,
    searchFn: mockSearch,
  });

  assert.equal(result.totalQuestions, 3);
  assert.equal(result.research.length, 2);
  assert.equal(result.totalSources, 1);

  assert.equal(result.successfulQuestions, 2);
  assert.equal(result.failedQuestions.length, 1);
  assert.equal(result.failedQuestions[0].question, "Question B");
  assert.equal(
    result.failedQuestions[0].error,
    "Simulated search failure"
  );

  // Duplicate URLs should be merged.
  assert.equal(result.sources[0].relatedQuestions.length, 2);
  assert.equal(result.sources[0].score, 0.9);
  assert.equal(result.sources[0].sourceType, "official");

  console.log("PASS: Partial search failures are handled.");
  console.log("PASS: Duplicate URLs are merged correctly.");
  console.log("PASS: Highest relevance score is retained.");

  // Test 2: All searches failing should throw an error.
  await assert.rejects(
    () =>
      researcherAgent({
        plan,
        searchFn: async () => {
          throw new Error("Simulated failure");
        },
      }),
    /All research searches failed/
  );

  console.log("PASS: All failed searches produce an error.");

  let searchCallCount = 0;

  await researcherAgent({
    plan: {
      researchQuestions: [
        "Q1", "Q2", "Q3", "Q4", "Q5", "Q6",
      ],
    },
    searchFn: async () => {
      searchCallCount++;

      return [
        {
          title: "Test source",
          url: "https://nih.gov/test",
          content: "Test evidence",
          score: 0.8,
        },
      ];
    },
  });

  assert.equal(searchCallCount, 5);

  console.log("PASS: Researcher searches a maximum of five questions.");

  // Test: No failed questions when all searches succeed.
  const successfulResult = await researcherAgent({
    plan: {
      researchQuestions: ["Question A", "Question B"],
    },
    searchFn: async (question) => [
      {
        title: `${question} source`,
        url: `https://nih.gov/${question.toLowerCase().replace(" ", "-")}`,
        content: "Research evidence",
        score: 0.8,
      },
    ],
  });

  assert.equal(successfulResult.successfulQuestions, 2);
  assert.equal(successfulResult.failedQuestions.length, 0);

  console.log("PASS: Successful searches return no failed questions.");
}

runTests().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
