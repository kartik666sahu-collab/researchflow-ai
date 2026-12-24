import assert from "node:assert/strict";
import { shouldRetry, agentRetryPolicy } from "./retry-policy.js";
import { withAgentError } from "./with-agent-error.js";

assert.equal(shouldRetry({ statusCode: 429 }), false);
assert.equal(shouldRetry({ statusCode: 400 }), false);
assert.equal(shouldRetry({ status: 401 }), false);

assert.equal(shouldRetry({ statusCode: 408 }), true);
assert.equal(shouldRetry({ statusCode: 500 }), true);
assert.equal(shouldRetry({ response: { status: 503 } }), true);

assert.equal(shouldRetry({ code: "ECONNRESET" }), true);
assert.equal(shouldRetry({ code: "ETIMEDOUT" }), true);

// Cancellation errors must never be retried.
assert.equal(shouldRetry({ name: "AbortError" }), false);
assert.equal(shouldRetry({ name: "TimeoutError" }), false);
assert.equal(shouldRetry({ code: "ABORT_ERR" }), false);

console.log("PASS: Network errors are retried.");
console.log("PASS: AbortError is not retried.");
console.log("PASS: TimeoutError is not retried.");
console.log("PASS: ABORT_ERR is not retried.");
console.log("PASS: Maximum attempts are configured correctly.");

assert.equal(agentRetryPolicy.maxAttempts, 3);

console.log("PASS: Quota errors are not retried.");
console.log("PASS: Client errors are not retried.");
console.log("PASS: Temporary server errors are retried.");
console.log("PASS: Network errors are retried.");
console.log("PASS: Maximum attempts are configured correctly.");

async function testAgentErrorPropagation() {
  const failingNode = async () => {
    throw new Error("Simulated writer failure");
  };

  const wrappedNode = withAgentError("Writer", failingNode);

  try {
    await wrappedNode({});
    assert.fail("Expected the node to throw an error.");
  } catch (error) {
    assert.equal(error.agent, "Writer");
    assert.equal(error.message, "Simulated writer failure");
  }

  console.log("PASS: Agent identity is preserved when a node fails.");
}

testAgentErrorPropagation().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});