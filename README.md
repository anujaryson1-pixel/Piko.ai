# PIKO AI private testing release

A server-backed workspace using a Cloudflare-compatible Worker, Sites ChatGPT authentication, D1 records, and R2 files. Browser storage is not the source of truth.

## Implemented

- ChatGPT sign-in and sign-out through the Sites dispatcher
- Ownership-checked CRUD for conversations, skills, notes, and ideas
- Private text and Markdown uploads, downloads, deletion, and keyword-ranked passage retrieval
- Provider adapter for streamed OpenRouter chat, with model allowlist, output limit, daily quotas, request lock, and idempotency
- Search, skill templates and import, conversation branching, export, and workspace deletion
- Local authentication simulator and seven backend integration tests

## Setup

Use Node 24 or later. Run `npm ci`, `npm run db:generate` only after schema edits, `npm run build`, `npm test`, and `npm run dev`. The local server binds only to 127.0.0.1:4173 and uses a local test identity. The local simulator is not included in the hosted Worker.

Production uses dispatcher-provided identity headers. Do not expose this Worker at a separate unprotected origin or trust client-supplied identity headers. Sites owns sign-in routes and private access. All queries constrain the authenticated user.

## Enable real AI

Configure `OPENROUTER_API_KEY` as a hosted secret and `PIKO_MODELS` as a JSON array of approved objects such as `[{"id":"provider/model-id","name":"Display name","thinking":false}]`. Replace the example ID with an actual available model; do not copy it as a working model. Verify pricing and set a spending limit on the provider key before enabling it. `PIKO_DAILY_LIMIT` defaults to 30 and `PIKO_GLOBAL_DAILY_LIMIT` to 100 requests per UTC day; they count attempts conservatively. Each call is capped at 1,500 output tokens and a bounded input context. These request counts do not guarantee a monetary spending cap.

Deploy a saved version after changing hosted environment variables. No provider keys are stored in the browser. The UI intentionally reports disconnected status until both a key and model list exist. Live provider behavior still requires funded-account testing.

## Database changes

Drizzle schema is in `db/schema.ts`; generated migrations are in `drizzle/`. Never rewrite migrations after publication. Sites applies the bundled migrations before Worker upload. `scripts/local-store.mjs` adapts Node SQLite only for local preview and tests.

## Limits and remaining work

This is a private testing release, not the full commercial product. No paid subscriptions, video/image generation, public email/password registration, model comparison view, voice transcription, PDF/DOCX extraction, OCR, or embedding-based retrieval is implemented. Billing tables reserve schema only and expose no payment endpoints. Complete these integrations before advertising them.

Documents: TXT/MD, 1 MB per file, 50 documents and 10 MB per user. Only the first 150,000 characters are indexed using keyword ranking. Original text files stay in R2; document text snapshots are stored in D1. This is not semantic vector retrieval. Workspace export includes indexed text; originals are downloadable separately.

Quotas count failed attempts; provider timeouts may still have costs. Responses save on completion or handled interruption; a worker crash can leave a running message until recovery is implemented. Daily request caps and concurrency control are not a complete billing ledger. Expand monitoring, backup restore tests, retention policies, and load tests before wider access.

## Source and deployment

`web/` contains browser sources; `src/worker.mjs` is the backend. Build emits `dist/server/index.js` and embedded assets with no external runtime imports. `.openai/hosting.json` preserves the existing Site ID and logical DB/BUCKET bindings. Source credentials must be passed per Git command and never committed.

Official API reference used: https://openrouter.ai/docs/api_reference/overview

## Google public login
See [GOOGLE-LOGIN-SETUP.md](GOOGLE-LOGIN-SETUP.md) for configuration and live verification. Public landing and auth screens are ready; Google remains unavailable without OAuth credentials.
