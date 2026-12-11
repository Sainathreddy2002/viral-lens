import { GoogleGenerativeAI } from "@google/generative-ai";
import { config } from "../config.js";

let client: GoogleGenerativeAI | null = null;

/** Prefer lighter free-tier models first; 3.8 often 503s under load. */
export const CHAT_MODEL_FALLBACKS = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-2.5-flash-lite",
  "gemini-3.8-flash",
] as const;

export function requireGemini(): GoogleGenerativeAI {
  if (!config.geminiApiKey) {
    throw new Error(
      "GEMINI_API_KEY is required. Get a free key at https://aistudio.google.com/apikey (no paid OpenAI needed).",
    );
  }
  if (!client) client = new GoogleGenerativeAI(config.geminiApiKey);
  return client;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("[503") ||
    message.includes("[429") ||
    message.includes("high demand") ||
    message.includes("Resource exhausted") ||
    message.includes("try again later")
  );
}

function isMissingModel(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("[404") ||
    message.includes("no longer available") ||
    message.includes("is not found")
  );
}

export async function generateWithFallback(params: {
  systemInstruction: string;
  prompt: string;
}): Promise<string> {
  const preferred = config.chatModel;
  const models = [
    preferred,
    ...CHAT_MODEL_FALLBACKS.filter((model) => model !== preferred),
  ];

  let lastError: unknown;

  for (const modelName of models) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const model = requireGemini().getGenerativeModel({
          model: modelName,
          systemInstruction: params.systemInstruction,
        });
        const result = await model.generateContent(params.prompt);
        const text = result.response.text().trim();
        if (text) return text;
        throw new Error(`Empty response from ${modelName}`);
      } catch (error) {
        lastError = error;
        if (isMissingModel(error)) break;
        if (isRetryable(error) && attempt < 2) {
          await sleep(400 * 2 ** attempt);
          continue;
        }
        if (isRetryable(error)) break;
        throw error;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini chat models failed");
}
