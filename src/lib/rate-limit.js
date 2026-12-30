const requestCounts = new Map();

let requestCounter = 0;

function cleanupExpiredEntries(now) {
  for (const [key, entry] of requestCounts) {
    if (now >= entry.resetAt) {
      requestCounts.delete(key);
    }
  }
}

export function checkRateLimit({
  limit,
  windowMs,
  keyPrefix,
}) {
  const key = keyPrefix;
  const now = Date.now();

  requestCounter += 1;

  if (requestCounter % 100 === 0) {
    cleanupExpiredEntries(now);
  }

  const current = requestCounts.get(key);

  if (!current || now >= current.resetAt) {
    requestCounts.set(key, {
      count: 1,
      resetAt: now + windowMs,
    });

    return {
      allowed: true,
      remaining: limit - 1,
      resetAt: now + windowMs,
    };
  }

  if (current.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: current.resetAt,
    };
  }

  current.count += 1;

  return {
    allowed: true,
    remaining: limit - current.count,
    resetAt: current.resetAt,
  };
}
