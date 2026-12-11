import fs from "node:fs/promises";
import { extractText as extractPdfText } from "unpdf";

export async function extractText(
  filePath: string,
  mimeType: string,
): Promise<string> {
  const isPdf =
    mimeType === "application/pdf" ||
    mimeType === "application/octet-stream" ||
    filePath.toLowerCase().endsWith(".pdf");

  if (isPdf) {
    const buffer = await fs.readFile(filePath);
    if (buffer.length < 5 || buffer.subarray(0, 4).toString("latin1") !== "%PDF") {
      throw new Error("File does not look like a valid PDF.");
    }
    const { text } = await extractPdfText(new Uint8Array(buffer));
    const joined = Array.isArray(text) ? text.join("\n") : String(text ?? "");
    return joined.trim();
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
