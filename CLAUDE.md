# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Web application converting 9 Wilpat Inc. rotodynamics Excel spreadsheets into a full-stack app. Built in phases — each phase adds one calculation module reusing the shared architecture.

## Commands

### Backend (from `backend/`)
```bash
pip install -r requirements.txt
uvicorn app.main:app --reload          # Dev server on :8000
pytest tests/                          # All tests
pytest tests/test_vibration_vector.py  # Single module tests
pytest tests/test_vibration_vector.py::TestCalculateEnglishHz::test_velocity  # Single test
```

### Frontend (from `frontend/`)
```bash
npm install
npm run dev       # Vite dev server on :5173
npm run build     # Type-check (tsc -b) then Vite production build
npm run lint      # ESLint
```

## Architecture

**Backend**: FastAPI with modular structure. Each rotodynamics module lives in `app/modules/<module_name>/` with four files:
- `constants.py` — conversion constants keyed by `(unit_system, freq_unit)` tuple
- `models.py` — Pydantic request/response schemas
- `engine.py` — pure calculation functions + `calculate()` orchestrator
- `router.py` — thin FastAPI endpoint(s) that call the engine

Routers are registered in `app/main.py` under `/api/v1/`. CORS origins in `app/config.py`.

**Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 (via `@tailwindcss/vite` plugin). Vite proxies `/api` to `localhost:8000` so the frontend calls the backend transparently during development.

Calculations run **client-side** in `lib/vibrationEngine.ts` (mirror of the Python engine) for instant UI response. The backend serves as source of truth for validation and future batch/report features.

**Dual unit system**: Every module supports English and Metric units. `UnitSystemContext` provides a global toggle persisted in localStorage. Constants dictionaries are keyed by `(unit_system, freq_unit)` — always select constants using this tuple pattern.

## Adding a New Module

1. Backend: create `app/modules/<name>/` with `constants.py`, `models.py`, `engine.py`, `router.py`; register router in `main.py`
2. Frontend: create `components/<name>/` page component; mirror engine in `lib/<name>Engine.ts`; add route in `App.tsx` and nav entry in `Sidebar.tsx`
3. Tests: validate against source Excel values using `pytest.approx` with relative tolerance

## Key Patterns

- **Engine functions are pure**: no side effects, no I/O. All conversion functions take `(freq, amplitude, constant)` and return a float. This makes them directly testable and mirrorable in TypeScript.
- **Phase wrapping**: phase angles wrap within [0°, 360°) using conditional add/subtract — not modular arithmetic. The wrapping logic must match the Excel spreadsheet behavior exactly.
- **Test values come from Excel**: all test assertions use `pytest.approx` with relative tolerance. When adding new modules, always validate against the source Excel.
- **Alternate units**: every conversion result includes both primary and alternate unit values (English↔Metric), using `UNIT_FACTORS` for simple multiplication/division.
