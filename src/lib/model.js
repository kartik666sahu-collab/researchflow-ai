import { ChatGoogle } from "@langchain/google/node";

const model = new ChatGoogle({
  model: process.env.GEMINI_MODEL || "gemini-4-hydrogen",
  temperature: 0.2,
});

export default model;
