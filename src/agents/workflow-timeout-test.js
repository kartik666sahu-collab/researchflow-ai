import assert from "node:assert/strict";
import { createWorkflowTimeout } from "./workflow-timeout.js";

async function runTests() {
  // Test 1: Timeout fires.
  const timeoutResult = await new Promise((resolve) => {
    createWorkflowTimeout(50, () => {
      resolve("timed out");
    });
  });

  assert.equal(timeoutResult, "timed out");
  console.log("PASS: Workflow timeout fires correctly.");

  // Test 2: Cleared timeout does not fire.
  let callbackExecuted = false;

  const clearTimeout = createWorkflowTimeout(50, () => {
    callbackExecuted = true;
  });

  clearTimeout();

  await new Promise((resolve) => setTimeout(resolve, 100));

  assert.equal(callbackExecuted, false);
  console.log("PASS: Cleared timeout does not execute.");

  // Test 3: Timeout aborts an active workflow signal.
  const abortController = new AbortController();

  await new Promise((resolve) => {
    createWorkflowTimeout(50, () => {
      abortController.abort(
        new Error("Research workflow timed out.")
      );
      resolve();
    });
  });

  assert.equal(abortController.signal.aborted, true);
  assert.equal(
    abortController.signal.reason.message,
    "Research workflow timed out."
  );

  console.log("PASS: Workflow timeout aborts the signal.");
}

runTests().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
