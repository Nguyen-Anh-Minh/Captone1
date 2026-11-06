# C1SE.100 – Smart Career & Internship Platform (SSCIP)

Monorepo base built from **Design Document v2.0** (Proposal baseline, OKF kept as the matching core).

```
frontend/        Next.js 14 – Student / Company / Admin portals   (2 người FE)
backend/
  core/  NestJS + TypeORM – Core Service (auth, profile, CV, jobs, applications, notifications, admin)
  ai/    Python FastAPI – AI Service (CV parsing, skill normalization, OKF Adapter, matching cache)
PHAN_CONG.md     Phân công 5 người theo màn hình Figma CareerIgnite
db/
  schema.sql  31 tables (Design §1.3), PostgreSQL 16 + pgvector
  seed.sql    skill dictionary + dev admin account
docker-compose.yml  Postgres, Redis, RabbitMQ, MinIO (S3), OpenSearch (profile "search"), core, ai, web
```

## Run locally

```bash
cp .env.example .env          # then change the secrets
docker compose up --build     # add --profile search to also start OpenSearch
```

| Service | URL |
|---|---|
| Web | http://localhost:3000 |
| Core API | http://localhost:3001/api/v1 (health: `/api/v1/health`) |
| RabbitMQ UI | http://localhost:15672 (guest / guest) |
| MinIO console | http://localhost:9001 |

Dev admin: `admin@sscip.local` / `Admin@12345` – change it.

### Gemini career assistant

Set `LLM_PROVIDER=gemini` and `LLM_API_KEY` in the local `.env` file to enable the student AI assistant.
The sample model is `gemini-3.5-flash-lite`; override it with `LLM_MODEL` if needed. Never commit `.env` or expose the API key in frontend code.
Without an API key the rest of the application still starts, while `/assistant/chat` responds with a configuration error.

The schema is created by `db/schema.sql` the **first** time the Postgres volume is created.
After changing the schema: `docker compose down -v && docker compose up --build` (this deletes local data).

## Main flow already wired

1. Student registers → `POST /auth/register` (Business accounts are `PENDING` until an Admin approves).
2. `POST /cvs` → `POST /cvs/consent` → `POST /cvs/{id}/versions` (multipart `file`, PDF/DOCX ≤ 5 MB) returns **202**.
3. Core writes the version + `cv.uploaded` to `outbox_events` in one transaction → relay → RabbitMQ.
4. AI Service parses the CV, normalizes skills, sets `PARSED`/`FAILED`, publishes `cv.parsed` → Core notifies the student.
5. HR creates a job → Admin approves (`PATCH /admin/jobs/{id}/moderation`) → `job.published`.
6. `GET /match?cvVersionId=&jobId=` → Core checks ownership → AI Service → Redis or **OKF Adapter** → `match_results`.
7. Student applies → HR sorts candidates by score, moves status (state machine) → `application.status_changed` → notification.

## OKF

All OKF access goes through `backend/ai/app/okf/adapter.py`. The assumed contract is in
`backend/ai/app/okf/contract.py` and is **[TO BE CONFIRMED]**.

| `OKF_MODE` | Meaning |
|---|---|
| `stub` (default) | Development stub, output tagged `STUB-NOT-OKF`. **Not the real OKF.** |
| `http` | POST the input JSON to `OKF_URL` |
| `python` | Import OKF as a package: `OKF_PYTHON_ENTRY=package.module:function` |

To plug in the real OKF: update `contract.py` (input/output fields, score scale) and, if needed,
`OkfAdapter.build_input`. Nothing else changes.

## Not implemented yet (next sprints)

- OpenSearch sync + Semantic Search (ST-09), embeddings (pgvector columns exist)
- Interviews + Google Calendar (HR-09), company reviews (ST-19), AI feedback (ST-21)
- Skill Gap Roadmap (ST-12), trends (F9), Mock Interview (ST-13)
- LLM provider in `backend/ai/app/llm_gateway.py` (CV parsing is rule-based until then)
- Most web screens (only Home / Jobs / Login / Sign up exist)

## Ownership (Team Plan)

| Area | Owner |
|---|---|
| Auth, bookmarks, job detail | Minh |
| CV upload/pipeline, notifications | Vinh |
| Profile, skills, matching/skill gap | Thi |
| Job search, HR candidates, search sync | Hiep |
| Applications, admin moderation, AI logs | Nguyên |
