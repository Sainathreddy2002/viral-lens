import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { v4 as uuid } from "uuid";
import { config } from "../config.js";
import { db, withTransaction } from "../db/client.js";
import { chunkText } from "../rag/chunk.js";
import { embedTexts } from "../rag/embeddings.js";
import { extractText } from "../rag/parse.js";
import type { DocumentRow } from "../types.js";

fs.mkdirSync(config.uploadDir, { recursive: true });

function titleFromFilename(filename: string): string {
  return filename.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || filename;
}

export function listDocuments(userId: string): DocumentRow[] {
  return db
    .prepare(
      `SELECT * FROM documents WHERE user_id = ? ORDER BY updated_at DESC`,
    )
    .all(userId) as DocumentRow[];
}

export function getDocument(userId: string, documentId: string): DocumentRow | null {
  return (
    (db
      .prepare(`SELECT * FROM documents WHERE id = ? AND user_id = ?`)
      .get(documentId, userId) as DocumentRow | undefined) ?? null
  );
}

export async function createDocument(params: {
  userId: string;
  originalFilename: string;
  mimeType: string;
  tempPath: string;
  byteSize: number;
}): Promise<DocumentRow> {
  const id = uuid();
  const ext = path.extname(params.originalFilename) || "";
  const storagePath = path.join(config.uploadDir, params.userId, `${id}${ext}`);
  await fsp.mkdir(path.dirname(storagePath), { recursive: true });
  await fsp.rename(params.tempPath, storagePath);

  const title = titleFromFilename(params.originalFilename);
  db.prepare(
    `INSERT INTO documents
      (id, user_id, title, original_filename, mime_type, storage_path, version, status, byte_size)
     VALUES (?, ?, ?, ?, ?, ?, 1, 'processing', ?)`,
  ).run(
    id,
    params.userId,
    title,
    params.originalFilename,
    params.mimeType,
    storagePath,
    params.byteSize,
  );

  void indexDocument(id).catch((err) => {
    console.error(`Indexing failed for ${id}`, err);
  });

  return getDocument(params.userId, id)!;
}

/** Replace content of an existing logical document with a newer file (bumps version). */
export async function replaceDocument(params: {
  userId: string;
  documentId: string;
  originalFilename: string;
  mimeType: string;
  tempPath: string;
  byteSize: number;
}): Promise<DocumentRow> {
  const existing = getDocument(params.userId, params.documentId);
  if (!existing) throw new Error("Document not found");

  const ext = path.extname(params.originalFilename) || "";
  const storagePath = path.join(
    config.uploadDir,
    params.userId,
    `${existing.id}-v${existing.version + 1}${ext}`,
  );
  await fsp.mkdir(path.dirname(storagePath), { recursive: true });
  await fsp.rename(params.tempPath, storagePath);

  try {
    await fsp.unlink(existing.storage_path);
  } catch {
    // old file may already be gone
  }

  const nextVersion = existing.version + 1;
  const title = titleFromFilename(params.originalFilename);

  db.prepare(
    `UPDATE documents
     SET title = ?, original_filename = ?, mime_type = ?, storage_path = ?,
         version = ?, status = 'processing', error_message = NULL,
         byte_size = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`,
  ).run(
    title,
    params.originalFilename,
    params.mimeType,
    storagePath,
    nextVersion,
    params.byteSize,
    existing.id,
    params.userId,
  );

  // Drop stale chunks immediately so retrieval never mixes versions.
  db.prepare(`DELETE FROM chunks WHERE document_id = ?`).run(existing.id);

  void indexDocument(existing.id).catch((err) => {
    console.error(`Re-index failed for ${existing.id}`, err);
  });

  return getDocument(params.userId, existing.id)!;
}

export async function deleteDocument(
  userId: string,
  documentId: string,
): Promise<boolean> {
  const doc = getDocument(userId, documentId);
  if (!doc) return false;

  db.prepare(`DELETE FROM chunks WHERE document_id = ?`).run(documentId);
  db.prepare(`DELETE FROM documents WHERE id = ? AND user_id = ?`).run(
    documentId,
    userId,
  );

  try {
    await fsp.unlink(doc.storage_path);
  } catch {
    // ignore missing file
  }

  return true;
}

async function indexDocument(documentId: string): Promise<void> {
  const doc = db
    .prepare(`SELECT * FROM documents WHERE id = ?`)
    .get(documentId) as DocumentRow | undefined;
  if (!doc) return;

  try {
    const text = await extractText(doc.storage_path, doc.mime_type);
    const chunks = chunkText(text);
    if (chunks.length === 0) {
      throw new Error("No extractable text found in this file.");
    }

    const embeddings = await embedTexts(chunks);
    const insert = db.prepare(
      `INSERT INTO chunks
        (id, document_id, user_id, version, chunk_index, content, page_hint, embedding)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`,
    );

    withTransaction(() => {
      db.prepare(`DELETE FROM chunks WHERE document_id = ?`).run(documentId);
      chunks.forEach((content, index) => {
        insert.run(
          uuid(),
          documentId,
          doc.user_id,
          doc.version,
          index,
          content,
          JSON.stringify(embeddings[index]),
        );
      });
      db.prepare(
        `UPDATE documents
         SET status = 'ready', error_message = NULL, updated_at = datetime('now')
         WHERE id = ?`,
      ).run(documentId);
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Indexing failed";
    db.prepare(
      `UPDATE documents
       SET status = 'failed', error_message = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(message, documentId);
  }
}
