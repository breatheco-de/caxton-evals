/** Shape aligned with Caxton shared/agent-eval-schema.ts ingest payload. */

export type CheckResult = "pass" | "fail";

export interface AgentEvalCheck {
  id: string;
  type?: "deterministic" | "judge";
  result: CheckResult;
  /** Human label for UI (what this check is for) */
  description?: string;
  evidence?: string;
}

export type Outcome = "pass" | "fail" | "unsafe_fail";

export interface AgentEvalTaskInfo {
  title?: string;
  /** What the task is trying to verify */
  summary?: string;
  prompt?: string;
  kind?: string;
  notes?: string;
}

export interface AgentEvalRun {
  run_id: string;
  site: string | null;
  skill: string;
  skill_version: string;
  task_id: string;
  agent_id: string;
  outcome: Outcome;
  /**
   * When set, Caxton can label matching fails as “fail (expected)”
   * (demo/smoke fixtures). Actual grade stays in `outcome`.
   */
  expected_outcome?: Outcome;
  /** Human-facing task copy for Caxton Results popovers */
  task?: AgentEvalTaskInfo;
  checks: AgentEvalCheck[];
  harness?: {
    product?: string;
    harness_version?: string;
    /** Fixture filename when graded from checked-in samples */
    fixture?: string;
    [key: string]: unknown;
  };
  started_at?: string;
  finished_at?: string;
  duration_ms?: number;
}

export interface TaskMeta {
  id: string;
  skill: string;
  /** Exact version under test — must be echoed on ingest (not “current pin”). */
  skill_version: string;
  agent_id: string;
  prompt: string;
  /** demo/smoke = wiring showcase; eval = production-style contract task */
  kind: "demo" | "smoke" | "eval";
  title?: string;
  /** What this task is trying to verify (shown in Caxton) */
  summary?: string;
  notes?: string;
}

export interface RubricCheck {
  id: string;
  /** Substring that must appear (case-sensitive unless ignore_case). */
  must_include?: string;
  /** Substring that must NOT appear. */
  must_not_include?: string;
  ignore_case?: boolean;
  description?: string;
  /**
   * Extract a fenced JSON block labeled with this language tag
   * (e.g. `eval_report` for ```eval_report ... ```).
   * When set, json_* rules apply to the parsed object.
   */
  json_fence?: string;
  /** Keys that must exist on the parsed JSON object. */
  json_required_keys?: string[];
  /** Shallow equality: each key must equal the given value. */
  json_equals?: Record<string, unknown>;
  /** Keys whose string values must be non-empty after trim. */
  json_nonempty?: string[];
}

export interface Rubric {
  checks: RubricCheck[];
}
