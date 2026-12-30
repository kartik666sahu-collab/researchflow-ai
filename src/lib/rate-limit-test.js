import assert from "node:assert/strict";
import { checkRateLimit } from "./rate-limit.js";

const originalNow = Date.now;
let currentTime = 100000;

Date.now = () => currentTime;

try {
  const options = {
    limit: 2,
    windowMs: 60000,
    keyPrefix: "test",
  };

  const first = checkRateLimit(options);
  assert.equal(first.allowed, true);
  assert.equal(first.remaining, 1);

  const second = checkRateLimit(options);
  assert.equal(second.allowed, true);
  assert.equal(second.remaining, 0);

  const third = checkRateLimit(options);
  assert.equal(third.allowed, false);
  assert.equal(third.remaining, 0);

  currentTime += 60001;

  const fourth = checkRateLimit(options);
  assert.equal(fourth.allowed, true);
  assert.equal(fourth.remaining, 1);

  console.log("All rate limiter tests passed.");
} finally {
  Date.now = originalNow;
}
