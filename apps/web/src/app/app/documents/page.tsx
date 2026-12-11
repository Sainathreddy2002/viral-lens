"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  deleteDocument,
  listDocuments,
  replaceDocument,
  uploadDocument,
  type Document,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/lib/theme";

function IconUpload({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 16V5M12 5 8.5 8.5M12 5l3.5 3.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 16.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-1.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconReplace({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4.5 12a7.5 7.5 0 0 1 12.6-5.5L19 8.5M19.5 4.5v4h-4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 12a7.5 7.5 0 0 1-12.6 5.5L5 15.5M4.5 19.5v-4h4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconTrash({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5 7h14M10 11v5M14 11v5M9 7V5.8A1.8 1.8 0 0 1 10.8 4h2.4A1.8 1.8 0 0 1 15 5.8V7M7 7l.8 11.2A1.8 1.8 0 0 0 9.6 20h4.8a1.8 1.8 0 0 0 1.8-1.8L17 7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconBack({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M15 6 9 12l6 6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconCheck({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="m5.5 12.5 4 4 9-9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconSpinner({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg className={`${className} animate-spin`} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2" opacity="0.25" />
      <path d="M20 12a8 8 0 0 0-8-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentsPage() {
  const { user, token, loading, logout } = useAuth();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [replaceTargetId, setReplaceTargetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!token) return;
    const { documents } = await listDocuments(token);
    setDocuments(documents);
  }, [token]);

  useEffect(() => {
    if (!loading && !user) router.replace("/");
  }, [loading, user, router]);

  useEffect(() => {
    if (!token) return;
    void refresh().catch((err) =>
      setError(err instanceof Error ? err.message : "Failed to load documents"),
    );
  }, [token, refresh]);

  useEffect(() => {
    if (!token) return;
    if (!documents.some((doc) => doc.status === "processing")) return;
    const timer = window.setInterval(() => {
      void refresh();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [documents, token, refresh]);

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 3500);
  }

  async function onUpload(files: FileList | null) {
    if (!token || !files?.length) return;
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        await uploadDocument(token, file);
      }
      await refresh();
      flash(files.length === 1 ? "Upload started." : `${files.length} files uploaded.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function onReplace(files: FileList | null) {
    if (!token || !files?.[0] || !replaceTargetId) return;
    setUploading(true);
    setError(null);
    try {
      await replaceDocument(token, replaceTargetId, files[0]);
      await refresh();
      flash("Document replaced — re-indexing.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Replace failed");
    } finally {
      setUploading(false);
      setReplaceTargetId(null);
      if (replaceInputRef.current) replaceInputRef.current.value = "";
    }
  }

  async function onDelete(documentId: string) {
    if (!token) return;
    setError(null);
    setDeletingId(documentId);
    try {
      await deleteDocument(token, documentId);
      setConfirmDeleteId(null);
      await refresh();
      flash("Document deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  if (loading || !user || !token) {
    return (
      <main className="flex min-h-screen items-center justify-center text-[var(--muted)]">
        Loading…
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--paper)]">
      <header className="border-b border-[var(--line)] bg-[var(--panel)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <Link
              href="/app"
              className="inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <IconBack />
              Back to chat
            </Link>
            <h1 className="display mt-1 text-2xl">Documents</h1>
            <p className="text-sm text-[var(--muted)]">
              Upload, replace, and delete files used across your chats.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[var(--muted)]">
            {documents.length} file{documents.length === 1 ? "" : "s"} in your library
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="btn-accent px-4 py-2 text-sm disabled:opacity-60"
          >
            {uploading ? <IconSpinner /> : <IconUpload />}
            {uploading ? "Uploading…" : "Upload document"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,.csv,application/pdf,text/plain"
            multiple
            className="hidden"
            onChange={(e) => void onUpload(e.target.files)}
          />
          <input
            ref={replaceInputRef}
            type="file"
            accept=".pdf,.txt,.md,.csv,application/pdf,text/plain"
            className="hidden"
            onChange={(e) => void onReplace(e.target.files)}
          />
        </div>

        <div aria-live="polite" className="mb-4 space-y-2">
          {notice ? (
            <p className="rounded-xl bg-[var(--accent-soft)] px-4 py-2.5 text-sm text-[var(--accent)]">
              {notice}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="rounded-xl bg-[var(--danger-soft)] px-4 py-2.5 text-sm text-[var(--danger)]">
              {error}
            </p>
          ) : null}
        </div>

        {documents.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--line)] bg-[var(--panel)] px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <IconUpload className="h-7 w-7" />
            </div>
            <p className="display mt-4 text-3xl">No documents yet</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
              Upload PDFs or text files here, then pick which ones each chat should use.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-accent mt-6 px-5 py-3 text-sm"
            >
              <IconUpload />
              Upload your first document
            </button>
          </div>
        ) : (
          <ul className="space-y-3">
            {documents.map((doc) => (
              <li
                key={doc.id}
                className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 shadow-[var(--shadow)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium">{doc.title}</p>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {doc.original_filename} · v{doc.version} · {formatBytes(doc.byte_size)}
                    </p>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-sm">
                      {doc.status === "ready" ? (
                        <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                          <IconCheck /> Ready
                        </span>
                      ) : doc.status === "processing" ? (
                        <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                          <IconSpinner /> Indexing…
                        </span>
                      ) : (
                        <span className="text-[var(--danger)]">Failed</span>
                      )}
                    </p>
                    {doc.error_message ? (
                      <p className="mt-1 text-sm text-[var(--danger)]">{doc.error_message}</p>
                    ) : null}
                  </div>
                  <div className="relative flex gap-2">
                    <button
                      type="button"
                      title="Replace file"
                      onClick={() => {
                        setConfirmDeleteId(null);
                        setReplaceTargetId(doc.id);
                        replaceInputRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-1.5 text-sm"
                    >
                      <IconReplace className="h-3.5 w-3.5" />
                      Replace
                    </button>
                    <button
                      type="button"
                      title="Delete file"
                      aria-expanded={confirmDeleteId === doc.id}
                      onClick={() =>
                        setConfirmDeleteId((current) =>
                          current === doc.id ? null : doc.id,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3 py-1.5 text-sm text-[var(--danger)]"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                      Delete
                    </button>
                    {confirmDeleteId === doc.id ? (
                      <div
                        role="dialog"
                        aria-label="Confirm delete"
                        className="absolute right-0 top-full z-20 mt-2 w-64 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3 shadow-[var(--shadow)]"
                      >
                        <p className="text-sm text-[var(--ink)]">
                          Delete this document and all indexed content?
                        </p>
                        <div className="mt-3 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={deletingId === doc.id}
                            className="rounded-full border border-[var(--line)] px-3 py-1.5 text-sm"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDelete(doc.id)}
                            disabled={deletingId === doc.id}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--danger)] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60"
                          >
                            {deletingId === doc.id ? <IconSpinner /> : null}
                            {deletingId === doc.id ? "Deleting…" : "Delete"}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
