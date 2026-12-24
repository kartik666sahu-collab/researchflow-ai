import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { z } from "zod";

import model from "@/lib/model";

// 1. Define the structure of the research plan
const ResearchPlanSchema = z.object({
  title: z.string(),

  objectives: z.array(z.string()),

  researchQuestions: z.array(z.string()),

  tasks: z.array(z.string()),
});

// 2. Prepare Gemini for structured output
const plannerModel = model.withStructuredOutput(
  ResearchPlanSchema
);

// 3. Define the graph's shared state
const ResearchState = Annotation.Root({
  topic: Annotation(),
  plan: Annotation(),
});

// 4. Define the Planner Agent
async function plannerAgent(state, config) {
  const prompt = `
You are an expert research planning agent.

Create a detailed research plan for this topic:

${state.topic}

Your plan must contain:

1. A clear research title.
2. Research objectives.
3. Important research questions.
4. Actionable research tasks for a researcher agent.

Keep the plan specific, logical and suitable for
evidence-based research.

Do not invent research findings or claim that
research has already been conducted.
`;

  const plan = await plannerModel.invoke(prompt, {
    signal: config.signal,
  });

  return {
    plan,
  };
}

// 5. Build the LangGraph workflow
const workflow = new StateGraph(ResearchState)
  .addNode("planner", plannerAgent)
  .addEdge(START, "planner")
  .addEdge("planner", END);

// 6. Compile the graph
export const plannerGraph = workflow.compile();

// 7. Public function to execute the Planner
export async function createResearchPlan(topic, options = {}) {
  const result = await plannerGraph.invoke(
    { topic },
    { signal: options.signal }
  );

  return result.plan;
}
