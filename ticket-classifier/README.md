# ticketClassifier

Minimal Next.js app that turns inbound support mail into structured tickets using OpenRouter (free models) and an in-memory store.

## Stack

- **Next.js 16** (App Router) + TypeScript + Tailwind CSS
- **Bun** as package manager
- **Zod** for request / response schema validation
- **OpenRouter** chat completions API (free models)

## Quick start

```bash
cd ticket-classifier
bun install   # or npm install
cp .env.example .env.local
# set OPENROUTER_API_KEY=sk-or-v1-...
bun dev       # or npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Without `OPENROUTER_API_KEY`, classification still works via a local keyword fallback so you can demo the full flow offline.

## Flow

```
Compose form
    │  POST /api/classify  { mail_id, title, body }
    ▼
OpenRouter (or local fallback)
    │  200 + classification fields
    ▼
Frontend fires POST /api/tickets
    │  persists ticket in memory
    ▼
GET /api/tickets → Dashboard
```

## API

| Method | Path | Body | Response |
|--------|------|------|----------|
| `POST` | `/api/classify` | `{ mail_id, title, body }` | Classification + original mail fields |
| `GET`  | `/api/tickets` | — | `{ tickets, count }` |
| `POST` | `/api/tickets` | Mail + classification fields | `{ ticket }` (201) |

Example classification payload:

```json
{
  "category": "Access Issue",
  "priority": "High",
  "confidence": 0.96,
  "requires_human": true,
  "recommended_team": "Operations",
  "tags": ["biometric_failure", "urgent_access"],
  "status": "OPEN",
  "assigned_team": "Security"
}
```

## Design decisions

### Separate classify vs create

Classification is a pure inference step (`POST /api/classify`). Ticket creation is a separate write (`POST /api/tickets`) triggered by the client only after a successful classify. That keeps concerns split:

- You can re-classify or dry-run without mutating state.
- Validation of the ticket write is independent of the LLM response shape.
- Matches a realistic pipeline (ingress → score → persist).

### In-memory array

Tickets live in a process-local array (keyed on `globalThis` so HMR does not wipe it in dev). Ideal for a prototype: zero infra, instant resets on restart. Not multi-instance or durable.

### Zod at every boundary

Mail input, LLM output, and ticket create bodies are all validated with Zod. Invalid LLM JSON is merged / rejected and falls back to the local classifier so the API stays reliable.

### Free OpenRouter models

Default model is `openrouter/free`. The app sends `response_format: json_object` and a constrained system prompt listing allowed enums so free models stay on-schema when possible.

### UI

Black-and-white, single max-width column, Compose + Dashboard only. No component library — native elements + Tailwind for a clean helpdesk feel.

## Categories (and why)

| Category | Why it exists |
|----------|----------------|
| **Access Issue** | Highest volume in enterprise IT (login, MFA, biometrics, permissions). |
| **Hardware Failure** | Physical devices need a different queue than software. |
| **Software Bug** | Routes to Engineering rather than Helpdesk. |
| **Network Issue** | VPN / Wi-Fi outages need Network ownership and often higher priority. |
| **Security Incident** | Phishing / breach traffic must escalate to Security immediately. |
| **Account Request** | Provisioning / onboarding is process-driven (Operations). |
| **Billing** | Non-technical finance queue — avoid polluting IT triage. |
| **Feature Request** | Product backlog, not an incident. |
| **General Inquiry** | Catch-all for low-confidence / ambiguous mail. |
| **Spam / Irrelevant** | Noise that should not consume agent capacity. |

**Priorities:** `Low` · `Medium` · `High` · `Critical`  
**Statuses:** `OPEN` · `IN_PROGRESS` · `RESOLVED` · `CLOSED`  
**Teams:** Helpdesk, IT Support, Operations, Security, Network, Engineering, Finance, Product

`requires_human` is set when confidence is weak, priority is high/critical, or intent is ambiguous — a simple human-in-the-loop signal for the next stage of a real pipeline.

## What I'd improve

1. **Persistence** — Postgres / SQLite instead of memory; multi-instance safe.
2. **Status transitions** — PATCH endpoint + dashboard actions to move tickets through the lifecycle.
3. **Idempotency** — reject or upsert on duplicate `mail_id`.
4. **Server-side ticket create** — optional single endpoint that classifies *and* persists, or use a queue worker after classify.
5. **Streaming / batch** — IMAP / webhook ingress and bulk classification jobs.
6. **Evaluation** — golden-set of labeled mails + confidence calibration metrics.
7. **Auth & multi-tenancy** — API keys, role-based team views.
8. **Richer models** — structured outputs with a fixed JSON schema, fallback model chain, and PII redaction before the LLM.

## Project layout

```
app/
  api/classify/route.ts   # POST — OpenRouter classification
  api/tickets/route.ts    # GET list · POST create
  dashboard/page.tsx
  page.tsx                # Compose UI
components/
  ComposeForm.tsx
  TicketDashboard.tsx
  Nav.tsx
lib/
  schemas.ts              # Zod schemas + enums
  store.ts                # In-memory ticket array
  openrouter.ts           # OpenRouter client + local fallback
```
