import { config } from "../config.js";
import { requireGemini } from "./gemini.js";

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const genAI = requireGemini();
  const model = genAI.getGenerativeModel({ model: config.embeddingModel });

  // Gemini embed API is one text per call; batch sequentially in small groups.
  const vectors: number[][] = [];
  for (const text of texts) {
    const result = await model.embedContent(text);
    const values = result.embedding.values;
    if (!values?.length) {
      throw new Error("Embedding API returned an empty vector");
    }
    vectors.push(values);
  }
  return vectors;
}

export async function embedQuery(query: string): Promise<number[]> {
  const [vector] = await embedTexts([query]);
  return vector;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
