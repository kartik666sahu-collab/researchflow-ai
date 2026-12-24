import assert from "node:assert/strict";
import {
  StateGraph,
  START,
  END,
} from "@langchain/langgraph";
import { ResearchState } from "./research-state.js";

async function testGraphCancellation() {
  const abortController = new AbortController();

  let nodeStarted = false;
  let receivedSignal;

  const blockingNode = async (state, config) => {
    nodeStarted = true;
    receivedSignal = config.signal;

    return new Promise((resolve, reject) => {
      if (config.signal.aborted) {
        reject(config.signal.reason);
        return;
      }

      config.signal.addEventListener(
        "abort",
        () => {
          reject(
            config.signal.reason ||
              new Error("Graph execution cancelled.")
          );
        },
        { once: true }
      );
    });
  };

  const testGraph = new StateGraph(ResearchState)
    .addNode("blocking", blockingNode)
    .addEdge(START, "blocking")
    .addEdge("blocking", END)
    .compile();

  const runPromise = testGraph.invoke(
    { topic: "Test cancellation" },
    { signal: abortController.signal }
  );

  // Wait until the graph has entered the blocking node.
  while (!nodeStarted) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }

  assert.ok(receivedSignal instanceof AbortSignal);
  assert.equal(receivedSignal.aborted, false);

  abortController.abort(
    new Error("Test graph cancellation.")
  );

  assert.equal(receivedSignal.aborted, true);

  await assert.rejects(runPromise);

  assert.equal(abortController.signal.aborted, true);

  console.log(
    "PASS: LangGraph forwards the cancellation signal to its node."
  );
  console.log(
    "PASS: Cancelling the signal stops the graph execution."
  );
}

testGraphCancellation().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
