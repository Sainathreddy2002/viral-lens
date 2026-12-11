# ViralLens — Chat With Your Documents

Private document Q&A with retrieval-augmented generation (RAG). Sign up, upload PDFs/text, ask questions, and see the exact excerpts each answer used.

## Quick start (local)

```bash
cp .env.example .env
# put a free Gemini key in .env (see below)
npm run setup
npm run dev
```

- Web: http://localhost:3000  
- API: http://localhost:4000  

### Required env

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Free embeddings + answers from [Google AI Studio](https://aistudio.google.com/apikey) |
| `JWT_SECRET` | Signs auth tokens |
| `CORS_ORIGIN` | Frontend origin(s), comma-separated |
| `NEXT_PUBLIC_API_URL` | Browser → API base URL |

## Deploy

### 1) Backend (Render)

1. Push this repo to GitHub
2. [Render](https://dashboard.render.com) → **New** → **Blueprint** → select the repo (`render.yaml`)
3. Set env vars:
   - `GEMINI_API_KEY` = your key
   - `CORS_ORIGIN` = your frontend URL (e.g. `https://your-app.vercel.app`)
4. Deploy → copy the API URL (`https://virallens-api.onrender.com`)

Note: free Render disks are ephemeral — data can reset on redeploy. Fine for a take-home review session.

### 2) Frontend (Vercel)

1. Import the same repo in [Vercel](https://vercel.com)
2. Root / framework: Next.js, set app to `apps/web` (or monorepo filter)
3. Env:
   - `NEXT_PUBLIC_API_URL` = your Render API URL (no trailing slash)
4. Deploy

Docker image for the API also lives at `apps/api/Dockerfile` if you prefer Railway/Fly.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | Next.js 15, React 19, Tailwind CSS 4 |
| Backend | Express (TypeScript) |
| Auth | Email/password, bcrypt, JWT |
| Metadata / chat history | SQLite via Node’s built-in `node:sqlite` |
| Files | Local disk under `./data/uploads` |
| Embeddings | Gemini `gemini-embedding-001` (free tier) |
| Generation | Gemini `gemini-3.5-flash-lite` (+ fallbacks / retries on 503) |
| Vectors | Embeddings stored as JSON in SQLite; cosine similarity at query time |

## How RAG works

1. **Ingest** — Upload stores the file privately under the user id, extracts text (`pdf-parse` for PDFs), and splits into overlapping ~900-character chunks.
2. **Index** — Each chunk is embedded and saved with `document_id`, `user_id`, and `version`.
3. **Retrieve** — The question is embedded; we score that user’s current-version chunks with cosine similarity and keep top-k above a weak score floor.
4. **Generate** — Only those excerpts go into the prompt. The model must cite `[n]` sources and refuse when context is insufficient.
5. **Cite** — The UI shows source document, chunk index, similarity score, and excerpt.

Isolation is enforced in SQL (`user_id`) plus JWT auth. Users cannot retrieve another user’s chunks even by guessing ids.

## Product decisions

**Ship a trustworthy first version, not a feature zoo.** The brief’s early-user quotes are about correctness, privacy, versioning, and deletion — those are the spine.

### The decision I’d defend hardest

**Grounding over fluency.** If retrieval is thin, the product should say it doesn’t know and still show sources — never invent a confident answer.

Chat UIs reward sounding smart; this product has to reward being checkable. That choice drove the rest of the spine: retrieve first, require citations, refuse when similarity is too low or no chunks match, and wipe old chunks on replace so stale text can’t sneak into answers. A fluent hallucinated reply would look better in a demo; a wrong answer is worse than no answer for the users this brief describes.

### What we built

- Sign up / login
- Upload PDF + text, list status (processing / ready / failed)
- Replace file → version bump, wipe old chunks, re-index
- Delete → DB + chunks + file gone
- Chat with **per-conversation document context** (pick files in the composer popup; selection is saved on that chat)
- Documents managed on a dedicated `/app/documents` page
- Inline citations with expandable excerpts
- Conversation history

### What we left out (and why)

- **Hosted deploy / always-on API** — Reviewers can run locally; keeping a free-tier backend alive is brittle for a take-home.
- **Managed vector DB (Pinecone, etc.)** — Extra account + cost for little gain at demo scale; SQLite vectors keep `npm run dev` self-contained.
- **Streaming answers** — Nice UX, not needed to judge grounding/citations.
- **OCR / complex table reconstruction** — PDFs with scanned pages or heavy layout will extract poorly with `pdf-parse`. Called out as a risk below.
- **SSO, teams, sharing** — Out of scope for “anyone can sign up and chat with *their* docs.”
- **Background job queue** — Indexing runs async in-process; fine for single-machine demo, not multi-instance prod.

## Biggest product risks

1. **Hallucination under thin retrieval** — Mitigated with strict prompting + citations, but not eliminated. Low similarity or empty retrieval returns an explicit “couldn’t find” path.
2. **PDF extraction quality** — Tables, multi-column layouts, and scans lose structure/text. Wrong chunk text → confidently wrong answers with “sources.”
3. **Embedding-only retrieval** — Keyword-heavy legal/policy phrasing can miss without hybrid BM25. Acceptable for v1; hybrid search is the obvious next step.
4. **Local SQLite + disk** — Fine for review; not multi-tenant production storage/backup story.
5. **Free-tier rate limits** — Gemini free quota is enough for review; bursty abuse can still hit limits. No app-level rate limiting beyond file size.

## AI setup (for reviewers)

Prompts / rules used while building:

- `.cursor/rules/virallens.mdc` — product constraints forced into the coding agent
- This README’s decision section — what “done” meant for v1

### Where the AI was wrong (and how it was caught)

An early draft suggested calling `router.replace("/app")` during render on the login page when a session already existed. That is a React anti-pattern (side effect during render) and can loop or warn. Caught by reviewing the Next.js app router auth redirect pattern and moving it into `useEffect`.

## Repo layout

```
apps/
  api/   Express + RAG + SQLite
  web/   Next.js UI
data/    created at runtime (gitignored)
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run setup` | Install workspaces + migrate SQLite |
| `npm run dev` | API `:4000` + web `:3000` together |
| `npm run build` / `npm start` | Production build of both apps |
