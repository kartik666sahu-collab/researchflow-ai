import { NextResponse } from "next/server";
import { z } from "zod";
import { createResearchPlan } from "@/agents/planner";
import { checkRateLimit } from "@/lib/rate-limit";

const RequestSchema = z.object({
  topic: z.string().trim().min(5).max(500),
});

export async function POST(request) {
  try {
    const rateLimit = checkRateLimit({
      limit: 5,
      windowMs: 60 * 1000,
      keyPrefix: "research-plan",
    });

    if (!rateLimit.allowed) {
      const retryAfter = Math.ceil(
        (rateLimit.resetAt - Date.now()) / 1000
      );

      return NextResponse.json(
        {
          success: false,
          error: "Too many planning requests. Please try again later.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfter),
          },
        }
      );
    }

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

    const plan = await createResearchPlan(
      validation.data.topic,
      { signal: request.signal }
    );

    return NextResponse.json({
      success: true,
      plan,
    });
  } catch (error) {
    if (
      error.name === "AbortError" ||
      request.signal.aborted
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Planning request was cancelled.",
        },
        { status: 499 }
      );
    }

    console.error("Planning API Error:", error);

    const statusCode =
      error.statusCode || error.response?.status;

    return NextResponse.json(
      {
        success: false,
        error:
          statusCode === 429
            ? "AI API quota exceeded. Please try again later."
            : "Planner Agent failed.",
      },
      {
        status: statusCode === 429 ? 429 : 500,
      }
    );
  }
}
