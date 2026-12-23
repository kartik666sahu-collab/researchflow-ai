export function withAgentError(agentName, nodeFunction) {
  return async (state) => {
    try {
      return await nodeFunction(state);
    } catch (error) {
      console.error(`[${agentName} Agent Failed]`, error);

      error.agent = agentName;
      throw error;
    }
  };
}