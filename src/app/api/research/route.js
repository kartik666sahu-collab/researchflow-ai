
import { NextResponse } from "next/server";
import { z } from "zod";
import { researchGraph } from "@/agents/research-graph";

const RequestSchema = z.object({
  topic: z.string().trim().min(5).max(500),
});

export async function POST(request) {
  try {
    const body = await request.json();
    const validation = RequestSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Topic must contain 5–500 characters.",
        },
        { status: 400 }
      );
    }

    // Execute the complete multi-agent workflow
    const result = await researchGraph.invoke({
      topic: validation.data.topic,
    });

    return NextResponse.json({
      success: true,
      topic: result.topic,
      plan: result.plan,
      research: result.research,
      report: result.report,
      review: result.review,
      status: result.status,
      revisionCount: result.revisionCount,
    });

  } catch (error) {
      console.error("Research Workflow Error:", error);

      const statusCode =
      error.statusCode || error.response?.status;

      const status = statusCode === 429 ? 429 : 500;

      const message =
        status === 429
          ? "AI API quota exceeded. Please try again later."
          : `${error.agent || "Research"} Agent failed.`;

      return NextResponse.json(
      {
        success: false,
        error: message,
        failedAgent: error.agent || null,
      },
      { status }
    );
  }
}

