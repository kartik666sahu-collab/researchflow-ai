import { ChatGoogle } from "@langchain/google/node";

export function createModel({
  temperature = 0.2,
  maxOutputTokens,
} = {}) {
  return new ChatGoogle({
    model: process.env.GEMINI_MODEL || "gemini-helium",
    temperature,
    ...(maxOutputTokens !== undefined && { maxOutputTokens }),
  });
}
