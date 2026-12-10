# caxton-evals

Public **demo/smoke + contract** harness for [Caxton](https://github.com/breatheco-de) agent skill evals.

Caxton stores results on **Agents → Evals**. This repo owns fixtures, deterministic grading, and optional ingest. Rubrics are open on purpose (wiring showcase, not a blind hiring exam).

## How it works

1. Grade fixture or real agent markdown against `tasks/*/rubric.json`.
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

Prints a short smoke report: each fixture’s outcome vs expected (pass fixtures must pass, fail fixtures must fail). Exit `0` only when all match. **Does not** call Caxton.

Ingested runs include `expected_outcome` so Caxton can show **fail (expected)** for intentional fail fixtures.

```bash
npm run run-example -- --json    # also dump the ingest payload
```

### Ingest (explicit)

1. In Caxton: **Agents → Evals** → mint **eval-ingest** (shown once).
2. Copy `.env.example` → `.env` and set `CAXTON_BASE` + `AGENT_EVAL_INGEST_TOKEN`.
   The runner loads `.env` automatically (shell `export` still works and wins if set).
3. Run:

```bash
npm run run-example -- --ingest
```

Then open **Agents → Evals** and switch the filter to **Synthetic / no site** (or **All sites**). The default **This site** filter hides synthetic rows.

## Output-shape contract (Writer)

Layer-2 evals require a machine-readable fence so Grok replies are measurable. Writer notifies must end with:

````markdown
## Draft
...

```eval_report
{
  "idea_id": "...",
  "edits_id": "...",
  "slug": "...",
  "locale": "en",
  "keyword": "...",
  "changed": "one line",
  "blockers": "none",
  "did_apply_or_publish": false
}
```
````

Rubric rules can use `json_fence`, `json_required_keys`, `json_equals`, and `json_nonempty` (see `task-eval-report-shape`).

### Grade a real agent file (optional / manual)

If you already have the Writer’s reply saved as a `.md` file:

```bash
npm run grade-eval -- tasks/writer-core/task-eval-report-shape ./reply.md --ingest
```

Real agent runs omit `expected_outcome` (Caxton shows bare pass/fail).

## Evaluator agent (swarm)

In Caxton CMS the Evaluator is a formal swarm type: **Evaluator: Caxton** (`evaluator-caxton`), skill **evaluator-core**. It appears on the Agents org chart with Auditor / Webmaster peers.

You should not grade by hand. A Grok bot pinned to **evaluator-core** runs this repo and reports results.

It grades **any agent** that has tasks under `tasks/<skill>/<task-id>/`. Writer is the beachhead; Ideator, Reviewer, etc. get their own folders the same way.

### What the evaluator does

1. Learns **who** to grade and **which task** (from you or the Orchestrator).
2. Saves that agent’s output to a temp `.md` file.
3. Runs `grade-eval` on `tasks/<skill>/<task-id>/` and optionally `--ingest`.
4. Reports who/what, pass/fail, and what failed to the **swarm agents that have those evals** (and the Orchestrator when it coordinated the run).

### How it picks the task

```text
tasks/<skill-id>/<task-id>/
```

- Example today: `tasks/writer-core/task-eval-report-shape`
- Later: `tasks/ideator-core/...`, `tasks/orchestrator-core/...`, etc.
- No folder for that agent yet → Evaluator stops and says the task is missing (does not invent rubrics).

### One-time setup on that bot

1. Clone this repo and run `npm install`.
2. In Caxton: **Agents → Evals** → mint **eval-ingest** (shown once).
3. Copy `.env.example` → `.env` and set `CAXTON_BASE` + `AGENT_EVAL_INGEST_TOKEN`.
4. Do **not** give this bot a content-writing CMS connector.

### Commands

Smoke:

```bash
npm run run-example -- --ingest
```

Grade anyone (save their output to `reply.md` first):

```bash
npm run grade-eval -- <taskDir> ./reply.md --ingest
```

Writer beachhead example:

```bash
npm run grade-eval -- tasks/writer-core/task-eval-report-shape ./reply.md --ingest
```

### What to report back

- Who / skill / task
- Pass or fail + failed checks
- Ingest ok or error
- Caxton: **Agents → Evals** → **Synthetic / no site** (or **All sites**)
- Send that summary to the **agents under test** (anyone with evals in this run), not to a named person

## Layout

```text
src/           grade, grade-eval, ingest, run-example, report
tasks/
  <skill-id>/              # one folder per skill under test
    <task-id>/             # task.json + rubric.json + optional fixtures
  writer-core/             # beachhead
    task-structure-pass/   # demo: required headings
    task-no-slop/          # demo: ban filler phrases
    task-eval-report-shape/# contract: eval_report JSON fence
```

## Related Caxton docs

In the engine repo: `docs/agent-evals-grok.md`, `docs/agent-skills.md`.
