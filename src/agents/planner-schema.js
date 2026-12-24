import { z } from "zod";

export const ResearchPlanSchema = z.object({
  title: z.string().trim().min(1),

  objectives: z.array(z.string().trim().min(1)).min(1),

  researchQuestions: z
    .array(z.string().trim().min(1))
    .min(1)
    .max(5),

  tasks: z.array(z.string().trim().min(1)).min(1),
});