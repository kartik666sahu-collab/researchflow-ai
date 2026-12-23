export function createRevisionContext(previousReport, review) {
  if (!previousReport || !review) {
    return `
      This is the first draft. Create a complete report
      based on the research provided.
    `;
  }

  return `
    REVISION REQUIRED

    Previous report:
    ${JSON.stringify(previousReport, null, 2)}

    Critic's review:
    ${JSON.stringify(review, null, 2)}

    Revise the previous report using the critic's feedback.
    Address the identified issues and preserve valid information.
    Do not introduce unsupported claims or citations.
  `;
}