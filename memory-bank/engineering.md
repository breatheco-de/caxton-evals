# Engineering Overview

**caxton-evals** — a public demo/smoke + contract harness that deterministically grades fixture or real agent markdown and optionally ingests results into Caxton’s Agents → Evals surface.

This document showcases system design, patterns, and craft. Pair with [product.md](product.md) for product context.

---

## 1. Architectural thesis

Caxton’s agent-skill eval loop needs a **standalone, inspectable harness** that lives outside the engine repo: fixtures + rubrics + a typed ingest payload. This package owns that loop end-to-end without coupling to Caxton’s runtime.

The boldest design choice is **schema-aligned, deterministic grading first**: rubrics are open JSON (`must_include` / `must_not_include`, plus `json_fence` contract rules), outcomes are fail-closed on any failed check, and ingest is opt-in (`--ingest`) so dry-run is the default safety posture. `skill_version` is pinned exactly on each task and echoed on ingest — no “current pin” substitution. Layer 2 contract evals parse a Writer `eval_report` fence so free-form chat is not the measurement surface.

---

## 2. System at a glance

```text
fixtures | agent .md  +  task.json + rubric.json
        ↓
   gradeCandidate / gradeTaskFixture / gradeAgentOutput
        ↓
   AgentEvalRun (site null or --site=…)
        ↓ (optional --ingest)
   POST /api/admin/agent-evals/ingest  (Bearer eval-ingest token)
        ↓
   Caxton Agents → Evals
```

### Topology

| Package / path | Responsibility |
|----------------|----------------|
| `src/types.ts` | Ingest/run shapes aligned with Caxton `agent-eval-schema` |
| `src/grade.ts` | Load task/rubric; string + JSON-fence deterministic checks |
| `src/grade-eval.ts` | CLI: grade a real agent output file |
| `src/ingest.ts` | Auth’d POST of one or many runs to Caxton |
| `src/run-example.ts` | Smoke: grade pass+fail fixtures for all writer-core tasks |
| `tasks/writer-core/*` | Demo + contract tasks (structure, no-slop, eval_report) |

**Tooling:** TypeScript (ESM), Node ≥20, `tsx` for scripts, no runtime deps beyond the platform `fetch`. Config via `CAXTON_BASE` + `AGENT_EVAL_INGEST_TOKEN` (see `.env.example`).

---

## 3. Principles & patterns

1. **Schema-driven contracts** — `AgentEvalRun` / `TaskMeta` / `Rubric` mirror Caxton’s ingest schema so payloads stay compatible.
2. **Deterministic grading** — substring include/exclude plus JSON fence contract rules (`json_required_keys`, `json_equals`, `json_nonempty`); check type tagged `"deterministic"` (judge path reserved).
3. **Fail-closed outcomes** — any failed check → `outcome: "fail"`; missing `skill_version` throws before ingest shape is built.
4. **Synthetic by default** — `site: null` so Caxton labels runs as synthetic; `grade-eval --site=` for real sites later.
5. **Opt-in side effects** — dry-run prints report; ingest requires explicit `--ingest` plus Steward-minted token.
6. **Harness metadata** — runs stamp `harness.product` / `harness_version` / `fixture` or `source: agent-output`.
7. **Expected vs actual** — demo fixtures set `expected_outcome`; real `grade-eval` runs omit it.

---

## 4. How product modes / domain goals are enforced

| Product intent | Runtime policy |
|----------------|----------------|
| Demo/smoke showcase (not blind hiring) | `kind: "demo" \| "smoke"`; rubrics open in-repo |
| Output-shape contract | `kind: "eval"`; Writer `eval_report` fence; `grade-eval` |
| Exact skill under test | Required `skill_version` on `task.json`, copied onto each run |
| Safe local iteration | Default dry-run; secrets only for ingest |
| Synthetic vs site-scoped results | `site: null` by default; `--site=` on grade-eval |

---

## 5. Reliability, security, operability

- **Secrets boundary:** ingest token and base URL from env only; never committed (`.env.example` documents names).
- **Auth:** Bearer `AGENT_EVAL_INGEST_TOKEN` on admin ingest endpoint.
- **Contracts:** missing base/token throws; non-OK HTTP exits non-zero after printing status/body.
- **Repo hygiene:** prefer checkout outside the Caxton engine; nested use under website-v3 via ignored `/caxton-evals/` path.

---

## 6. What this stack signals

- Clear domain boundary between harness and engine.
- Productized agent-eval loop with inspectable fixtures.
- Assessment literacy: open rubrics for demos, version-pinned skills.
- Integration pragmatism: typed payload + optional POST, no heavy framework.
- Operational clarity: dry-run default, synthetic filter guidance, harness provenance.

---

## Further reading

| Doc | Audience |
|-----|----------|
| [product.md](product.md) | PM product context |
| [../README.md](../README.md) | Clone, run, ingest how-to |
| Caxton engine: `docs/agent-evals-grok.md`, `docs/agent-skills.md` | Platform evals & skills |
