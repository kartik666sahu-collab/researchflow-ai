# ResearchFlow AI

An AI-powered multi-agent research assistant that transforms a research topic into a structured, evidence-backed report.

Built with **Next.js, React, JavaScript, LangGraph.js, and Google Gemini**, ResearchFlow AI uses specialized AI agents to plan research, gather web sources, generate reports, and evaluate the final output through an iterative review process.

## Features

- **Human-Approved Research Planning:** Generates a structured research plan that users can review and edit before approving.
- **Planner Agent:** Breaks research topics into focused questions, objectives, and actionable research tasks.
- **Researcher Agent:** Searches the web using Tavily and collects relevant sources.
- **Writer Agent:** Generates structured research reports based on collected evidence.
- **Critic Agent:** Evaluates reports for unsupported claims, citation problems, contradictions, and evidence quality.
- **Iterative Revision:** Sends reports requiring improvement back to the Writer, with a maximum of two revisions.
- **Real-time Progress:** Streams agent activity and workflow updates to the frontend using Server-Sent Events (SSE).
- **Structured Outputs:** Uses Zod schemas to validate AI-generated plans and agent responses.
- **Input Validation:** Enforces limits on research plan fields, including title length, question count, and task count.
- **Error Handling:** Includes retry policies, cooperative cancellation, workflow timeout handling, and agent-level error reporting.
- **Workflow Cancellation:** Propagates AbortSignals through LangGraph, agents, Gemini model calls, and Tavily search requests.
- **Source Classification:** Categorizes collected sources as official, academic, or general using URL-based heuristics.
- **Partial Research Handling:** Records failed searches, passes unanswered questions to the Writer, and highlights research limitations in the frontend.
- **Agent-Specific Model Configuration:** Configures independent Gemini temperature and maximum output-token limits for each agent.

## How It Works

ResearchFlow AI separates research planning from the main multi-agent execution workflow.

1. **User Input:** The user submits a research topic.
2. **Plan Generation:** The Planner Agent generates a structured plan containing a title, objectives, research questions, and tasks.
3. **Human Review:** The user can review and edit the generated research questions.
4. **Plan Approval:** The user approves the plan before starting the research workflow.
5. **Research:** The Researcher Agent searches the web and gathers relevant sources.
6. **Writing:** The Writer Agent generates a structured report using the collected research.
7. **Review:** The Critic Agent evaluates the report's factual support, citations, consistency, and evidence quality.
8. **Revision:** If improvements are required, the report returns to the Writer Agent with the Critic's feedback.
9. **Completion:** The workflow ends when the report is approved or the maximum revision limit is reached.

## Architecture

The application separates the user interface, API layer, planning stage, agent workflow, and external services.

### Research planning and approval

```text
User
 |
 v
Next.js Frontend
 |
 v
/api/research/plan
 |
 v
Planner Agent
 |
 v
Structured Research Plan
 |
 v
User Reviews and Edits
 |
 v
User Approval
 |
 v
/api/research/stream
```

### Main research workflow

```text
Approved Research Plan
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
 +----------+----------+
 |                     |
 v                     v
Approved             Needs Work
 |                     |
 v                     v
End                 Writer Agent
                       |
                       v
                   Critic Agent

Maximum revisions: 2
```

The frontend receives workflow updates through an SSE streaming endpoint.

**Approval implementation note:** The current implementation enforces approval in the frontend. The streaming API validates the supplied research plan but does not independently verify that the user clicked the approval button.

### Agent Model Configuration

Each agent uses an independently configured Gemini model instance.

| Agent | Temperature | Maximum Output Tokens |
|---|---:|---:|
| Planner | 0.2 | 2,048 |
| Writer | 0.2 | 4,096 |
| Critic | 0.1 | 2,048 |

These limits control the maximum generated output per agent invocation.
They are not per-run token budgets.

### API Rate Limiting

The API currently uses an in-memory, fixed-window rate limiter.

| Endpoint | Limit |
|---|---:|
| `/api/research/plan` | 5 requests per minute |
| `/api/research/stream` | 2 requests per 10 minutes |

Limits are global per running server instance, not per user or IP address.

Because Cloud Run can run multiple instances and restart them, these limits are not shared across instances and reset when an instance restarts. A shared rate-limit store is required for reliable distributed enforcement.

## Tech Stack

| Technology | Purpose |
|---|---|
| Next.js | Full-stack application framework |
| React | Frontend interface |
| JavaScript | Application logic |
| LangGraph.js | Multi-agent workflow orchestration |
| Google Gemini | LLM-powered agents |
| Tavily | Web search and source discovery |
| Zod | Structured output and input validation |
| Server-Sent Events | Real-time workflow streaming |
| Tailwind CSS | UI styling |

## Project Structure

```text
researchflow-ai/
├── src/
│   ├── agents/
│   │   ├── planner.js
│   │   ├── planner-schema.js
│   │   ├── planner-test.js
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
│   │   │       ├── plan/
│   │   │       │   └── route.js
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
GEMINI_MODEL=gemini-helium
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

Open http://localhost:3000 in your browser.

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
| Planner Schema | Valid plans, empty fields, oversized fields, and maximum item counts |

Run all tests:

```bash
npm test
```

Run ESLint:

```bash
npm run lint
```

Run the production build:

```bash
npm run build
```

## API Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/research` | POST | Standard research workflow API |
| `/api/research/plan` | POST | Generates a structured research plan |
| `/api/research/stream` | POST | Executes the research workflow while streaming progress updates through SSE |

### Research Plan Validation

The shared Zod schema validates research plans before they are accepted.

| Field | Validation |
|---|---|
| Title | 1–150 characters |
| Objectives | 1–5 items, maximum 300 characters each |
| Research questions | 1–5 items, maximum 300 characters each |
| Tasks | 1–10 items, maximum 300 characters each |

The streaming endpoint also validates the research topic, requiring between 5 and 500 characters.

## Engineering Considerations

The project explores several practical challenges involved in building multi-agent applications:

- **Human-in-the-Loop:** Separates planning from execution and allows users to review research questions before proceeding.
- **State Management:** LangGraph maintains shared workflow state across specialized agents.
- **Conditional Routing:** Critic feedback determines whether the workflow finishes or returns to the Writer.
- **Retry Policies:** Transient errors can be retried using a configurable backoff strategy.
- **Output Validation:** Zod schemas enforce structured agent responses and validate incoming research plans.
- **Timeout and Cancellation:** Enforces a 10-minute workflow timeout and propagates AbortSignals through LangGraph nodes and supported provider operations.
- **Client Disconnect Handling:** Aborts workflow execution when the streaming client cancels its connection.
- **Cancellation-Aware Retries:** Prevents intentional cancellation and timeout errors from triggering retry attempts.
- **Streaming:** SSE allows the frontend to display workflow progress without waiting for the entire report.

## Current Limitations

- Human approval is currently enforced in the frontend rather than independently verified by the server.
- Public deployment is pending.
- API rate limiting and per-run token budgets are not yet implemented.
- Evaluation against a baseline LLM workflow is planned.
- Source classification is heuristic and does not independently establish source credibility.
- Cancellation is cooperative. External providers may not be able to undo requests or processing already completed before cancellation.

## Future Improvements

- Server-enforced human approval using LangGraph interrupts and checkpointing.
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
