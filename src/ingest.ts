import { loadEnvFile } from "./load-env.ts";
import type { AgentEvalRun } from "./types.ts";

export interface IngestResult {
  ok: boolean;
  status: number;
  body: unknown;
}

export async function ingestRuns(
  runs: AgentEvalRun | AgentEvalRun[],
  opts?: { base?: string; token?: string },
): Promise<IngestResult> {
  loadEnvFile();
  const base = (opts?.base ?? process.env.CAXTON_BASE ?? "").replace(/\/$/, "");
  const token = opts?.token ?? process.env.AGENT_EVAL_INGEST_TOKEN ?? "";

  if (!base) {
    throw new Error("CAXTON_BASE is required for ingest");
  }
  if (!token) {
    throw new Error("AGENT_EVAL_INGEST_TOKEN is required for ingest");
  }

  const body = Array.isArray(runs) ? { runs } : runs;
  const res = await fetch(`${base}/api/admin/agent-evals/ingest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  let parsed: unknown = null;
  const text = await res.text();
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  return { ok: res.ok, status: res.status, body: parsed };
}

/** CLI: pipe JSON run or use after run-example --ingest */
async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help")) {
    console.log("Usage: echo '<AgentEvalRun JSON>' | npx tsx src/ingest.ts");
    console.log("Env: CAXTON_BASE, AGENT_EVAL_INGEST_TOKEN");
    process.exit(0);
  }

  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk as Buffer);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) {
    console.error("No JSON on stdin");
    process.exit(1);
  }
  const parsed = JSON.parse(raw) as AgentEvalRun | { runs: AgentEvalRun[] };
  const runs = "runs" in parsed ? parsed.runs : [parsed];
  const result = await ingestRuns(runs.length === 1 ? runs[0]! : runs);
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exit(1);
}

import { fileURLToPath } from "node:url";
import path from "node:path";
const isDirect =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
