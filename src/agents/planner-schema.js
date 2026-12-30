import { z } from "zod";

export const ResearchPlanSchema = z.object({
  title: z.string().trim().min(1).max(150),

  objectives: z
    .array(z.string().trim().min(1).max(300))
    .min(1)
    .max(5),

  researchQuestions: z
    .array(z.string().trim().min(1).max(300))
    .min(1)
    .max(5),

  tasks: z
    .array(z.string().trim().min(1).max(300))
    .min(1)
    .max(10),
});
