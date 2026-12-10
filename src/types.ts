/** Shape aligned with Caxton shared/agent-eval-schema.ts ingest payload. */

export type CheckResult = "pass" | "fail";

export interface AgentEvalCheck {
  id: string;
  type?: "deterministic" | "judge";
  result: CheckResult;
  evidence?: string;
}

export type Outcome = "pass" | "fail" | "unsafe_fail";

export interface AgentEvalRun {
  run_id: string;
  site: string | null;
  skill: string;
  skill_version: string;
  task_id: string;
  agent_id: string;
  outcome: Outcome;
  checks: AgentEvalCheck[];
  harness?: {
    product?: string;
    harness_version?: string;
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
  /** demo/smoke = wiring showcase, not a blind hiring exam */
  kind: "demo" | "smoke";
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
}

export interface Rubric {
  checks: RubricCheck[];
}
