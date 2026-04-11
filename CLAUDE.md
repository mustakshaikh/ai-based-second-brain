# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Development Commands

- `pnpm dev` — start Next.js dev server (http://localhost:3000)
- `pnpm build` — production build
- `pnpm lint` — run ESLint (Next.js core-web-vitals + TypeScript rules)
- `pnpm start` — start production server
- `npx prisma generate` — regenerate Prisma client after schema changes
- `npx prisma db push` — push schema changes to the database
- `npx prisma migrate dev` — create and apply a migration

## Architecture

This is an AI-powered email intelligence app ("Second Brain") built with **Next.js 16 (App Router)**, **TypeScript**, **Prisma + PostgreSQL**, and **Tailwind CSS 4**.

### Core Flow
1. Users authenticate via **NextAuth v4** with Google OAuth
2. Gmail emails are synced via the **Google APIs** client (`googleapis`)
3. Emails are processed by **Claude AI** (`@anthropic-ai/sdk`) for summaries, action items, and tagging
4. Embeddings are stored in **Pinecone** for semantic search

### Source Layout (`src/`)

- **`app/`** — Next.js App Router pages and API routes
  - `(auth)/` — authentication pages (route group)
  - `api/` — backend API route handlers
  - `dashboard/` — main authenticated UI
- **`components/`** — React components organized by feature (`dashboard/`, `layout/`, `providers/`, `ui/`)
- **`lib/`** — core business logic and integrations
  - `ai/` — Claude AI integration (summaries, action items, digests, ask-inbox)
  - `gmail/` — Gmail sync and email parsing
  - `pinecone/` — vector embeddings and semantic search
  - `search/` — PostgreSQL full-text search
  - `action-items/` — action item extraction and management
  - `digests/` — daily/weekly digest generation
  - `db/` — Prisma database client
  - `auth.ts` — NextAuth configuration
- **`types/`** — TypeScript type definitions and NextAuth type augmentations

### Data Model (Prisma)

Key domain entities: `User`, `Email`, `Thread`, `Contact`, `Tag`, `EmailTag`, `ActionItem`, `Digest`, `Conversation`. NextAuth models (`Account`, `Session`, `VerificationToken`) use the Prisma adapter. Database is PostgreSQL.

### Key Integrations
- **Google OAuth + Gmail API** — authentication and email sync (last 5 months of email)
- **Anthropic Claude** — AI processing (summaries, action items, natural language inbox queries)
- **Pinecone** — vector store for semantic email search
- **PostgreSQL full-text search** — keyword-based email search

## Environment Variables

Requires `DATABASE_URL` (PostgreSQL) and credentials for Google OAuth, Anthropic API, and Pinecone. See NextAuth config in `src/lib/auth.ts` for required auth env vars.
