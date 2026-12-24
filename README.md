# ResearchFlow AI

An AI-powered multi-agent research assistant that transforms a research topic into a structured, evidence-backed report.

Built with **Next.js, React, JavaScript, LangGraph.js, and Google Gemini**, ResearchFlow AI uses specialized AI agents to plan research, gather web sources, generate reports, and evaluate the final output through an iterative review process.

## Features

- **Planner Agent:** Breaks a research topic into focused research questions and objectives.
- **Researcher Agent:** Searches the web using Tavily and collects relevant sources.
- **Writer Agent:** Generates structured research reports based on the collected evidence.
- **Critic Agent:** Evaluates reports for unsupported claims, citation problems, contradictions, and evidence quality.
- **Iterative Revision:** Sends reports requiring improvement back to the Writer, with a maximum of two revisions.
- **Real-time Progress:** Streams agent activity and workflow updates to the frontend using Server-Sent Events (SSE).
- **Structured Outputs:** Uses Zod schemas to validate AI-generated data.
- **Error Handling:** Includes retry policies, cooperative cancellation, workflow timeout handling, and agent-level error reporting.
- **Workflow Cancellation:** Propagates AbortSignals through LangGraph, agents, Gemini model calls, and Tavily search requests. Cancels active workflow operations on timeout or client disconnect.
- **Source Classification:** Categorizes collected sources as official, academic, or general using URL-based heuristics.
- **Partial Research Handling:** Records failed searches, passes unanswered questions to the Writer, and highlights research limitations in the frontend.

## How It Works

ResearchFlow AI uses a multi-agent workflow orchestrated by LangGraph.js.

1. **User Input:** The user submits a research topic.
2. **Planning:** The Planner Agent generates focused research questions.
3. **Research:** The Researcher Agent searches the web and gathers relevant sources.
4. **Writing:** The Writer Agent generates a structured report using the collected research.
5. **Review:** The Critic Agent evaluates the report's factual support, citations, consistency, and evidence quality.
6. **Revision:** If improvements are required, the report returns to the Writer Agent with the Critic's feedback.
7. **Completion:** The workflow ends when the report is approved or the maximum revision limit is reached.

## Architecture

The application separates the user interface, API layer, agent logic, and external services.

```text
                  User
                   |
                   v
             Next.js Frontend
                   |
                   v
             Research API
                   |
                   v
             LangGraph Workflow
                   |
                   v
              Planner Agent
                   |
                   v
             Researcher Agent
                   |
                   v
              Writer Agent
                   |
                   v
              Critic Agent
                   |
             +-----+-----+
             |           |
          Approved    Needs Work
             |           |
             v           v
           End       Writer Agent
                         |
                         v
                       Critic

             Maximum revisions: 2
```

The frontend receives workflow updates through an SSE streaming endpoint.

## Tech Stack

| Technology | Purpose |
|---|---|
| Next.js | Full-stack application framework |
| React | Frontend interface |
| JavaScript | Application logic |
| LangGraph.js | Multi-agent workflow orchestration |
| Google Gemini | LLM-powered agents |
| Tavily | Web search and source discovery |
| Zod | Structured output validation |
| Server-Sent Events | Real-time workflow streaming |
| Tailwind CSS | UI styling |

## Project Structure

```text
researchflow-ai/
├── src/
│   ├── agents/
│   │   ├── planner.js
│   │   ├── researcher.js
│   │   ├── writer.js
│   │   ├── critic.js
│   │   ├── research-graph.js
│   │   ├── research-state.js
│   │   ├── retry-policy.js
│   │   ├── revision-context.js
│   │   ├── workflow-routing.js
│   │   ├── workflow-timeout.js
│   │   └── with-agent-error.js
│   │
│   ├── app/
│   │   ├── api/
│   │   │   └── research/
│   │   │       ├── route.js
│   │   │       └── stream/
│   │   │           └── route.js
│   │   └── page.js
│   │
│   └── lib/
│       ├── model.js
│       └── search.js
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

*The structure above highlights the main application files and omits configuration and test files for readability.*

## Getting Started

### Prerequisites

Before running the project, make sure you have:

- Node.js installed.
- npm installed.
- A Google AI Studio API key.
- A Tavily API key.

### 1. Clone the Repository

```bash
git clone https://github.com/kartik666sahu-collab/researchflow-ai.git

