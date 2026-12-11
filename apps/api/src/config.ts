import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
dotenv.config({ path: path.join(root, ".env") });
dotenv.config();

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing env var: ${name}`);
  return value;
}

function readGeminiKey(): string {
  const key =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_API_KEY?.trim() ||
    "";
  if (!key || key === "your-key-here") return "";
  return key;
}

function resolveDataPath(value: string | undefined, fallback: string): string {
  const chosen = value?.trim() || fallback;
  return path.isAbsolute(chosen) ? chosen : path.resolve(root, chosen);
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: required("JWT_SECRET", "dev-only-change-me"),
  geminiApiKey: readGeminiKey(),
  databasePath: resolveDataPath(
    process.env.DATABASE_PATH,
    "./data/virallens.db",
  ),
  uploadDir: resolveDataPath(process.env.UPLOAD_DIR, "./data/uploads"),
  corsOrigins: (process.env.CORS_ORIGIN ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  embeddingModel: "gemini-embedding-001",
  // Lighter free-tier default — 3.8 often returns 503 under load
  chatModel: "gemini-3.5-flash-lite",
  chunkSize: 900,
  chunkOverlap: 150,
  topK: 6,
};
