import { Router } from "express";
import bcrypt from "bcryptjs";
import { v4 as uuid } from "uuid";
import { z } from "zod";
import { db } from "../db/client.js";
import { requireAuth, signToken, type AuthedRequest } from "../middleware/auth.js";

const credentialsSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(128),
});

export const authRouter = Router();

authRouter.post("/signup", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Valid email and password (8+ chars) required" });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const existing = db
    .prepare(`SELECT id FROM users WHERE email = ?`)
    .get(email);
  if (existing) {
    res.status(409).json({ error: "An account with that email already exists" });
    return;
  }

  const id = uuid();
  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  db.prepare(
    `INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)`,
  ).run(id, email, passwordHash);

  const user = { id, email };
  res.status(201).json({ token: signToken(user), user });
});

authRouter.post("/login", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Valid email and password required" });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const row = db
    .prepare(`SELECT id, email, password_hash FROM users WHERE email = ?`)
    .get(email) as
    | { id: string; email: string; password_hash: string }
    | undefined;

  if (!row) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const ok = await bcrypt.compare(parsed.data.password, row.password_hash);
  if (!ok) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const user = { id: row.id, email: row.email };
  res.json({ token: signToken(user), user });
});

authRouter.get("/me", requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});
