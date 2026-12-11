import type { Citation } from "../types.js";
import { generateWithFallback } from "./gemini.js";
import { loadChunkContents, retrieveRelevantChunks } from "./retrieve.js";

const SYSTEM_INSTRUCTION = `You answer questions using ONLY the provided document excerpts.
Rules:
- If the excerpts do not contain enough information, say so clearly. Do not invent facts.
- Prefer precise, decision-useful answers over fluff.
- Cite sources inline using bracket numbers like [1], [2] that match the excerpt labels.
- Never claim access to documents outside the excerpts.`;

function extractiveFallback(
  question: string,
  citations: Citation[],
  contents: Map<string, string>,
): string {
  const blocks = citations.map((citation, index) => {
    const body = contents.get(citation.chunkId) ?? citation.excerpt;
    return `[${index + 1}] ${citation.documentTitle}\n${body}`;
  });

  return [
    `Gemini is busy right now, so here is a grounded extractive answer for: "${question}"`,
    "",
    "Most relevant passages from your documents:",
    "",
    ...blocks,
    "",
    "Retry Ask in a moment for a synthesized answer.",
  ].join("\n");
}

export async function answerQuestion(params: {
  userId: string;
  question: string;
  documentIds?: string[];
}): Promise<{ answer: string; citations: Citation[] }> {
  const citations = await retrieveRelevantChunks(
    params.userId,
    params.question,
    params.documentIds,
  );

  if (citations.length === 0) {
    return {
      answer:
        "I couldn't find anything relevant in your uploaded documents for that question. Try rephrasing, or upload a document that covers this topic.",
      citations: [],
    };
  }

  const contents = loadChunkContents(citations.map((c) => c.chunkId));
  const contextBlocks = citations
    .map((citation, index) => {
      const body = contents.get(citation.chunkId) ?? citation.excerpt;
      return `[${index + 1}] Document: "${citation.documentTitle}" (chunk ${citation.chunkIndex + 1})\n${body}`;
    })
    .join("\n\n");

  try {
    const answer = await generateWithFallback({
      systemInstruction: SYSTEM_INSTRUCTION,
      prompt: `Excerpts:\n\n${contextBlocks}\n\nQuestion: ${params.question}`,
    });
    return { answer, citations };
  } catch (error) {
    console.warn("Gemini chat failed; using extractive fallback", error);
    return {
      answer: extractiveFallback(params.question, citations, contents),
      citations,
    };
  }
}
