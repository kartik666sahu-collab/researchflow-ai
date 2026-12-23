export function routeAfterCritic(state) {
  if (state.review?.approved) {
    return "end";
  }

  if (state.revisionCount >= 2) {
    return "end";
  }

  return "writer";
}