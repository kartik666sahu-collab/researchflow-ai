function getErrorStatus(error) {
  return (
    error?.statusCode ??
    error?.status ??
    error?.response?.status
  );
}

const RETRYABLE_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "ECONNREFUSED",
  "EAI_AGAIN",
  "ENOTFOUND",
  "ECONNABORTED",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET",
]);

export function shouldRetry(error) {
  // Never retry an explicitly cancelled operation.
  if (
    error?.name === "AbortError" ||
    error?.name === "TimeoutError" ||
    error?.code === "ABORT_ERR"
  ) {
    return false;
  }

  const status = getErrorStatus(error);

  // HTTP errors
  if (typeof status === "number") {
    return status === 408 || status >= 500;
  }

  // Network errors
  let currentError = error;

  while (currentError) {
    if (RETRYABLE_NETWORK_CODES.has(currentError.code)) {
      return true;
    }

    currentError = currentError.cause;
  }

  return false;
}

export const agentRetryPolicy = {
  maxAttempts: 3,
  initialInterval: 1000,
  backoffFactor: 2,
  maxInterval: 5000,
  jitter: true,
  retryOn: shouldRetry,
};
