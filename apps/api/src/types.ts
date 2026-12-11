export type AuthUser = {
  id: string;
  email: string;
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

export type DocumentRow = {
  id: string;
  user_id: string;
  title: string;
  original_filename: string;
  mime_type: string;
  storage_path: string;
  version: number;
  status: "processing" | "ready" | "failed";
  error_message: string | null;
  byte_size: number;
  created_at: string;
  updated_at: string;
};
