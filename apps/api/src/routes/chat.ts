import { Router } from "express";
import { v4 as uuid } from "uuid";
import { z } from "zod";
import { db } from "../db/client.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import { answerQuestion } from "../rag/answer.js";
import type { Citation } from "../types.js";

const askSchema = z.object({
  question: z.string().trim().min(1).max(4000),
  conversationId: z.string().uuid().nullish(),
  documentIds: z.array(z.string().uuid()).nullish(),
});

const docsSchema = z.object({
  documentIds: z.array(z.string().uuid()),
});

type ConversationRow = {
  id: string;
  title: string;
  document_ids: string | null;
  created_at: string;
  updated_at: string;
};

function parseDocumentIds(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

function serializeConversation(row: ConversationRow) {
  return {
    id: row.id,
    title: row.title,
    documentIds: parseDocumentIds(row.document_ids),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function ownedDocumentIds(userId: string, documentIds: string[]): string[] {
  if (documentIds.length === 0) return [];
  const placeholders = documentIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT id FROM documents
       WHERE user_id = ? AND id IN (${placeholders})`,
    )
    .all(userId, ...documentIds) as { id: string }[];
  const allowed = new Set(rows.map((row) => row.id));
  return documentIds.filter((id) => allowed.has(id));
}

export const chatRouter = Router();
chatRouter.use(requireAuth);

chatRouter.get("/conversations", (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT id, title, document_ids, created_at, updated_at
       FROM conversations
       WHERE user_id = ?
       ORDER BY updated_at DESC`,
    )
    .all(req.user!.id) as ConversationRow[];
  res.json({ conversations: rows.map(serializeConversation) });
});

chatRouter.get("/conversations/:id", (req: AuthedRequest, res) => {
  const conversation = db
    .prepare(
      `SELECT id, title, document_ids, created_at, updated_at
       FROM conversations WHERE id = ? AND user_id = ?`,
    )
    .get(req.params.id, req.user!.id) as ConversationRow | undefined;
  if (!conversation) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const messages = db
    .prepare(
      `SELECT id, role, content, citations, created_at
       FROM messages
       WHERE conversation_id = ? AND user_id = ?
       ORDER BY created_at ASC`,
    )
    .all(req.params.id, req.user!.id)
    .map((row) => {
      const message = row as {
        id: string;
        role: string;
        content: string;
        citations: string | null;
        created_at: string;
      };
      return {
        ...message,
        citations: message.citations
          ? (JSON.parse(message.citations) as Citation[])
          : null,
      };
    });

  res.json({
    conversation: serializeConversation(conversation),
    messages,
  });
});

chatRouter.patch("/conversations/:id/documents", (req: AuthedRequest, res) => {
  const parsed = docsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "documentIds must be an array of ids" });
    return;
  }

  const existing = db
    .prepare(`SELECT id FROM conversations WHERE id = ? AND user_id = ?`)
    .get(req.params.id, req.user!.id);
  if (!existing) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const documentIds = ownedDocumentIds(req.user!.id, parsed.data.documentIds);
  db.prepare(
    `UPDATE conversations
     SET document_ids = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`,
  ).run(JSON.stringify(documentIds), req.params.id, req.user!.id);

  res.json({ documentIds });
});

chatRouter.post("/ask", async (req: AuthedRequest, res) => {
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    res.status(400).json({
      error: issue?.path?.[0]
        ? `Invalid ${String(issue.path[0])}: ${issue.message}`
        : "Invalid request",
    });
    return;
  }

  const userId = req.user!.id;
  let conversationId = parsed.data.conversationId ?? undefined;
  const documentIds = ownedDocumentIds(
    userId,
    parsed.data.documentIds ?? [],
  );

  if (conversationId) {
    const existing = db
      .prepare(`SELECT id FROM conversations WHERE id = ? AND user_id = ?`)
      .get(conversationId, userId);
    if (!existing) {
      res.status(404).json({ error: "Conversation not found" });
      return;
    }
    db.prepare(
      `UPDATE conversations
       SET document_ids = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(JSON.stringify(documentIds), conversationId);
  } else {
    conversationId = uuid();
    const title =
      parsed.data.question.length > 60
        ? `${parsed.data.question.slice(0, 57)}...`
        : parsed.data.question;
    db.prepare(
      `INSERT INTO conversations (id, user_id, title, document_ids)
       VALUES (?, ?, ?, ?)`,
    ).run(conversationId, userId, title, JSON.stringify(documentIds));
  }

  const userMessageId = uuid();
  db.prepare(
    `INSERT INTO messages (id, conversation_id, user_id, role, content)
     VALUES (?, ?, ?, 'user', ?)`,
  ).run(userMessageId, conversationId, userId, parsed.data.question);

  try {
    const { answer, citations } = await answerQuestion({
      userId,
      question: parsed.data.question,
      documentIds,
    });

    const assistantMessageId = uuid();
    db.prepare(
      `INSERT INTO messages (id, conversation_id, user_id, role, content, citations)
       VALUES (?, ?, ?, 'assistant', ?, ?)`,
    ).run(
      assistantMessageId,
      conversationId,
      userId,
      answer,
      JSON.stringify(citations),
    );

    db.prepare(
      `UPDATE conversations SET updated_at = datetime('now') WHERE id = ?`,
    ).run(conversationId);

    res.json({
      conversationId,
      documentIds,
      userMessage: {
        id: userMessageId,
        role: "user",
        content: parsed.data.question,
      },
      assistantMessage: {
        id: assistantMessageId,
        role: "assistant",
        content: answer,
        citations,
      },
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "Chat failed",
    });
  }
});

chatRouter.delete("/conversations/:id", (req: AuthedRequest, res) => {
  const result = db
    .prepare(`DELETE FROM conversations WHERE id = ? AND user_id = ?`)
    .run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }
  res.status(204).send();
});
