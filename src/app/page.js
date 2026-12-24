"use client";

import { useState, useRef, useEffect } from "react";

export default function Home() {
  const [topic, setTopic] = useState("");
  const [submittedTopic, setSubmittedTopic] = useState("");

  const [plan, setPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planApproved, setPlanApproved] = useState(false);
  const [research, setResearch] = useState(null);
  const [report, setReport] = useState(null);
  const [review, setReview] = useState(null);

  const [status, setStatus] = useState("");
  const [agentStatuses, setAgentStatuses] = useState({
    planner: "pending",
    researcher: "pending",
    writer: "pending",
    critic: "pending",
  });
  const [revisionCount, setRevisionCount] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const abortControllerRef = useRef(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  function handleCancel() {
    abortControllerRef.current?.abort();
  }

  async function handleGeneratePlan() {
    const cleanTopic = topic.trim();

    if (cleanTopic.length < 5) {
      setError("Please enter a topic with at least 5 characters.");
      return;
    }

    setPlanLoading(true);
    setError("");
    setPlan(null);
    setPlanApproved(false);
    setResearch(null);
    setReport(null);
    setReview(null);
    setStatus("");
    setSubmittedTopic(cleanTopic);
    setRevisionCount(0);

    setAgentStatuses({
      planner: "running",
      researcher: "pending",
      writer: "pending",
      critic: "pending",
    });

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const response = await fetch("/api/research/plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ topic: cleanTopic }),
        signal: abortController.signal,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Planning failed.");
      }

      setPlan(data.plan);
      setAgentStatuses({
        planner: "completed",
        researcher: "pending",
        writer: "pending",
        critic: "pending",
      });
      setStatus("awaiting_approval");
    } catch (err) {
      setAgentStatuses((previous) => ({
        ...previous,
        planner: "pending",
      }));

      setError(
        err.name === "AbortError"
          ? "Planning was cancelled."
          : err.message || "Planning failed."
      );
    } finally {
      abortControllerRef.current = null;
      setPlanLoading(false);
    }
  }

  function handleApprovePlan() {
    if (!plan) return;

    const cleanedQuestions = plan.researchQuestions.map((question) =>
      question.trim()
    );

    if (cleanedQuestions.some((question) => !question)) {
      setError("All research questions must contain text.");
      return;
    }

    setPlan({
      ...plan,
      researchQuestions: cleanedQuestions,
    });

    setPlanApproved(true);
    setError("");
    setStatus("plan_approved");
  }

  async function handleResearch() {
    if (!plan || !planApproved) {
      setError("Please generate and approve a research plan first.");
      return;
    }

    const cleanTopic = submittedTopic.trim();

    if (cleanTopic.length < 5) {
      setError("Please generate a valid research plan first.");
      return;
    }

    setLoading(true);
    setError("");

    setResearch(null);
    setReport(null);
    setReview(null);
    setStatus("research_started");
    setRevisionCount(0);

    setAgentStatuses({
      planner: "completed",
      researcher: "pending",
      writer: "pending",
      critic: "pending",
    });

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const response = await fetch("/api/research/stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          topic: cleanTopic,
          plan,
        }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Research workflow failed.");
      }

      if (!response.body) {
        throw new Error("Streaming response is not supported.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let buffer = "";
      let workflowCompleted = false;

      while (true) {
        const { value, done } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const messages = buffer.split("\n\n");
        buffer = messages.pop() || "";

        for (const message of messages) {
          const dataLine = message
            .split("\n")
            .find((line) => line.startsWith("data: "));

          if (!dataLine) continue;

          const event = JSON.parse(dataLine.slice(6));

          if (event.type === "progress") {
            setAgentStatuses((previous) => {
              const updated = {
                ...previous,
                [event.agent]: "completed",
              };

              let nextAgent = null;

              if (event.agent === "researcher") {
                nextAgent = "writer";
              } else if (event.agent === "writer") {
                nextAgent = "critic";
              } else if (
                event.agent === "critic" &&
                event.status === "revision_required"
              ) {
                nextAgent = "writer";
              }

              if (nextAgent) {
                updated[nextAgent] = "running";
              }

              return updated;
            });

            setStatus(event.status || "");
            setRevisionCount(event.revisionCount ?? 0);
          }

          if (event.type === "complete") {
            const result = event.result;

            if (!result || !result.plan) {
              throw new Error(
                "Workflow completed without returning a valid result."
              );
            }

            setPlan(result.plan);
            setResearch(result.research);
            setReport(result.report);
            setReview(result.review);
            setStatus(result.status);
            setRevisionCount(result.revisionCount ?? 0);

            workflowCompleted = true;
          }

          if (event.type === "error") {
            throw new Error(event.message || "Research workflow failed.");
          }
        }
      }

      if (!workflowCompleted) {
        throw new Error("The workflow stream ended before completion.");
      }
    } catch (err) {
      setAgentStatuses((previous) =>
        Object.fromEntries(
          Object.entries(previous).map(([agent, agentStatus]) => [
            agent,
            agentStatus === "running" ? "pending" : agentStatus,
          ])
        )
      );

      if (err.name === "AbortError") {
        setError("Research was cancelled.");
      } else {
        setError(err.message || "Something went wrong.");
      }
    } finally {
      abortControllerRef.current = null;
      setLoading(false);
    }
  }


  return (
    <main className="min-h-screen bg-[#0b0d14] text-white p-8">
      <div className="max-w-5xl mx-auto">

        {/* Header */}
        <h1 className="text-3xl font-bold mb-2">
          ResearchFlow AI
        </h1>

        <p className="text-gray-400 mb-8">
          Your multi-agent research assistant
        </p>

        {/* Research Input */}
        <section className="bg-[#171a25] p-6 rounded-xl">
          <label className="block mb-3 font-semibold">
            What would you like to research?
          </label>

          <textarea
            value={topic}
            onChange={(e) => {
              const newTopic = e.target.value;
              setTopic(newTopic);

              if (newTopic.trim() !== submittedTopic) {
                setPlan(null);
                setPlanApproved(false);
                setResearch(null);
                setReport(null);
                setReview(null);
                setStatus("");
                setError("");
              }
            }}
              placeholder="Enter your research topic..."
              disabled={loading || planLoading}
              className="w-full bg-[#0b0d14] border border-gray-700 rounded-lg p-4 min-h-28 outline-none"
          />

          <div className="mt-4 flex flex-wrap gap-3">
            {!planApproved && (
              <button
                onClick={handleGeneratePlan}
                disabled={loading || planLoading}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 px-6 py-3 rounded-lg"
              >
                {planLoading ? "Generating Plan..." : "Generate Research Plan"}
              </button>
            )}

            {planApproved && (
              <button
                onClick={handleResearch}
                disabled={loading || planLoading}
                className="bg-green-600 hover:bg-green-700 disabled:opacity-50 px-6 py-3 rounded-lg"
              >
                {loading ? "Research Workflow Running..." : "Start Research"}
              </button>
            )}

            {(loading || planLoading) && (
              <button
                onClick={handleCancel}
                className="bg-red-600 hover:bg-red-700 px-6 py-3 rounded-lg"
              >
                Cancel
              </button>
            )}
          </div>
        </section>

        {/* Errors */}
        {error && (
          <p className="text-red-400 mt-4">{error}</p>
        )}

        
        {/* Workflow Progress */}
        {(loading || status) && (
          <section className="mt-8 bg-[#171a25] p-6 rounded-xl">
            <h2 className="text-lg font-semibold mb-3">
              Research workflow
            </h2>

            {loading && (
              <p className="text-blue-400 animate-pulse">
                Your agents are working...
              </p>
            )}

            <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              {["planner", "researcher", "writer", "critic"].map(
                (agent) => {
                  const agentStatus = agentStatuses[agent];

                  return (
                    <div
                      key={agent}
                      className={`bg-[#0b0d14] border p-3 rounded-lg text-center ${
                        agentStatus === "completed"
                          ? "border-green-500"
                          : agentStatus === "running"
                            ? "border-blue-500"
                            : "border-gray-700"
                      }`}
                    >
                      <p className="font-medium capitalize">
                        {agent}
                      </p>

                      <p className="text-sm mt-1 text-gray-400">
                        {agentStatus === "completed"
                          ? "Completed"
                          : agentStatus === "running"
                            ? "Running..."
                            : "Waiting"}
                      </p>
                    </div>
                  );
                }
              )}
            </div>
          </section>
        )}


        {/* Research Topic */}
        {submittedTopic && (
          <p className="text-gray-400 mt-6">
            Research topic: {submittedTopic}
          </p>
        )}

        {/* Planner Output */}
        {plan && (
          <section className="mt-8 space-y-6">
            <div className="bg-[#171a25] p-6 rounded-xl">
              <h2 className="text-2xl font-bold mb-4">
                {plan.title}
              </h2>

              <h3 className="text-lg font-semibold mb-3">
                Objectives
              </h3>

              <ul className="list-disc pl-6 space-y-2 text-gray-300">
                {plan.objectives?.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="bg-[#171a25] p-6 rounded-xl">
              <h3 className="text-lg font-semibold mb-3">
                Research Questions
              </h3>

              <p className="text-sm text-gray-400 mb-4">
                Review and edit these questions before approving the plan.
              </p>

              <div className="space-y-3">
                {plan.researchQuestions?.map((question, index) => (
                  <div key={index}>
                    <label className="block text-sm text-gray-400 mb-1">
                      Question {index + 1}
                    </label>

                    <textarea
                      value={question}
                      disabled={planApproved}
                      onChange={(e) => {
                        const updatedQuestions = [...plan.researchQuestions];
                        updatedQuestions[index] = e.target.value;

                        setPlan({
                          ...plan,
                          researchQuestions: updatedQuestions,
                        });
                      }}
                      className="w-full bg-[#0b0d14] border border-gray-700 rounded-lg p-3 min-h-20 outline-none disabled:opacity-60"
                    />
                  </div>
                ))}
              </div>

              {!planApproved ? (
                <button
                  onClick={handleApprovePlan}
                  className="mt-5 bg-green-600 hover:bg-green-700 px-6 py-3 rounded-lg"
                >
                  Approve Research Plan
                </button>
              ) : (
                <p className="mt-5 text-green-400 font-semibold">
                  Research plan approved.
                </p>
              )}
            </div>

            <div className="bg-[#171a25] p-6 rounded-xl">
              <h3 className="text-lg font-semibold mb-3">
                Research Tasks
              </h3>

              <ul className="list-disc pl-6 space-y-2 text-gray-300">
                {plan.tasks?.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* Research Sources */}
        {research && (
          <section className="mt-8 bg-[#171a25] p-6 rounded-xl">

            {/* Partial Research Warning */}
            {research.failedQuestions?.length > 0 && (
              <div className="mb-6 border border-yellow-600/50 bg-yellow-900/20 p-4 rounded-lg">
                <h3 className="text-yellow-400 font-semibold mb-2">
                  Partial Research Completed
                </h3>

                <p className="text-gray-300 text-sm mb-3">
                  Some research searches could not be completed.
                  The report may not cover these questions fully.
                </p>

                <ul className="list-disc pl-6 space-y-2 text-gray-300 text-sm">
                  {research.failedQuestions.map((item, index) => (
                    <li key={index}>{item.question}</li>
                  ))}
                </ul>
              </div>
            )}

            <h2 className="text-xl font-bold mb-3">
              Research Sources
            </h2>

            <p className="text-gray-400 mb-4">
              {research.totalSources} unique sources collected
            </p>

            <div className="space-y-4">
              {research.sources?.map((source, index) => (
                <div
                  key={source.url || index}
                  className="border-b border-gray-700 pb-3"
                >
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-400 hover:underline font-medium"
                  >
                    {source.title}
                  </a>

                  <p className="text-sm text-gray-400 mt-1">
                    Source type: {source.sourceType || "General"}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}


        {/* Generated Report */}
        {report && (
          <section className="mt-8 space-y-6">
            <div className="bg-[#171a25] p-6 rounded-xl">
              <h2 className="text-2xl font-bold mb-4">
                {report.title}
              </h2>

              <h3 className="text-lg font-semibold mb-2">
                Executive Summary
              </h3>

              <p className="text-gray-300 leading-7">
                {report.executiveSummary}
              </p>
            </div>

            {report.sections?.map((section, index) => (
              <div
                key={index}
                className="bg-[#171a25] p-6 rounded-xl"
              >
                <h3 className="text-lg font-semibold mb-3">
                  {section.heading}
                </h3>

                <p className="text-gray-300 leading-7 whitespace-pre-line">
                  {section.content}
                </p>

                {section.sourceUrls?.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-sm font-semibold text-gray-400 mb-2">
                      References
                    </h4>

                    <ul className="list-disc pl-6 space-y-1">
                      {section.sourceUrls.map((url, index) => (
                        <li key={url + index}>
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:underline break-all"
                          >
                            {url}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}

            <div className="bg-[#171a25] p-6 rounded-xl">
              <h3 className="text-lg font-semibold mb-3">
                Limitations
              </h3>

              <ul className="list-disc pl-6 space-y-2 text-gray-300">
                {report.limitations?.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>

              <h3 className="text-lg font-semibold mt-6 mb-3">
                Conclusion
              </h3>

              <p className="text-gray-300 leading-7">
                {report.conclusion}
              </p>
            </div>
          </section>
        )}

        {/* Critic Review */}
        {review && (
          <section className="mt-8 bg-[#171a25] p-6 rounded-xl">
            <h2 className="text-xl font-bold mb-4">
              Critic Review
            </h2>

            <p className="text-2xl font-bold mb-2">
              {review.score}/10
            </p>

            <p className={review.approved ? "text-green-400" : "text-yellow-400"}>
              {review.approved ? "Report approved" : "Report not approved"}
            </p>

            <p className="text-gray-300 mt-3">
              {review.summary}
            </p>

            <h3 className="font-semibold mt-5 mb-2">
              Issues identified
            </h3>

            {review.issues?.length > 0 ? (
              <ul className="list-disc pl-6 space-y-2 text-gray-300">
                {review.issues.map((issue, index) => (
                  <li key={index}>
                    <strong>{issue.category}</strong>: {issue.description}
                    <span className="text-gray-500">
                      {" "}({issue.severity})
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-400">
                No issues identified.
              </p>
            )}

            <h3 className="font-semibold mt-5 mb-2">
              Strengths
            </h3>

            <ul className="list-disc pl-6 space-y-2 text-gray-300">
              {review.strengths?.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>

            <p className="text-gray-400 mt-5">
              Revisions performed: {revisionCount}
            </p>
          </section>
        )}

        {/* Final Workflow Status */}
        {status && (
          <section className="mt-8 bg-[#171a25] p-6 rounded-xl">
            <h2 className="text-lg font-semibold mb-2">
              Workflow Status
            </h2>

            <p className="text-blue-400">
              {status.replaceAll("_", " ")}
            </p>
          </section>
        )}

      </div>
    </main>
  );
}
