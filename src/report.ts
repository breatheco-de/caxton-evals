/**
 * Colored smoke report for the terminal. Respects NO_COLOR and non-TTY.
 */
import type { AgentEvalCheck, Outcome } from "./types.ts";

const useColor =
  process.env.NO_COLOR === undefined &&
  process.env.FORCE_COLOR !== "0" &&
  (process.env.FORCE_COLOR !== undefined || Boolean(process.stdout.isTTY));

const wrap =
  (open: string, close = "\x1b[0m") =>
  (s: string) =>
    useColor ? `${open}${s}${close}` : s;

export const c = {
  bold: wrap("\x1b[1m"),
  dim: wrap("\x1b[2m"),
  green: wrap("\x1b[32m"),
  red: wrap("\x1b[31m"),
  yellow: wrap("\x1b[33m"),
  cyan: wrap("\x1b[36m"),
  magenta: wrap("\x1b[35m"),
  white: wrap("\x1b[37m"),
  bgGreen: wrap("\x1b[42m\x1b[30m"),
  bgRed: wrap("\x1b[41m\x1b[37m"),
};

export type FixtureName = "candidate-pass.md" | "candidate-fail.md";

export interface GradedCase {
  taskId: string;
  fixture: FixtureName;
  expected: Outcome;
  outcome: Outcome;
  checks: AgentEvalCheck[];
}

function outcomeBadge(outcome: Outcome, expected: Outcome): string {
  const matched = outcome === expected;
  if (matched && outcome === "pass") {
    return c.green(c.bold("PASS (expected)")) + c.green(c.bold(" ✓"));
  }
  if (matched && outcome === "fail") {
    return c.magenta(c.bold("FAIL (expected)")) + c.green(c.bold(" ✓"));
  }
  if (matched) {
    return (
      c.yellow(c.bold(`${outcome.toUpperCase()} (expected)`)) +
      c.green(c.bold(" ✓"))
    );
  }
  if (outcome === "pass") {
    return c.red(c.bold("PASS (unexpected)")) + c.red(c.bold(" ✗"));
  }
  if (outcome === "fail") {
    return c.red(c.bold("FAIL (unexpected)")) + c.red(c.bold(" ✗"));
  }
  return (
    c.red(c.bold(`${outcome.toUpperCase()} (unexpected)`)) +
    c.red(c.bold(" ✗"))
  );
}

function formatFailedCheck(check: AgentEvalCheck): string {
  const id = c.red(c.bold(check.id));
  const evidence = check.evidence
    ? `\n        ${c.dim(check.evidence)}`
    : "";
  return `      ${c.red("✕")} ${id}${evidence}`;
}

export function printSmokeReport(cases: GradedCase[]): boolean {
  const width = 52;
  const rule = c.dim("─".repeat(width));

  console.log();
  console.log(c.cyan(c.bold("  caxton-evals")) + c.dim("  ·  smoke"));
  console.log(rule);

  let allExpected = true;
  let currentTask = "";

  for (const item of cases) {
    if (item.taskId !== currentTask) {
      if (currentTask) console.log();
      currentTask = item.taskId;
      console.log(c.bold(`  ${item.taskId}`));
    }

    const matched = item.outcome === item.expected;
    if (!matched) allExpected = false;

    const isPassFixture = item.fixture === "candidate-pass.md";
    const kindPlain = (isPassFixture ? "pass fixture" : "fail fixture").padEnd(
      13,
    );
    const kind = isPassFixture ? c.green(kindPlain) : c.magenta(kindPlain);

    console.log(`    ${kind}  ${outcomeBadge(item.outcome, item.expected)}`);

    if (item.outcome === "fail") {
      for (const ch of item.checks) {
        if (ch.result === "fail") console.log(formatFailedCheck(ch));
      }
    }
  }

  const okCount = cases.filter((x) => x.outcome === x.expected).length;
  console.log();
  console.log(rule);

  if (allExpected) {
    console.log(
      `  ${c.bgGreen(c.bold(" SMOKE PASS "))}  ${c.green(`${okCount}/${cases.length} fixtures behaved as expected`)}`,
    );
  } else {
    console.log(
      `  ${c.bgRed(c.bold(" SMOKE FAIL "))}  ${c.red(`${okCount}/${cases.length} fixtures behaved as expected`)}`,
    );
  }
  console.log();

  return allExpected;
}

export function printHint(lines: string[]): void {
  for (const line of lines) {
    console.error(c.dim(`  ${line}`));
  }
}
