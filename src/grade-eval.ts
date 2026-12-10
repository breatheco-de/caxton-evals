/**
 * Grade a real agent output file against a task rubric.
 * Usage:
 *   npm run grade-eval -- <taskDir> <output.md> [--ingest] [--site=FOLDER] [--json]
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gradeAgentOutput, REPO_ROOT } from "./grade.ts";
import { ingestRuns } from "./ingest.ts";
import { loadEnvFile } from "./load-env.ts";
import { c, printHint } from "./report.ts";

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  let doIngest = false;
  let wantJson = false;
  let site: string | null | undefined = undefined;

  for (const arg of argv) {
    if (arg === "--ingest") {
      doIngest = true;
      continue;
    }
    if (arg === "--json") {
      wantJson = true;
      continue;
    }
    if (arg === "--help" || arg === "-h") {
      return { help: true as const };
    }
    if (arg.startsWith("--site=")) {
      const raw = arg.slice("--site=".length).trim();
      site = raw === "" || raw === "null" ? null : raw;
      continue;
    }
    if (arg.startsWith("-")) {
      console.error(c.red(`Unknown flag: ${arg}`));
      process.exit(1);
    }
    positional.push(arg);
  }

  return { help: false as const, positional, doIngest, wantJson, site };
}

async function main() {
  loadEnvFile();
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.help) {
    console.log(`Usage: npm run grade-eval -- <taskDir> <output.md> [flags]

Flags:
  --ingest          POST the run to Caxton
  --site=FOLDER     Set site on the run (omit or --site=null for synthetic)
  --json            Print the AgentEvalRun JSON

Example:
  npm run grade-eval -- tasks/writer-core/task-eval-report-shape ./out/writer.md
`);
    process.exit(0);
  }

  const { positional, doIngest, wantJson, site } = parsed;
  if (positional.length < 2) {
    console.error(c.red("Need <taskDir> and <output.md>. Use --help for usage."));
    process.exit(1);
  }

  const taskDir = path.resolve(positional[0]!);
  const outputPath = path.resolve(positional[1]!);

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

  const run = gradeAgentOutput(taskDir, outputPath, {
    site: site === undefined ? null : site,
    runIdSuffix: `grade-eval-${Date.now().toString(36)}`,
  });

  const passed = run.outcome === "pass";
  console.log();
  console.log(c.cyan(c.bold("  caxton-evals")) + c.dim("  ·  grade-eval"));
  console.log(c.dim("─".repeat(52)));
  console.log(`  task     ${run.task_id}`);
  console.log(`  output   ${path.relative(REPO_ROOT, outputPath) || outputPath}`);
  console.log(
    `  outcome  ${
      passed
        ? c.green(c.bold("PASS"))
        : c.red(c.bold("FAIL"))
    }`,
  );
  for (const ch of run.checks) {
    if (ch.result === "fail") {
      console.log(
        `      ${c.red("✕")} ${c.red(c.bold(ch.id))}${
          ch.evidence ? `\n        ${c.dim(ch.evidence)}` : ""
        }`,
      );
    }
  }
  console.log(c.dim("─".repeat(52)));
  console.log(
    passed
      ? `  ${c.bgGreen(c.bold(" EVAL PASS "))}`
      : `  ${c.bgRed(c.bold(" EVAL FAIL "))}`,
  );
  console.log();

  if (wantJson) {
    console.log(c.dim("  ── json ──"));
    console.log(JSON.stringify(run, null, 2));
    console.log();
  }

  if (!doIngest) {
    printHint([
      "[dry-run] Graded locally only.",
      "Re-run with --ingest to POST to Caxton.",
      "Use --json to dump the ingest payload.",
    ]);
    process.exit(passed ? 0 : 1);
  }

  const result = await ingestRuns(run);
  if (result.ok) {
    console.error(
      `  ${c.bgGreen(c.bold(" INGEST OK "))}  ${c.dim(`HTTP ${result.status}`)}`,
    );
  } else {
    console.error(
      `  ${c.bgRed(c.bold(" INGEST FAIL "))}  ${c.dim(`HTTP ${result.status}`)}`,
    );
    console.error(JSON.stringify(result.body, null, 2));
    process.exit(1);
  }

  process.exit(passed ? 0 : 1);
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
