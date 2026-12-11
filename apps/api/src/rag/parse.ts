import fs from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse") as (
  data: Buffer,
) => Promise<{ text?: string }>;

export async function extractText(
  filePath: string,
  mimeType: string,
): Promise<string> {
  if (
    mimeType === "application/pdf" ||
    filePath.toLowerCase().endsWith(".pdf")
  ) {
    const buffer = await fs.readFile(filePath);
    const parsed = await pdfParse(buffer);
    return parsed.text ?? "";
  }

  if (
    mimeType.startsWith("text/") ||
    /\.(txt|md|csv|json)$/i.test(filePath)
  ) {
    return fs.readFile(filePath, "utf8");
  }

  throw new Error(
    `Unsupported file type: ${mimeType}. Upload PDF or plain text.`,
  );
}
