export function createWorkflowTimeout(timeoutMs, onTimeout) {
  const timeoutId = setTimeout(() => {
    onTimeout();
  }, timeoutMs);

  return function clearWorkflowTimeout() {
    clearTimeout(timeoutId);
  };
}