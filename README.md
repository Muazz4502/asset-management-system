# Fixed Asset Management System (FAMS)

Track every laptop, monitor, chair, and dongle the company has bought,
who has it, and when it was last seen. Replace the spreadsheet that
stopped being accurate two quarters ago.

## What it does

- **Catalog** every fixed asset — category, vendor, purchase date,
  warranty, value.
- **Assign** assets to employees with a paper-trail history (who had
  it before, when it was returned, in what condition).
- **Audit** with periodic check-ins — flag missing items before the
  finance team does.
- **Depreciate** automatically based on configurable schedules per
  category.
- **Report** — total asset value, depreciation curves, top-10 stuff
  that's about to fall out of warranty.

## Stack

- **Backend:** FastAPI · SQLAlchemy · SQLite (or Postgres in prod)
- **Frontend:** React · TypeScript · Vite · Tailwind · TanStack Query
- **Auth:** JWT, role-based (admin / IT / employee)

## Quick start

One command spins up both halves:

```bash
cd fams
./start.sh
```

That installs deps if needed, brings up the FastAPI backend on `:8000`
(API docs at `/docs`), and the Vite frontend on `:5173`. Default
admin login is in `start.sh` — change it on first run.

## Why

Audit season was three weeks of someone walking floor-to-floor with a
laptop, asking "is that monitor yours?" The hardware list lived in
Excel. Nothing reconciled. Building the system once is cheaper than
doing the audit by hand a third time.

## Repo layout

```
fams/
  backend/     FastAPI app
    app/
    requirements.txt
  frontend/    React + Vite SPA
    src/
    package.json
  start.sh     Boot both halves
FAMS_PRD_v1.docx   Original product spec
```

## Status

Internal MVP. Not hardened — auth is JWT but the secret rotation
story is "manual." Don't expose to the public internet without a
reverse proxy + proper secret management. Good enough to replace
the spreadsheet for a 200-person company.
