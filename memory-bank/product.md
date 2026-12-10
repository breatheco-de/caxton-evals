# Product context

PM-facing product truth for **caxton-evals**. Engineering detail lives in [engineering.md](engineering.md).

---

## 1. What it is

A public **demo/smoke + contract harness** for Caxton agent skill evals: grade fixture or real agent markdown against open rubrics, build ingest payloads, and optionally POST results so they appear under **Agents → Evals**. Layer 1 = wiring smoke; layer 2 = Writer `eval_report` output-shape contracts. CMS state asserts are still out of scope.

---

## 2. Why now

Agent skills need a visible, reproducible feedback loop: “did this version of the skill pass these tasks?” Teams and partners need something they can clone, run dry, and optionally wire into Caxton without treating every demo as a high-stakes assessment. Open rubrics + synthetic ingest make the wiring teachable and trustworthy.

---

## 3. Value proposition

Prove and demonstrate the agent-skill eval loop — grade → payload → (optional) Caxton Evals — with fixtures you can read and re-run before real skill packs or site-scoped assessments matter.

---

## 4. Who it’s for

| Layer | Who |
|--------|-----|
| **Company buyers** | Orgs adopting Caxton who need a reference harness for agent evals |
| **Individual buyers/users** | Stewards, platform engineers, and skill authors validating ingest + UI |
| **Beachhead (priority)** | Caxton / 4Geeks platform teams dogfooding Agents → Evals with writer-core demos |
| **Long-tail / vision** | External partners cloning the pattern for their own skill packs and rubrics |

---

## 5. Jobs to be done

- Company: Show that Caxton evals ingest and filter correctly (including synthetic).
- Individual: Grade pass/fail fixtures locally without calling Caxton; ingest when ready.
- Individual: Grade a real Writer reply file with `grade-eval` against the `eval_report` contract.
- In-session learner / author: Understand task + rubric + run shape by reading open demo tasks.

---

## 6. Product principles

- **Open demos** — rubrics and fixtures are public on purpose; this is wiring, not a blind exam.
- **Expected fails are labeled** — intentional fail fixtures carry `expected_outcome` so Caxton shows **fail (expected)**, not a scary bare fail.
- **Tasks explain themselves** — each task carries `title` / `summary` / `prompt` so Caxton can show an info popover on Results.
- **Measurable agent reports** — each skill under test defines an output contract; Writer beachhead uses fenced `eval_report` JSON.
- **Evaluator grades any agent** — maps requests to `tasks/<skill>/<task-id>/`; Writer first, more folders later; no task folder → stop, do not invent rubrics.
- **Evaluator reports to agents with evals** — outcomes go to the graded swarm agents (and Orchestrator when coordinating), not a personal name.
- **Evaluator is a swarm peer** — type `evaluator` / instance `evaluator-caxton` / skill `evaluator-core`; a Grok bot runs this harness.
- **Exact skill versions** — record the skill pack under test (`skill_version`), never a vague “current.”
- **Dry-run first** — ingest is explicit and token-gated.
- **Synthetic clarity** — `site: null` runs must be filterable as Synthetic / no site in Caxton.
- **Stay outside the engine** — harness lives in its own repo (or ignored nest path), not mixed into Caxton commits.

---

## 7. Scope

**In:** Deterministic grading for demo + contract tasks under `tasks/writer-core/`; `must_include` / `must_not_include` and JSON fence contract rules; `grade-eval` for real agent files; typed `AgentEvalRun` payloads; optional ingest to Caxton.

**Out (TBD):** CMS/proposal state asserts; ephemeral Caxton CI; LLM-as-judge; skills-read download flows; blind hiring exams.

---

## 8. Success

Qualitative today: clone → `npm run run-example` prints coherent pass/fail runs; with token, `--ingest` shows synthetic rows in Agents → Evals. Metrics stubs until instrumented (ingest success rate, time-to-first-synthetic-row, fixture coverage per skill).
