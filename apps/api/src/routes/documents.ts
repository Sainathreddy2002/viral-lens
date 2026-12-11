import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import { config } from "../config.js";
import { requireAuth, type AuthedRequest } from "../middleware/auth.js";
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  replaceDocument,
} from "../services/documents.js";

const uploadTmpDir = path.join(config.uploadDir, "_tmp");
fs.mkdirSync(uploadTmpDir, { recursive: true });

const upload = multer({
  dest: uploadTmpDir,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed =
      file.mimetype === "application/pdf" ||
      file.mimetype.startsWith("text/") ||
      /\.(pdf|txt|md|csv)$/i.test(file.originalname);
    if (!allowed) {
      cb(new Error("Only PDF and text files are supported"));
      return;
    }
    cb(null, true);
  },
});

export const documentsRouter = Router();
documentsRouter.use(requireAuth);

documentsRouter.get("/", (req: AuthedRequest, res) => {
  res.json({ documents: listDocuments(req.user!.id) });
});

documentsRouter.get("/:id", (req: AuthedRequest, res) => {
  const doc = getDocument(req.user!.id, req.params.id);
  if (!doc) {
    res.status(404).json({ error: "Document not found" });
    return;
  }
  res.json({ document: doc });
});

documentsRouter.post("/", upload.single("file"), async (req: AuthedRequest, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "file is required" });
      return;
    }
    const document = await createDocument({
      userId: req.user!.id,
      originalFilename: req.file.originalname,
      mimeType: req.file.mimetype,
      tempPath: req.file.path,
      byteSize: req.file.size,
    });
    res.status(201).json({ document });
  } catch (error) {
    res.status(400).json({
      error: error instanceof Error ? error.message : "Upload failed",
    });
  }
});

documentsRouter.put(
  "/:id",
  upload.single("file"),
  async (req: AuthedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: "file is required" });
        return;
      }
      const document = await replaceDocument({
        userId: req.user!.id,
        documentId: req.params.id,
        originalFilename: req.file.originalname,
        mimeType: req.file.mimetype,
        tempPath: req.file.path,
        byteSize: req.file.size,
      });
      res.json({ document });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Replace failed";
      res.status(message === "Document not found" ? 404 : 400).json({
        error: message,
      });
    }
  },
);

documentsRouter.delete("/:id", async (req: AuthedRequest, res) => {
  const deleted = await deleteDocument(req.user!.id, req.params.id);
  if (!deleted) {
    res.status(404).json({ error: "Document not found" });
    return;
  }
  res.status(204).send();
});
