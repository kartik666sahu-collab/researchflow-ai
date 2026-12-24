import { StateGraph, START, END } from "@langchain/langgraph";

import { ResearchState } from "./research-state";
import { createResearchPlan } from "./planner";
import { researcherAgent } from "./researcher";
import { writerAgent } from "./writer";
import { criticAgent } from "./critic";
import { agentRetryPolicy } from "./retry-policy";
import { withAgentError } from "./with-agent-error";
import { routeAfterCritic } from "./workflow-routing";

// 1. Planner node
async function plannerNode(state, config) {
  const plan = await createResearchPlan(state.topic, {
    signal: config.signal,
  });

  return {
    plan,
    status: "planning_completed",
  };
}

// 2. Researcher node
async function researcherNode(state, config) {
  const research = await researcherAgent({
    plan: state.plan,
    signal: config.signal,
  });

  return {
    research,
    status: "research_completed",
  };
}

// 3. Writer node
async function writerNode(state, config) {
  const isRevision = Boolean(state.report && state.review && !state.review.approved);

  const report = await writerAgent({
    plan: state.plan,
    research: state.research,
    previousReport: state.report,
    review: state.review,
    signal: config.signal,
  });

  return {
    report,
    revisionCount: state.revisionCount + (isRevision ? 1 : 0),
    status: isRevision ? "revision_completed" : "writing_completed",
  };
}


// 4. Critic node

async function criticNode(state, config) {
  const review = await criticAgent({
    report: state.report,
    research: state.research,
    signal: config.signal,
  });

  return {
    review,
    status: review.approved
      ? "approved"
      : state.revisionCount >= 2
        ? "revision_limit_reached"
        : "revision_required",
  };
}

// Build the graph

const workflow = new StateGraph(ResearchState)
  .addNode("planner", withAgentError("Planner", plannerNode), {
    retryPolicy: agentRetryPolicy,
  })
  .addNode("researcher", withAgentError("Researcher", researcherNode), {
    retryPolicy: agentRetryPolicy,
  })
  .addNode("writer", withAgentError("Writer", writerNode), {
    retryPolicy: agentRetryPolicy,
  })
  .addNode("critic", withAgentError("Critic", criticNode), {
    retryPolicy: agentRetryPolicy,
  })

  .addEdge(START, "planner")
  .addEdge("planner", "researcher")
  .addEdge("researcher", "writer")
  .addEdge("writer", "critic")

  .addConditionalEdges("critic", routeAfterCritic, {
    writer: "writer",
    end: END,
  });

export const researchGraph = workflow.compile();