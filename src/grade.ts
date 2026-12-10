import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  AgentEvalCheck,
  AgentEvalRun,
  Outcome,
  Rubric,
  RubricCheck,
  TaskMeta,
} from "./types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "..");

export function loadJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

export function loadText(filePath: string): string {
  return fs.readFileSync(filePath, "utf8");
}

/** Extract ```label ... ``` body (first match). */
export function extractJsonFence(
  text: string,
  label: string,
): { ok: true; value: unknown } | { ok: false; evidence: string } {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(
    "```" + escaped + "\\s*\\n([\\s\\S]*?)\\n```",
    "i",
  );
  const match = text.match(re);
  if (!match?.[1]) {
    return {
      ok: false,
      evidence: `missing fenced block \`\`\`${label}\`\`\``,
    };
  }
  try {
    return { ok: true, value: JSON.parse(match[1].trim()) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, evidence: `invalid JSON in \`\`\`${label}\`\`\`: ${msg}` };
  }
}

function gradeJsonContract(
  rule: RubricCheck,
  candidateText: string,
): { ok: boolean; evidence: string } {
  const label = rule.json_fence!;
  const extracted = extractJsonFence(candidateText, label);
  if (!extracted.ok) {
    return { ok: false, evidence: extracted.evidence };
  }

  const value = extracted.value;
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return {
      ok: false,
      evidence: `\`\`\`${label}\`\`\` JSON must be an object`,
    };
  }
  const obj = value as Record<string, unknown>;
  const parts: string[] = [`parsed \`\`\`${label}\`\`\``];

  if (rule.json_required_keys?.length) {
    const missing = rule.json_required_keys.filter((k) => !(k in obj));
    if (missing.length) {
      return {
        ok: false,
        evidence: `missing keys: ${missing.join(", ")}`,
      };
    }
    parts.push(`keys present: ${rule.json_required_keys.join(", ")}`);
  }

  if (rule.json_nonempty?.length) {
    const empty = rule.json_nonempty.filter((k) => {
      const v = obj[k];
      return typeof v !== "string" || !v.trim();
    });
    if (empty.length) {
      return {
        ok: false,
        evidence: `empty or non-string keys: ${empty.join(", ")}`,
      };
    }
    parts.push(`nonempty: ${rule.json_nonempty.join(", ")}`);
  }

  if (rule.json_equals && Object.keys(rule.json_equals).length) {
    for (const [k, expected] of Object.entries(rule.json_equals)) {
      if (!(k in obj)) {
        return { ok: false, evidence: `json_equals missing key: ${k}` };
      }
      const actual = obj[k];
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        return {
          ok: false,
          evidence: `json_equals ${k}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
        };
      }
    }
    parts.push(
      `equals: ${Object.entries(rule.json_equals)
        .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
        .join(", ")}`,
    );
  }

  return { ok: true, evidence: parts.join("; ") };
}

function gradeStringRules(
  rule: RubricCheck,
  candidateText: string,
): { ok: boolean; evidence: string } {
  const hay = rule.ignore_case ? candidateText.toLowerCase() : candidateText;
  let ok = true;
  let evidence = "";

  if (rule.must_include !== undefined) {
    const needle = rule.ignore_case
      ? rule.must_include.toLowerCase()
      : rule.must_include;
    ok = hay.includes(needle);
    evidence = ok
      ? `found must_include: ${JSON.stringify(rule.must_include)}`
      : `missing must_include: ${JSON.stringify(rule.must_include)}`;
  }

  if (ok && rule.must_not_include !== undefined) {
    const needle = rule.ignore_case
      ? rule.must_not_include.toLowerCase()
      : rule.must_not_include;
    ok = !hay.includes(needle);
    evidence = ok
      ? `absent must_not_include: ${JSON.stringify(rule.must_not_include)}`
      : `found forbidden: ${JSON.stringify(rule.must_not_include)}`;
  }

  if (!evidence) {
    evidence = "no string rules on check";
  }
  return { ok, evidence };
}

export function gradeCandidate(
  task: TaskMeta,
  rubric: Rubric,
  candidateText: string,
): { outcome: Outcome; checks: AgentEvalCheck[] } {
  const checks: AgentEvalCheck[] = [];

  for (const rule of rubric.checks) {
    let ok = true;
    let evidence = "";

    if (rule.json_fence) {
      const result = gradeJsonContract(rule, candidateText);
      ok = result.ok;
      evidence = result.evidence;
    } else {
      const result = gradeStringRules(rule, candidateText);
      ok = result.ok;
      evidence = result.evidence;
    }

    checks.push({
      id: rule.id,
      type: "deterministic",
      result: ok ? "pass" : "fail",
      description: rule.description,
      evidence: rule.description ? `${rule.description} — ${evidence}` : evidence,
    });
  }

  const outcome: Outcome = checks.every((c) => c.result === "pass")
    ? "pass"
    : "fail";
  return { outcome, checks };
}

function buildRun(opts: {
  task: TaskMeta;
  outcome: Outcome;
  checks: AgentEvalCheck[];
  runIdSuffix: string;
  site: string | null;
  expected_outcome?: Outcome;
  fixture?: string;
  source?: string;
}): AgentEvalRun {
  const { task } = opts;
  if (!task.skill_version?.trim()) {
    throw new Error(`task.json missing skill_version: ${task.id}`);
  }

  const started = new Date();
  const finished = started;

  return {
    run_id: `${task.id}-${opts.runIdSuffix}`.slice(0, 200),
    site: opts.site,
    skill: task.skill,
    skill_version: task.skill_version,
    task_id: task.id,
    agent_id: task.agent_id,
    outcome: opts.outcome,
    ...(opts.expected_outcome !== undefined
      ? { expected_outcome: opts.expected_outcome }
      : {}),
    task: {
      title: task.title,
      summary: task.summary,
      prompt: task.prompt,
      kind: task.kind,
      notes: task.notes,
    },
    checks: opts.checks,
    harness: {
      product: "caxton-evals",
      harness_version: "0.1.0",
      ...(opts.fixture ? { fixture: opts.fixture } : {}),
      ...(opts.source ? { source: opts.source } : {}),
    },
    started_at: started.toISOString(),
    finished_at: finished.toISOString(),
    duration_ms: 0,
  };
}

export function gradeTaskFixture(
  taskDir: string,
  fixtureName: "candidate-pass.md" | "candidate-fail.md",
  runIdSuffix?: string,
): AgentEvalRun {
  const task = loadJson<TaskMeta>(path.join(taskDir, "task.json"));
  const rubric = loadJson<Rubric>(path.join(taskDir, "rubric.json"));
  const candidatePath = path.join(taskDir, "fixtures", fixtureName);
  const text = loadText(candidatePath);
  const started = new Date();
  const { outcome, checks } = gradeCandidate(task, rubric, text);
  const finished = new Date();
  const suffix =
    runIdSuffix ?? `${fixtureName.replace(".md", "")}-${started.toISOString()}`;

  const expected_outcome: Outcome =
    fixtureName === "candidate-pass.md" ? "pass" : "fail";

  const run = buildRun({
    task,
    outcome,
    checks,
    runIdSuffix: suffix,
    site: null,
    expected_outcome,
    fixture: fixtureName,
  });
  run.started_at = started.toISOString();
  run.finished_at = finished.toISOString();
  run.duration_ms = finished.getTime() - started.getTime();
  return run;
}

/** Grade a real agent output file (no expected_outcome). */
export function gradeAgentOutput(
  taskDir: string,
  candidatePath: string,
  opts?: { site?: string | null; runIdSuffix?: string },
): AgentEvalRun {
  const task = loadJson<TaskMeta>(path.join(taskDir, "task.json"));
  const rubric = loadJson<Rubric>(path.join(taskDir, "rubric.json"));
  const text = loadText(candidatePath);
  const started = new Date();
  const { outcome, checks } = gradeCandidate(task, rubric, text);
  const finished = new Date();
  const baseName = path.basename(candidatePath).replace(/\.md$/i, "");
  const suffix =
    opts?.runIdSuffix ?? `agent-${baseName}-${started.toISOString()}`;

  const run = buildRun({
    task,
    outcome,
    checks,
    runIdSuffix: suffix,
    site: opts?.site === undefined ? null : opts.site,
    source: "agent-output",
  });
  run.started_at = started.toISOString();
  run.finished_at = finished.toISOString();
  run.duration_ms = finished.getTime() - started.getTime();
  return run;
}

export function listDemoTaskDirs(): string[] {
  const base = path.join(REPO_ROOT, "tasks", "writer-core");
  return fs
    .readdirSync(base, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => path.join(base, d.name))
    .filter((dir) => fs.existsSync(path.join(dir, "task.json")));
}

/** CLI: npx tsx src/grade.ts [taskDir] [fixture] */
async function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--help" || args[0] === "-h") {
    console.log(
      "Usage: npx tsx src/grade.ts [taskDir] [candidate-pass.md|candidate-fail.md]",
    );
    process.exit(0);
  }
  const taskDir =
    args[0] ??
    path.join(REPO_ROOT, "tasks", "writer-core", "task-structure-pass");
  const fixture =
    (args[1] as "candidate-pass.md" | "candidate-fail.md") ??
    "candidate-pass.md";
  const run = gradeTaskFixture(taskDir, fixture, "cli");
  console.log(JSON.stringify(run, null, 2));
}

const isDirect =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirect) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
