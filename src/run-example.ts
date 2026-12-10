/**
 * Demo/smoke runner: grade fixture candidates for both writer-core tasks.
 * Default: dry-run (print JSON only).
 * Pass --ingest to POST to Caxton (requires CAXTON_BASE + AGENT_EVAL_INGEST_TOKEN).
 */
import { gradeTaskFixture, listDemoTaskDirs } from "./grade.ts";
import { ingestRuns } from "./ingest.ts";
import type { AgentEvalRun } from "./types.ts";

async function main() {
  const doIngest = process.argv.includes("--ingest");
  const dirs = listDemoTaskDirs();
  if (dirs.length === 0) {
    console.error("No tasks found under tasks/writer-core/");
    process.exit(1);
  }

  const runs: AgentEvalRun[] = [];
  const stamp = Date.now().toString(36);

  for (const dir of dirs) {
    for (const fixture of ["candidate-pass.md", "candidate-fail.md"] as const) {
      runs.push(gradeTaskFixture(dir, fixture, `${stamp}-${fixture.replace(".md", "")}`));
    }
  }

  console.log(JSON.stringify({ runs }, null, 2));

  if (!doIngest) {
    console.error(
      "\n[dry-run] Printed graded runs only. Re-run with --ingest to POST to Caxton.",
    );
    console.error(
      "After ingest, open Agents → Evals and filter Synthetic / no site (or All sites).",
    );
    return;
  }

  const result = await ingestRuns(runs);
  console.error("\n[ingest]", result.status, result.ok ? "ok" : "failed");
  console.error(JSON.stringify(result.body, null, 2));
  if (!result.ok) process.exit(1);
  console.error(
    "Posted. In Caxton: Agents → Evals → filter “Synthetic / no site” (default is This site).",
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
