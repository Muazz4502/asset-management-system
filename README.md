# 💻 FAMS — Fixed Asset Management System

> Track every laptop, monitor, chair, and dongle the company has
> bought, who has it, and when it was last seen.
> Replace the spreadsheet that stopped being accurate two quarters ago.

## A scene from audit day

```
IT: "Is that monitor yours?"
Engineer: "I think so?"
IT: "Cool. Sign here."
IT (internally): "I have 211 more of these to ask."
```

Three weeks of that, twice a year. Everyone hates it. The spreadsheet
is wrong by month two. **That's what this replaces.**

## What it does

🗂️ **Catalog** — every fixed asset gets a row: category, vendor,
purchase date, warranty end, value, condition.

👥 **Assign** — hand it to an employee. The history is permanent.
Who had it before, when it came back, in what shape.

✅ **Audit** — schedule periodic check-ins. Employees confirm "yep,
still have my laptop" via a one-click link. Things that go
unconfirmed surface to IT before finance asks.

📉 **Depreciate** — configurable schedules per category. Laptops on
a 3-year curve. Furniture on 7. Reports run themselves.

📊 **Report** — total asset value, depreciation curves, the top 10
things about to fall out of warranty.

## Stack

| Layer | Tech |
|---|---|
| Backend | FastAPI · SQLAlchemy · SQLite (or Postgres in prod) |
| Frontend | React · TypeScript · Vite · Tailwind · TanStack Query |
| Auth | JWT, role-based (admin / IT / employee) |

## Spinning it up

One command brings up both halves:

```bash
cd fams
./start.sh
```

```
🚀 Starting FAMS...
📦 Setting up Python virtual environment...
📦 Installing frontend dependencies...
──────────────────────────────────────────
 Backend  →  http://localhost:8000
 Frontend →  http://localhost:5173
 API Docs →  http://localhost:8000/docs
──────────────────────────────────────────
```

Default admin login is in `start.sh`. **Change it on first run.**

## Repo layout

```
fams/
├── backend/
│   ├── app/                FastAPI routers, models, services
│   └── requirements.txt
├── frontend/
│   ├── src/                React + Vite SPA
│   └── package.json
└── start.sh                boots both halves with one command

FAMS_PRD_v1.docx            original product spec, kept for context
```

## ⚠️ Honest status

Internal MVP. Good enough to replace the spreadsheet at a 200-person
company. **NOT hardened for the public internet.**

- JWT signing key is `.env`, no rotation story
- No CSRF on the backend (assumed same-origin SPA)
- File upload (asset photos) writes to local disk; no S3
- Audit reminder uses local SMTP — replace with SES/SendGrid for prod

If you fork this, lock down the deployment before pointing DNS at it.

## Why I built it

The audit was the third complete waste of the IT lead's quarter.
Once the spreadsheet exists, it stops being accurate. Once the
system exists, it just works.

Building once is cheaper than auditing twice.

---

*Side benefit: I never have to ask "where did that monitor go" again.*
