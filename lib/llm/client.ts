import OpenAI from "openai";

let _client: OpenAI | null = null;

export function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is required to use LLM features");

  if (_client) return _client;
  _client = new OpenAI({ apiKey });
  return _client;
}

export function getOpenAIModel() {
  return process.env.OPENAI_MODEL ?? "gpt-4o-mini";
}

