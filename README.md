# caxton-evals

Public **demo/smoke** harness for [Caxton](https://github.com/breatheco-de) agent skill evals.

Caxton stores results on **Agents → Evals**. This repo owns fixtures, deterministic grading, and optional ingest. It is a showcase of how the loop works — not a blind hiring exam (rubrics are open on purpose).

## How it works

1. Grade fixture candidate outputs against `tasks/*/rubric.json`.
2. Build an ingest payload (`site: null` → Caxton shows **synthetic**).
3. Optionally `POST` to Caxton with a Steward-minted **eval-ingest** token.

`skill_version` on each task is the **exact** pack under test (e.g. `v1.0`). Do not substitute “current pin” when recording results.

## Clone

Prefer a checkout **outside** the Caxton engine repo. If you nest it under website-v3, use the ignored path `/caxton-evals/` at the engine root (never commit harness files into Caxton).

```bash
git clone https://github.com/breatheco-de/caxton-evals.git
cd caxton-evals
npm install
```

## Run example (dry-run by default)

```bash
npm run run-example
```

Prints graded JSON for pass + fail fixtures on both demo tasks. **Does not** call Caxton.

### Ingest (explicit)

1. In Caxton: **Agents → Evals** → mint **eval-ingest** (shown once).
2. Copy `.env.example` → `.env` and set `CAXTON_BASE` + `AGENT_EVAL_INGEST_TOKEN`.
3. Run:

```bash
# load env however you prefer; example:
export CAXTON_BASE="http://localhost:3001"
export AGENT_EVAL_INGEST_TOKEN="…"
npm run run-example -- --ingest
```

Then open **Agents → Evals** and switch the filter to **Synthetic / no site** (or **All sites**). The default **This site** filter hides synthetic rows.

## Layout

```text
src/           grade, ingest, run-example
tasks/writer-core/
  task-structure-pass/   # demo: required headings
  task-no-slop/          # demo: ban filler phrases
```

## Related Caxton docs

In the engine repo: `docs/agent-evals-grok.md`, `docs/agent-skills.md`.
