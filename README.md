# ISBA 2438 — Assignment 3 Portfolio

Personal portfolio website for Jiaxing Chen (MSBA, Santa Clara University), built with Next.js (App Router), TypeScript, Tailwind CSS, Prisma, and PostgreSQL.

The learning-resource library (topics, resources, practice notes) is stored in **PostgreSQL via Prisma**. All other portfolio entities (blogs, projects, contact messages) remain in server JSON files, and the interview shortlist stays in browser localStorage.

## Quick start (Docker Compose)

```bash
docker compose up --build -d
```

This starts two services:

| Service | Image | Purpose |
| --- | --- | --- |
| `db` | `postgres:17-alpine` | PostgreSQL with a TCP healthcheck (`pg_isready -h 127.0.0.1 -p 5432`); data persists in the named volume `portfolio-pgdata` |
| `web` | built from `./Dockerfile` | waits for `db` to be healthy, applies pending Prisma migrations, then serves the site |

- The web host port is bound to loopback only: **http://127.0.0.1:3103** (`127.0.0.1:3103 -> 3000` inside the container). Port `3103` is used because `3000` may already be taken by another local project; adjust the host port in `docker-compose.yml` if you like.
- The database port is **not** published to the host.
- Open the site at `http://127.0.0.1:3103` (use `127.0.0.1` explicitly — on this machine `localhost` may resolve to a different local server).

```bash
docker compose logs -f web   # watch startup: "All migrations have been successfully applied."
docker compose down          # stop; the db volume is kept
docker compose down -v       # stop and DELETE the database volume
```

## Migrations and seed

Migrations apply automatically when the `web` container starts (`prisma migrate deploy`). The initial SQL migration is committed at `prisma/migrations/20261203000000_init/migration.sql` and creates the `Topic`, `Resource`, and `PracticeNote` tables.

```bash
# inside Docker (recommended)
docker compose exec web npx prisma migrate deploy   # apply pending migrations
docker compose exec web npm run db:seed             # seed demo data (idempotent)

# on the host without Docker (needs a reachable Postgres in DATABASE_URL)
npm run db:migrate    # prisma migrate dev — create/apply a new migration
npm run db:deploy     # prisma migrate deploy
npm run db:seed       # tsx prisma/seed.ts
npm run db:studio     # prisma studio
```

The seed is idempotent: it upserts the demo topics (SQL, Next.js) and skips resources whose URL already exists for that topic. Seeding twice prints the same counts.

## Environment variables

| Variable | Defined in | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `.env` (local dev), `docker-compose.yml` (web service) | PostgreSQL connection string used by the Prisma client and CLI |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `docker-compose.yml` (db service) | Bootstrap credentials for the `postgres:17-alpine` container |

- `.env` is git-ignored and never committed; **`.env.example` is the safe committed template**.
- Local default: `postgresql://portfolio:portfolio@localhost:5432/portfolio`
- Inside Compose: `postgresql://portfolio:portfolio@db:5432/portfolio` (service hostname `db`).
- These are demo credentials for a loopback-only container; do not reuse them elsewhere.

## Data model (ER)

```
Topic 1 ──── n Resource 1 ──── n PracticeNote
```

```mermaid
erDiagram
    TOPIC ||--o{ RESOURCE : "has"
    RESOURCE ||--o{ PRACTICENOTE : "has"

    TOPIC {
        int    id PK
        string name
        string nameKey UK "lowercased name, unique"
        datetime createdAt
    }
    RESOURCE {
        string id PK "uuid"
        string title
        string url
        int    topicId FK
        datetime createdAt
    }
    PRACTICENOTE {
        string id PK "uuid"
        string content
        string resourceId FK
        datetime createdAt
    }
```

- `Topic 1:N Resource` — the old free-text `topic` string became a foreign key. New topics are created automatically from the admin form; existing ones are reused case-insensitively (`Topic.nameKey` is a unique lowercased index, so concurrent creates cannot produce duplicate topics).
- `Resource 1:N PracticeNote` — a resource has any number of practice notes; deleting a resource **cascades** to its notes.
- Creating a resource with an optional first note, and resolving/creating its topic, happen in **one atomic transaction**; unique-conflict races are retried.

## Architecture

```mermaid
flowchart LR
    subgraph client["Browser (React client components)"]
        P["/resources (topic filter + cards)"]
        A["/admin/resources (form, edit, add/delete notes)"]
    end
    subgraph nextjs["Next.js server (app router)"]
        R["Route handlers\n/api/resources, /api/resources/[id],\n/api/resources/[id]/notes, /api/notes/[id],\n/api/topics"]
        S["Server component\n/admin/resources page"]
        L["app/lib/resources.ts\n(Prisma service layer)"]
    end
    subgraph docker["Docker Compose"]
        W["web container\n(next start + migrate deploy)"]
        DB[("PostgreSQL 17\nvolume: portfolio-pgdata")]
    end
    P --> R
    A --> R
    S --> L
    R --> L
    L --> W --> DB
```

