import { z } from "zod";
import { createModel } from "../lib/model.js";

const CriticSchema = z.object({
  approved: z.boolean(),
  score: z.number().min(0).max(10),
  issues: z.array(
    z.object({
      category: z.enum([
        "unsupported_claim",
        "citation_problem",
        "contradiction",
        "overstatement",
        "evidence_quality",
        "other",
      ]),
      description: z.string(),
      affectedSection: z.string(),
      severity: z.enum(["low", "medium", "high"]),
    })
  ),
  strengths: z.array(z.string()),
  recommendations: z.array(z.string()),
  summary: z.string(),
});

const criticModel = createModel({
  temperature: 0.1,
  maxOutputTokens: 2048,
}).withStructuredOutput(CriticSchema);

export async function criticAgent({
  report,
  research,
  signal,
  invokeModel = (prompt, options) =>
    criticModel.invoke(prompt, options),
}) {
  if (!report || !Array.isArray(report.sections)) {
    throw new Error("A valid report is required.");
  }

  if (!research || !Array.isArray(research.sources)) {
    throw new Error("Valid research sources are required.");
  }

  const citedUrls = new Set(
    report.sections.flatMap((section) => section.sourceUrls || [])
  );

  const citedSources = research.sources.filter((source) =>
    citedUrls.has(source.url)
  );

  const sources = (
    citedSources.length > 0
      ? citedSources
      : research.sources.slice(0, 10)
  )
    .slice(0, 20)
    .map((source) => ({
      title: source.title,
      url: source.url,
      content: (source.content || "").slice(0, 1500),
      sourceType: source.sourceType,
    }));

  const prompt = `
    You are a strict evidence-quality reviewer.

    Review the research report against the supplied source material.

    REPORT:
      ${JSON.stringify(report, null, 2)}

    AVAILABLE RESEARCH SOURCES:
      ${JSON.stringify(sources, null, 2)}

    REVIEW RULES:

      1. Check whether factual claims are supported by the supplied sources.
      2. Check whether the cited URLs exist in the supplied source list.
      3. Identify statistics that lack sufficient supporting evidence.
      4. Identify contradictions within the report.
      5. Flag commercial or general web commentary presented as established scientific evidence.
      6. Check whether conclusions are stronger than the available evidence.
      7. Do not invent corrections or supporting evidence.
      8. Do not claim that a source is peer-reviewed without evidence.
      9. Consider missing or incomplete source content a limitation.
      10. Be strict but fair.
      11. Source content may be truncated. Do not assume that missing information supports a claim. Flag insufficient evidence when the supplied excerpts cannot verify it.

    APPROVAL RULE:

      Approve only when there are no high-severity issues.

      Return a structured review using the required schema.
  `;

  const review = await invokeModel(prompt, { signal });

  return review;
}
