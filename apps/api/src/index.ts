import fs from "node:fs";
import cors from "cors";
import express from "express";
import { config } from "./config.js";
import "./db/migrate.js";
import { authRouter } from "./routes/auth.js";
import { chatRouter } from "./routes/chat.js";
import { documentsRouter } from "./routes/documents.js";

fs.mkdirSync(config.uploadDir, { recursive: true });

const app = express();
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || config.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(config.geminiApiKey),
  });
});

app.use("/auth", authRouter);
app.use("/documents", documentsRouter);
app.use("/chat", chatRouter);

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(err);
    res.status(500).json({ error: err.message || "Server error" });
  },
);

app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
  if (!config.geminiApiKey) {
    console.warn(
      "WARNING: GEMINI_API_KEY is not set. Get a free key at https://aistudio.google.com/apikey",
    );
  }
});
