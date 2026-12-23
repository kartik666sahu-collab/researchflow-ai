import { NextResponse } from "next/server";
import { z } from "zod";
import { researchGraph } from "@/agents/research-graph";
import { createWorkflowTimeout } from "@/agents/workflow-timeout";

const WORKFLOW_TIMEOUT_MS = 10 * 60 * 1000;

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

    const encoder = new TextEncoder();

    let cancelled = false;
    let timedOut = false;
    let graphIterator = null;

    const stream = new ReadableStream({
      async start(controller) {
        let timeoutId;

        function send(event) {
          if (cancelled || timedOut) return false;

          try {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
            );
            return true;
          } catch {
            cancelled = true;
            return false;
          }
        }

        function close() {
          if (cancelled || timedOut) return;

          try {
            controller.close();
          } catch {
            cancelled = true;
          }
        }

        timeoutId = createWorkflowTimeout(WORKFLOW_TIMEOUT_MS, () => {
          timedOut = true;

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
          const graphStream = await researchGraph.stream(
            { topic: validation.data.topic },
            {
              streamMode: "updates",
              recursionLimit: 12,
            }
          );

          graphIterator = graphStream[Symbol.asyncIterator]();

          const finalState = {
            topic: validation.data.topic,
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
          if (cancelled || timedOut) return;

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
          timeoutId();
        }
      },

      async cancel() {
        cancelled = true;

        console.log("[Stream] Client cancelled the connection.");

        if (graphIterator?.return) {
          try {
            await graphIterator.return();
          } catch {
            // Ignore cleanup errors after cancellation.
          }
        }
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
