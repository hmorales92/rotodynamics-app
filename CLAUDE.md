# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Web application converting Wilpat Inc. rotodynamics Excel spreadsheets into a full-stack app. Built in phases — each phase adds one calculation module reusing the shared architecture.

**Implemented modules:**
1. Vibration Vector Conversion (Hz/CPM domain, displacement/velocity/acceleration)
2. Balancing 1 to 3 Planes (single/two/three-plane rotor balancing with polar vector math)
3. Coupling Draw-Torque & Thrust Load (shrink pressure/torque, tapered coupling draw, thrust bearing loading)

## Commands

### Backend (from `backend/`)
```bash
pip install -r requirements.txt
uvicorn app.main:app --reload          # Dev server on :8000
pytest tests/                          # All tests
pytest tests/test_balancing.py         # Single module tests
pytest tests/test_balancing.py::TestSinglePlaneEnglish::test_sensitivity_nonzero  # Single test
```

### Frontend (from `frontend/`)
```bash
npm install
npm run dev       # Vite dev server on :5173
npm run build         # Type-check (tsc -b) then Vite production build
npm run build:single  # One self-contained file: dist-single/Rotodynamics.html
npm run smoke:single  # Boot that file in jsdom (file:// and http) and check it renders
npm run lint          # ESLint
npm test              # vitest: TS engines vs Python fixtures + UI smoke tests
```

### Engine fixtures (from `backend/`)
```bash
python scripts/export_engine_fixtures.py   # Regenerate frontend/src/lib/__fixtures__/engine-cases.json
```
Run it after changing any Python engine; `tests/test_engine_fixtures.py` fails while the JSON is stale, and `frontend/src/lib/engines.test.ts` checks the TS engines against it.

## Architecture

### Backend

FastAPI with modular structure. Each module lives in `app/modules/<name>/` with four files:
- `constants.py` — unit-specific constants (conversion factors, force constants)
- `models.py` — Pydantic request/response schemas
- `engine.py` — pure calculation functions + orchestrator(s)
- `router.py` — thin FastAPI endpoint(s) that call the engine

Some modules add extra files when needed (e.g., `vector_math.py` for shared polar arithmetic in balancing).

Routers are registered in `app/main.py` under `/api/v1/<module>`. CORS origins in `app/config.py`.

### Frontend

React 19 + TypeScript + Vite + Tailwind CSS v4 (via `@tailwindcss/vite` plugin). Vite proxies `/api` to `localhost:8000`.

Calculations run **client-side** in `lib/<name>Engine.ts` (TypeScript mirror of the Python engine) for instant UI response. The backend serves as source of truth for validation and is not needed by the single-file build.

Routing uses `HashRouter` (falls back to `MemoryRouter` when a browser blocks history on `file://`) so the single HTML file works when opened by double-click. Keep it that way: `BrowserRouter` breaks the single file.

Shared UI components in `components/common/`: `InputField` (yellow-bordered inputs, optional `error`), `ResultField` (orange-bordered result displays), `Card`, `FormActions` (Load example / Clear), `Notice` (warnings), `PolarPlot` (dependency-free SVG polar plot; 0° at top, clockwise). Do not add heavy chart libraries: the single file should stay small (about 300 KB).

Form state uses `hooks/usePersistentForm(key, initial)`: values are kept as typed strings, saved to localStorage (`lib/storage.ts`, safe when storage is blocked) and keyed per unit system (e.g. `coupling:torque:metric`) so English and Metric inputs/defaults stay separate. Parse with `num()` from the same file.

### Dual Unit System

Every module supports English and Metric. `UnitSystemContext` provides a global toggle persisted in localStorage. The `Header` component renders the toggle; all calculation components read from the context.

## Adding a New Module

### Backend
1. Create `app/modules/<name>/` with `constants.py`, `models.py`, `engine.py`, `router.py`
2. Register router in `main.py`: `app.include_router(router, prefix="/api/v1/<name>", tags=["<name>"])`
3. Add tests in `tests/test_<name>.py`

### Frontend
1. Create `components/<name>/` with page component(s)
2. Mirror the Python engine in `lib/<name>Engine.ts`
3. Add TypeScript interfaces in `types/<name>.ts`
4. Three wiring points:
   - `App.tsx` — add `<Route path="/<name>" element={<Page />} />`
   - `Sidebar.tsx` — add entry to `modules` array
   - `AppLayout.tsx` — add entry to `PAGE_TITLES` record

## Key Patterns

- **Engine functions are pure**: no side effects, no I/O. Directly testable and mirrorable in TypeScript.
- **Test values come from Excel**: all test assertions use `pytest.approx` with relative tolerance (`rel=1e-3`). Always validate against the source Excel.
- **Polar vector math gotcha**: `atan2` can return ~360.0 instead of 0.0 for angles near zero due to floating point. Tests should use `a % 360 == approx(0.0)` instead of `a == approx(0.0)`.
- **TypeScript type safety**: avoid `as Record<string, T>` casts on typed interfaces — use explicit field access instead.
- **Balancing variants**: two-plane variants A/B/C differ only in C-matrix computation; the sensitivity matrix, Cramer's rule, and force logic are identical after that step.
- **Force constants**: English = 4000, Metric = 29900. Formula: `Force = W_grams * R * (RPM / K)^2`.
- **Balancing diagnostics**: single plane returns `trial_effect_ratio` (|C|/|Ac|); 2/3 planes return `condition_index` (Hadamard ratio |det S| / prod(row norms), 0..1). The UI warns below 0.3 and 0.2 respectively (rules of thumb). All planes return `weight_add_keep_trial*` (Wa − W). `split_weight` / `splitWeight` splits a weight between two of N equally spaced holes.
- **Three-plane Cramer's rule**: each numerator replaces one column of S with A; `tests/test_balancing_synthetic.py` checks S·U = A on synthetic rotors. Keep that test when touching the solver.
- **Excel constants are kept as-is** (63000 HP factor, 9548.8 kW factor) so results match the spreadsheets; don't "fix" them silently.
