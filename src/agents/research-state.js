
import { Annotation } from "@langchain/langgraph";

export const ResearchState = Annotation.Root({
  topic: Annotation({
    reducer: (_, next) => next,
    default: () => "",
  }),

  plan: Annotation({
    reducer: (_, next) => next,
    default: () => null,
  }),

  research: Annotation({
    reducer: (_, next) => next,
    default: () => null,
  }),

  report: Annotation({
    reducer: (_, next) => next,
    default: () => null,
  }),

  review: Annotation({
    reducer: (_, next) => next,
    default: () => null,
  }),

  revisionCount: Annotation({
    reducer: (_, next) => next,
    default: () => 0,
  }),

  status: Annotation({
    reducer: (_, next) => next,
    default: () => "pending",
  }),

  error: Annotation({
    reducer: (_, next) => next,
    default: () => null,
  }),
});
