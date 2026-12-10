import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  AgentEvalCheck,
  AgentEvalRun,
  Outcome,
  Rubric,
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

export function gradeCandidate(
  task: TaskMeta,
  rubric: Rubric,
  candidateText: string,
): { outcome: Outcome; checks: AgentEvalCheck[] } {
  const checks: AgentEvalCheck[] = [];

  for (const rule of rubric.checks) {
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

    checks.push({
      id: rule.id,
      type: "deterministic",
      result: ok ? "pass" : "fail",
      evidence: rule.description ? `${rule.description} — ${evidence}` : evidence,
    });
  }

  const outcome: Outcome = checks.every((c) => c.result === "pass")
    ? "pass"
    : "fail";
  return { outcome, checks };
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
  const suffix = runIdSuffix ?? `${fixtureName.replace(".md", "")}-${started.toISOString()}`;

  if (!task.skill_version?.trim()) {
    throw new Error(`task.json missing skill_version: ${taskDir}`);
  }

  return {
    run_id: `${task.id}-${suffix}`.slice(0, 200),
    site: null,
    skill: task.skill,
    skill_version: task.skill_version,
    task_id: task.id,
    agent_id: task.agent_id,
    outcome,
    checks,
    harness: {
      product: "caxton-evals",
      harness_version: "0.1.0",
    },
    started_at: started.toISOString(),
    finished_at: finished.toISOString(),
    duration_ms: finished.getTime() - started.getTime(),
  };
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
    console.log("Usage: npx tsx src/grade.ts [taskDir] [candidate-pass.md|candidate-fail.md]");
    process.exit(0);
  }
  const taskDir =
    args[0] ??
    path.join(REPO_ROOT, "tasks", "writer-core", "task-structure-pass");
  const fixture = (args[1] as "candidate-pass.md" | "candidate-fail.md") ?? "candidate-pass.md";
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
