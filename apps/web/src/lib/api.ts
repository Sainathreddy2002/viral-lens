const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export type User = { id: string; email: string };

export type Document = {
  id: string;
  title: string;
  original_filename: string;
  mime_type: string;
  version: number;
  status: "processing" | "ready" | "failed";
  error_message: string | null;
  byte_size: number;
  created_at: string;
  updated_at: string;
};

export type Citation = {
  documentId: string;
  documentTitle: string;
  chunkId: string;
  chunkIndex: number;
  excerpt: string;
  score: number;
  pageHint: number | null;
};

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[] | null;
  created_at?: string;
};

export type Conversation = {
  id: string;
  title: string;
  documentIds: string[];
  created_at: string;
  updated_at: string;
};

function authHeaders(token: string | null): HeadersInit {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.error === "string" ? data.error : `Request failed (${res.status})`,
    );
  }
  return data as T;
}

export async function signup(email: string, password: string) {
  const res = await fetch(`${API_URL}/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return parseJson<{ token: string; user: User }>(res);
}

export async function login(email: string, password: string) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return parseJson<{ token: string; user: User }>(res);
}

export async function me(token: string) {
  const res = await fetch(`${API_URL}/auth/me`, {
    headers: authHeaders(token),
  });
  return parseJson<{ user: User }>(res);
}

export async function listDocuments(token: string) {
  const res = await fetch(`${API_URL}/documents`, {
    headers: authHeaders(token),
  });
  return parseJson<{ documents: Document[] }>(res);
}

export async function uploadDocument(token: string, file: File) {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch(`${API_URL}/documents`, {
    method: "POST",
    headers: authHeaders(token),
    body,
  });
  return parseJson<{ document: Document }>(res);
}

export async function replaceDocument(
  token: string,
  documentId: string,
  file: File,
) {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch(`${API_URL}/documents/${documentId}`, {
    method: "PUT",
    headers: authHeaders(token),
    body,
  });
  return parseJson<{ document: Document }>(res);
}

export async function deleteDocument(token: string, documentId: string) {
  const res = await fetch(`${API_URL}/documents/${documentId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(
      typeof data.error === "string" ? data.error : "Delete failed",
    );
  }
}

export async function listConversations(token: string) {
  const res = await fetch(`${API_URL}/chat/conversations`, {
    headers: authHeaders(token),
  });
  return parseJson<{ conversations: Conversation[] }>(res);
}

export async function getConversation(token: string, id: string) {
  const res = await fetch(`${API_URL}/chat/conversations/${id}`, {
    headers: authHeaders(token),
  });
  return parseJson<{ conversation: Conversation; messages: Message[] }>(res);
}

export async function updateConversationDocuments(
  token: string,
  conversationId: string,
  documentIds: string[],
) {
  const res = await fetch(
    `${API_URL}/chat/conversations/${conversationId}/documents`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(token),
      },
      body: JSON.stringify({ documentIds }),
    },
  );
  return parseJson<{ documentIds: string[] }>(res);
}

export async function askQuestion(
  token: string,
  question: string,
  conversationId?: string | null,
  documentIds?: string[],
) {
  const res = await fetch(`${API_URL}/chat/ask`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(token),
    },
    body: JSON.stringify({
      question,
      ...(conversationId ? { conversationId } : {}),
      documentIds: documentIds ?? [],
    }),
  });
  return parseJson<{
    conversationId: string;
    documentIds: string[];
    userMessage: Message;
    assistantMessage: Message;
  }>(res);
}