- `app/lib/prisma.ts` — lazy Prisma Client singleton using the `@prisma/adapter-pg` driver adapter; nothing connects during `next build` (no database or `DATABASE_URL` needed until a request runs).
- Dynamic reads are deferred to request time (`connection()` in the Prisma-backed GET handlers), so the build never touches the database.
- The other admin sections (`/admin/blogs`, `/admin/contacts`, `/admin/projects`) are unchanged and still use `data/*.json`.

## API

Resource library (PostgreSQL + Prisma):

| Method & path | Purpose |
| --- | --- |
| `GET /api/resources` | All resources (topic name + notes included), newest first |
| `POST /api/resources` | Create resource; upserts topic; optional `notes` becomes the first practice note → **201** |
| `GET /api/resources/[id]` | Single resource |
| `PUT /api/resources/[id]` | Update title/url/topic — practice notes are never touched here |
| `DELETE /api/resources/[id]` | Delete resource (notes cascade) |
| `GET /api/topics` | Topics with resource counts (feeds the form datalist and filter chips) |
| `GET /api/resources/[id]/notes` | Notes of one resource |
| `POST /api/resources/[id]/notes` | Add a practice note → **201** |
| `PUT /api/notes/[id]` | Edit one note |
| `DELETE /api/notes/[id]` | Delete one note |

Validation (server-side, all writes): JSON bodies must be objects (`null`, arrays, and primitives get **400**); title and topic cannot be blank after trimming; URLs must be valid http(s) links; note content cannot be blank. Unknown ids return **404**.

Unchanged JSON-backed routes: `/api/blogs` (+ `/[slug]`), `/api/contact` (+ `/[id]`), `/api/projects` (+ `/[slug]`). Every response is logged as `[api] METHOD /path -> status`.

## Resource & note walkthrough

**Create a resource** — open `http://127.0.0.1:3103/admin/resources`:

1. Fill in **Title** (e.g. `Prisma Docs`) and **URL** (e.g. `https://example.com/prisma`).
2. **Topic**: type to filter the datalist of existing topics, or enter a brand-new name — it is created automatically. Existing topics are reused (case-insensitive), so `sql` and `SQL` map to the same row.
3. Optionally enter a **First practice note**; it is stored as the resource's first note.
4. Submit — `POST /api/resources` upserts the topic, creates the resource and the initial note in one transaction (**201**), then the list reloads from the database.

**Add / edit / delete practice notes** — on any resource card (same page):

1. Type in the **Add a practice note...** box and press **Add note** (`POST /api/resources/{id}/notes`).
2. Use **Edit** on a note to change just that note (`PUT /api/notes/{id}`); other notes are untouched.
3. Use **Delete** on a note to remove just that note (`DELETE /api/notes/{id}`).
4. Editing the resource itself (`Edit` button) only changes title/url/topic — notes are always preserved.

**Read back after refresh** — open `http://127.0.0.1:3103/resources`: every card shows the resource with its topic badge, all practice notes, and topic filter chips (with counts from `GET /api/topics`). Refresh the page — everything is read from PostgreSQL, so data created via `/admin/resources` is still there.

## Pages

| Route | Description |
| --- | --- |
| `/` | Homepage |
| `/about-me` | Bio and skills |
| `/projects`, `/projects/[slug]` | Portfolio projects (server JSON, dynamic routes) |
| `/blogs`, `/blogs/[slug]` | Blog posts (server JSON, dynamic routes) |
| `/resources` | Learning-resource library (Prisma + PostgreSQL) |
| `/interview` | Personal interview-question shortlist (saved in browser localStorage only) |
| `/contact-me`, `/contact-me-server-form` | Contact forms (server action / API), saved to server JSON |
| `/admin` | Hub for managing blogs, contacts, projects, and resources |

## Local development without Docker

```bash
npm install
# point DATABASE_URL at any reachable PostgreSQL, e.g. from .env
npm run db:generate   # prisma generate — the client is git-ignored and must be generated first
npm run db:migrate    # or: docker compose exec web npx prisma migrate deploy
npm run db:seed
npm run dev           # http://localhost:3000 (or another free port)
```

`npm run build` does not require a running database or `DATABASE_URL`; the Prisma client initializes lazily on first request.

## Demo

1. `docker compose up --build -d`, then open `http://127.0.0.1:3103`.
2. On `/admin/resources`, add a learning resource (title, URL, topic, optional first note).
3. On `/resources`, confirm the card appears; add/edit/delete practice notes from the cards.
4. Refresh — all resources, topics, and notes are read back from PostgreSQL.
5. Restart the stack (`docker compose down` → `docker compose up -d`) — data persists in the `portfolio-pgdata` volume and migrations stay applied.
