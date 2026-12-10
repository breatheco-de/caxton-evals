/**
 * Demo/smoke runner: grade fixture candidates for both writer-core tasks.
 * Default: colored smoke report (dry-run). Pass --json for raw payload.
 * Pass --ingest to POST to Caxton (requires CAXTON_BASE + AGENT_EVAL_INGEST_TOKEN).
 */
import path from "node:path";
import { gradeTaskFixture, listDemoTaskDirs } from "./grade.ts";
import { ingestRuns } from "./ingest.ts";
import { loadEnvFile } from "./load-env.ts";
import {
  c,
  printHint,
  printSmokeReport,
  type FixtureName,
  type GradedCase,
} from "./report.ts";
import type { AgentEvalRun, Outcome } from "./types.ts";

function expectedForFixture(fixture: FixtureName): Outcome {
  return fixture === "candidate-pass.md" ? "pass" : "fail";
}

async function main() {
  loadEnvFile();

  const doIngest = process.argv.includes("--ingest");
  const wantJson = process.argv.includes("--json");
  const dirs = listDemoTaskDirs();
  if (dirs.length === 0) {
    console.error(c.red("No tasks found under tasks/writer-core/"));
    process.exit(1);
  }

  if (doIngest) {
    const missing: string[] = [];
    if (!process.env.CAXTON_BASE?.trim()) missing.push("CAXTON_BASE");
    if (!process.env.AGENT_EVAL_INGEST_TOKEN?.trim()) {
      missing.push("AGENT_EVAL_INGEST_TOKEN");
    }
    if (missing.length) {
      console.error(
        c.red(
          `Missing ${missing.join(" + ")} — set them in .env (see .env.example).`,
        ),
      );
      process.exit(1);
    }
  }

  const cases: GradedCase[] = [];
  const runs: AgentEvalRun[] = [];
  const stamp = Date.now().toString(36);

  for (const dir of dirs) {
    for (const fixture of ["candidate-pass.md", "candidate-fail.md"] as const) {
      const run = gradeTaskFixture(
        dir,
        fixture,
        `${stamp}-${fixture.replace(".md", "")}`,
      );
      runs.push(run);
      cases.push({
        taskId: path.basename(dir),
        fixture,
        expected: expectedForFixture(fixture),
        outcome: run.outcome,
        checks: run.checks,
      });
    }
  }

  const smokeOk = printSmokeReport(cases);

  if (wantJson) {
    console.log(c.dim("  ── json ──"));
    console.log(JSON.stringify({ runs }, null, 2));
    console.log();
  }

  if (!doIngest) {
    printHint([
      "[dry-run] Graded locally only.",
      "Re-run with --ingest to POST to Caxton.",
      "Use --json to also dump the ingest payload.",
      "After ingest: Agents → Evals → Synthetic / no site.",
    ]);
    process.exit(smokeOk ? 0 : 1);
  }

  const result = await ingestRuns(runs);
  if (result.ok) {
    console.error(
      `  ${c.bgGreen(c.bold(" INGEST OK "))}  ${c.dim(`HTTP ${result.status}`)}`,
    );
    console.error(
      c.dim(
        "  Posted. In Caxton: Agents → Evals → filter “Synthetic / no site”.",
      ),
    );
  } else {
    console.error(
      `  ${c.bgRed(c.bold(" INGEST FAIL "))}  ${c.dim(`HTTP ${result.status}`)}`,
    );
    console.error(JSON.stringify(result.body, null, 2));
    process.exit(1);
  }

  if (wantJson) {
    console.error(JSON.stringify(result.body, null, 2));
  }

  process.exit(smokeOk ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
