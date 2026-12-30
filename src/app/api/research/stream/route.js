import { NextResponse } from "next/server";
import { z } from "zod";
import { researchGraph } from "@/agents/research-graph";
import { createWorkflowTimeout } from "@/agents/workflow-timeout";
import { ResearchPlanSchema } from "@/agents/planner-schema";
import { checkRateLimit } from "@/lib/rate-limit";

const WORKFLOW_TIMEOUT_MS = 10 * 60 * 1000;

const RequestSchema = z.object({
  topic: z.string().trim().min(5).max(500),
  plan: ResearchPlanSchema,
});

export async function POST(request) {
  try {
    const rateLimit = checkRateLimit({
      limit: 2,
      windowMs: 10 * 60 * 1000,
      keyPrefix: "research-stream",
    });

    if (!rateLimit.allowed) {
      const retryAfter = Math.ceil(
        (rateLimit.resetAt - Date.now()) / 1000
      );

      return NextResponse.json(
        {
          success: false,
          error: "Too many research requests. Please try again later.",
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
          error: "Invalid request. Provide a topic (5–500 characters) and a valid approved research plan.",
        },
        { status: 400 }
      );
    }

    const encoder = new TextEncoder();
    const abortController = new AbortController();

    let clearWorkflowTimer = null;

    function stopWorkflowTimer() {
      clearWorkflowTimer?.();
      clearWorkflowTimer = null;
    }

    let cancelled = false;
    let timedOut = false;

    const stream = new ReadableStream({
      async start(controller) {

        function send(event) {
          if (cancelled || timedOut) return false;

          try {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
            );
            return true;
          } catch {
            cancelled = true;
            stopWorkflowTimer();
            abortController.abort();
            return false;
          }
        }

        function close() {
          if (cancelled || timedOut) return;

          try {
            controller.close();
          } catch {
            cancelled = true;
            stopWorkflowTimer();
            abortController.abort();
          }
        }

        function handleRequestAbort() {
          if (cancelled || timedOut) return;

          cancelled = true;
          stopWorkflowTimer();
          abortController.abort();

          console.log("[Stream] Incoming request was aborted.");
        }
        request.signal.addEventListener("abort", handleRequestAbort);

        if (request.signal.aborted) {
          handleRequestAbort();
        }

        clearWorkflowTimer = createWorkflowTimeout(WORKFLOW_TIMEOUT_MS, () => {
          timedOut = true;

          // Abort the actual LangGraph execution.
          abortController.abort(
            new Error("Research workflow timed out.")
          );

          try {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  type: "error",
                  message:
                    "Research workflow timed out after 10 minutes. Please try again.",
                  failedAgent: null,
                })}\n\n`
              )
            );
          } catch {
            cancelled = true;
          }

          try {
            controller.close();
          } catch {
            cancelled = true;
          }
        });

        try {
          if (cancelled) return;

          const graphStream = await researchGraph.stream(
            {
              topic: validation.data.topic,
              plan: validation.data.plan,
            },
            {
              streamMode: "updates",
              recursionLimit: 12,
              signal: abortController.signal,
            }
          );

          const graphIterator = graphStream[Symbol.asyncIterator]();

          const finalState = {
            topic: validation.data.topic,
            plan: validation.data.plan,
          };

          while (!cancelled && !timedOut) {
            const { value: update, done } =
              await graphIterator.next();

            if (done) break;

            for (const [nodeName, nodeOutput] of Object.entries(update)) {
              Object.assign(finalState, nodeOutput);

              const sent = send({
                type: "progress",
                agent: nodeName,
                status: nodeOutput.status,
                revisionCount: finalState.revisionCount ?? 0,
              });

              if (!sent) break;
            }
          }

          if (!cancelled && !timedOut) {
            send({
              type: "complete",
              result: finalState,
            });

            close();
          }
        } catch (error) {
          // Cancellation and timeout are expected control-flow events.
          if (cancelled || timedOut || abortController.signal.aborted) {
            return;
          }

          console.error("Streaming Workflow Error:", error);

          const statusCode =
            error.statusCode || error.response?.status;

          send({
            type: "error",
            message:
              statusCode === 429
                ? "AI API quota exceeded. Please try again later."
                : `${error.agent || "Research"} Agent failed.`,
            failedAgent: error.agent || null,
          });

          close();
        } finally {
          stopWorkflowTimer();

          request.signal.removeEventListener(
            "abort",
            handleRequestAbort
          );
        }
      },

      cancel() {
        cancelled = true;

        stopWorkflowTimer();

        console.log("[Stream] Client cancelled the connection.");

        // Abort pending graph and provider operations.
        abortController.abort();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Streaming API Error:", error);

    return NextResponse.json(
      { success: false, error: "Invalid request." },
      { status: 400 }
    );
  }
}
