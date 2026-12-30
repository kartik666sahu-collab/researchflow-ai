import { z } from "zod";
import { createModel } from "../lib/model.js";
import { createRevisionContext } from "./revision-context";

const ReportSchema = z.object({
  title: z.string(),
  executiveSummary: z.string(),
  sections: z.array(
    z.object({
      heading: z.string(),
      content: z.string(),
      sourceUrls: z.array(z.string()),
    })
  ),
  limitations: z.array(z.string()),
  conclusion: z.string(),
});

const writerModel = createModel({
  maxOutputTokens: 4096,
}).withStructuredOutput(ReportSchema);

export async function writerAgent({
  plan,
  research,
  previousReport = null,
  review = null,
  signal,
  invokeModel = (prompt, options) =>
    writerModel.invoke(prompt, options),
}) {
  if (!plan || !Array.isArray(plan.objectives)) {
    throw new Error("A valid research plan is required.");
  }

  if (!research || !Array.isArray(research.sources)) {
    throw new Error("Valid research sources are required.");
  }

  if (research.sources.length === 0) {
    throw new Error("No research sources are available for report generation.");
  }

  const sources = research.sources.slice(0, 15).map((source) => ({
    title: source.title,
    url: source.url,
    content: source.content.slice(0, 4000),
    sourceType: source.sourceType,
  }));

  const failedQuestions = Array.isArray(research.failedQuestions)
    ? research.failedQuestions
    : [];

  const revisionContext = createRevisionContext(
    previousReport,
    review
  );

  const prompt = `
    You are an evidence-based research report writer.

    Create a detailed report using ONLY the supplied research sources.

    RESEARCH TOPIC:
      ${plan.title}

    RESEARCH OBJECTIVES:
      ${plan.objectives.map((item, index) => `${index + 1}. ${item}`).join("\n")}

    RESEARCH QUESTIONS:
      ${plan.researchQuestions.map((item, index) => `${index + 1}. ${item}`).join("\n")}

    AVAILABLE SOURCES:
      ${JSON.stringify(sources, null, 2)}

    UNANSWERED RESEARCH QUESTIONS:
      ${JSON.stringify(failedQuestions, null, 2)}

    REVISION INSTRUCTIONS:
      ${revisionContext}

    STRICT RULES:
      1. Do not invent facts, statistics, studies, or references.
      2. Every factual claim must be supported by the supplied sources.
      3. Include source URLs in the sourceUrls field of relevant sections.
      4. If evidence is insufficient, explicitly state that.
      5. Distinguish empirical findings from opinions and general commentary.
      6. Identify limitations in the available evidence.
      7. Do not treat search relevance scores as credibility measures.
      8. Do not claim that a source is peer-reviewed unless the supplied evidence establishes it.
      9. Report conflicting findings rather than silently choosing one.
      10. Produce a clear, professional research report.
      11. If a research question appears in UNANSWERED RESEARCH QUESTIONS, do not imply that it was successfully researched or answered.
      12. Explicitly mention unanswered research questions in the limitations array, identifying which questions could not be researched because their searches failed.

    Return the report using the required structured schema.
  `;

  console.log("[Writer] Starting Gemini request...");
  console.log("[Writer] Sources supplied:", sources.length);
  console.log("[Writer] Prompt length:", prompt.length);

  const startTime = Date.now();

  const report = await invokeModel(prompt, { signal });

  console.log(
    `[Writer] Gemini response received in ${
      (Date.now() - startTime) / 1000
    } seconds.`
  );

  console.log("[Writer] Report generated successfully.");

  return report;
}