cd researchflow-ai
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy the example environment file:

```bash
cp .env.example .env.local
```

Open `.env.local` and add your API credentials:

```env
GOOGLE_API_KEY=your_google_api_key
TAVILY_API_KEY=your_tavily_api_key
GEMINI_MODEL=gemini-4-hydrogen
```

| Variable | Description |
|---|---|
| `GOOGLE_API_KEY` | Google AI Studio API key used for Gemini |
| `TAVILY_API_KEY` | Tavily API key used for web searches |
| `GEMINI_MODEL` | Gemini model identifier used by the agents |

Keep your actual API credentials private. Never commit `.env.local` to GitHub.

### 4. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Create a Production Build

```bash
npm run build
```

To run the production build locally:

```bash
npm run start
```

## Testing

The project includes tests for workflow components, agent reliability, input validation, and error-handling behavior.

| Test | What it checks |
|---|---|
| Researcher | Search success, partial failures, source deduplication, cancellation, and failure handling |
| Writer | Input validation, source validation, failed-question prompt handling, and cancellation signal forwarding |
| Critic | Cancellation signal forwarding to the model |
| Retry Policy | Retry behavior, cancellation exclusions, and error propagation |
| Revision Context | Generation of revision context for the Writer |
| Workflow Routing | Conditional routing after Critic review |
| Workflow Cancellation | LangGraph cancellation signal propagation and execution termination |
| Workflow Timeout | Timeout behavior and cancellation signal abortion |

Run the tests individually:

```bash
npx tsx src/agents/researcher-test.js

npx tsx src/agents/writer-test.js

npx tsx src/agents/retry-test.js

npx tsx src/agents/revision-context-test.js

npx tsx src/agents/workflow-routing-test.js

npx tsx src/agents/workflow-timeout-test.js

npx tsx src/agents/critic-test.js

npx tsx src/agents/workflow-cancellation-test.js
```

Run all tests:

```bash
npm test
```

Run the production build:

```bash
npm run build
```

Run ESLint:

```bash
npm run lint
```

## API Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/research` | POST | Runs the research workflow through the standard API |
| `/api/research/stream` | POST | Runs the workflow while streaming progress updates through SSE |

The application validates incoming research topics before starting the workflow.

## Engineering Considerations

The project explores several practical challenges involved in building multi-agent applications:

- **State Management:** LangGraph maintains shared workflow state across specialized agents.
- **Conditional Routing:** Critic feedback determines whether the workflow finishes or returns to the Writer.
- **Retry Policies:** Transient errors can be retried using a configurable backoff strategy.
- **Output Validation:** Zod schemas help enforce structured agent responses.
- **Timeout and Cancellation:** Enforces a 10-minute workflow timeout and propagates AbortSignals through LangGraph nodes and supported provider operations.
- **Client Disconnect Handling:** Aborts workflow execution when the streaming client cancels its connection.
- **Cancellation-Aware Retries:** Prevents intentional cancellation and timeout errors from triggering retry attempts.
- **Streaming:** SSE allows the frontend to display workflow progress without waiting for the entire report.

## Current Limitations

- Human approval and editable research plans are not implemented.
- Public deployment is pending.
- API rate limiting and per-run token budgets are not yet implemented.
- Evaluation against a baseline LLM workflow is planned.
- Source classification is heuristic and does not independently establish source credibility.
- Cancellation is cooperative. External providers may not be able to undo requests or processing already completed before cancellation.

## Future Improvements

- Human-in-the-loop research planning and approval.
- API rate limiting and usage controls.
- Improved explanations of agent decisions and research progress.
- Automated evaluation of report quality and citation accuracy.
- Better source verification and citation validation.
- Production deployment and monitoring.

## Author

**Kartik Sahu**

GitHub: [kartik666sahu-collab](https://github.com/kartik666sahu-collab)

---

Built as a portfolio project to explore multi-agent systems, LLM orchestration, workflow reliability, and evidence-based AI research.
