import { db } from "../db/client.js";
import { config } from "../config.js";
import type { Citation } from "../types.js";
import { cosineSimilarity, embedQuery } from "./embeddings.js";

type ChunkRow = {
  id: string;
  document_id: string;
  chunk_index: number;
  content: string;
  page_hint: number | null;
  embedding: string;
  title: string;
};

export async function retrieveRelevantChunks(
  userId: string,
  question: string,
  documentIds?: string[],
): Promise<Citation[]> {
  // Explicit empty scope means "no documents selected" — do not fall back to all docs.
  if (documentIds && documentIds.length === 0) {
    return [];
  }

  const queryEmbedding = await embedQuery(question);

  let sql = `
    SELECT c.id, c.document_id, c.chunk_index, c.content, c.page_hint, c.embedding, d.title
    FROM chunks c
    JOIN documents d ON d.id = c.document_id
    WHERE c.user_id = ? AND d.status = 'ready' AND c.version = d.version
  `;
  const params: string[] = [userId];

  if (documentIds && documentIds.length > 0) {
    sql += ` AND c.document_id IN (${documentIds.map(() => "?").join(",")})`;
    params.push(...documentIds);
  }

  const rows = db.prepare(sql).all(...params) as ChunkRow[];

  const scored = rows
    .map((row) => {
      const embedding = JSON.parse(row.embedding) as number[];
      const score = cosineSimilarity(queryEmbedding, embedding);
      return {
        documentId: row.document_id,
        documentTitle: row.title,
        chunkId: row.id,
        chunkIndex: row.chunk_index,
        excerpt: row.content.slice(0, 500),
        score,
        pageHint: row.page_hint,
        content: row.content,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, config.topK)
    .filter((row) => row.score > 0.15);

  return scored.map(({ content: _content, ...citation }) => citation);
}

export function loadChunkContents(chunkIds: string[]): Map<string, string> {
  if (chunkIds.length === 0) return new Map();
  const placeholders = chunkIds.map(() => "?").join(",");
  const rows = db
    .prepare(`SELECT id, content FROM chunks WHERE id IN (${placeholders})`)
    .all(...chunkIds) as { id: string; content: string }[];
  return new Map(rows.map((row) => [row.id, row.content]));
}
