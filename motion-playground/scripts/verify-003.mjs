import { randomUUID } from "node:crypto";
import { mkdir, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, parse, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { tsImport } from "tsx/esm/api";
import { withEditor } from "./verify-002/editor.mjs";
import { verifyBaseline } from "./verify-003/baseline.mjs";
import { verifyUS1 } from "./verify-003/us1.mjs";

const appRoot = fileURLToPath(new URL("../", import.meta.url));
const suites = new Map([
  ["baseline", { run: verifyBaseline, editor: true }],
  ["frames", { run: async () => (await tsImport("./verify-003/frames.mjs", import.meta.url)).verifyFrames() }],
  ["document", { run: async () => (await tsImport("./verify-003/document.mjs", {
    parentURL: import.meta.url, tsconfig: join(appRoot, "tsconfig.app.json"),
  })).verifyDocument() }],
  ["us1", { run: verifyUS1, editor: true }],
  ["us2", {}],
  ["us3", {}],
  ["us4", {}],
]);
const usage = "npm run verify:003 -- --suite <baseline|frames|document|us1|us2|us3|us4|all> [--case-dir <path>] [--run-id <id>]";

async function main() {
  const { values } = parseArgs({
    options: {
      suite: { type: "string", multiple: true },
      "case-dir": { type: "string" },
      "run-id": { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }

  const selected = [...new Set((values.suite ?? ["all"]).flatMap((name) =>
    name.toLowerCase() === "all" ? [...suites.keys()] : [name.toLowerCase()],
  ))];
  if (selected.some((name) => !suites.has(name))) throw new Error(usage);

  const runId = values["run-id"] ?? `${new Date().toISOString().replace(/[-:.]/g, "")}-${randomUUID().slice(0, 8)}`;
  if (!/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(runId)) throw new Error("无效的验收批次 ID。");
  const evidenceRoot = resolve(process.env.VERIFY_003_ROOT ?? join(
    process.platform === "win32" ? parse(appRoot).root : tmpdir(), "Codex-acceptance", "k-overlay-studio", "003",
  ));
  const caseDir = values["case-dir"] ? await realpath(values["case-dir"]) : undefined;
  if (caseDir) {
    const fromCase = relative(caseDir, evidenceRoot);
    if (!isAbsolute(fromCase) && !/^\.\.(?:[/\\]|$)/.test(fromCase)) {
      throw new Error("验收输出目录须位于只读案例目录之外。");
    }
  }
  await mkdir(evidenceRoot, { recursive: true });
  const evidenceDir = join(evidenceRoot, runId);
  await mkdir(evidenceDir);

  const report = { runId, caseDir, evidenceDir, startedAt: new Date().toISOString(), checks: [] };
  async function check(name, run) {
    let entry;
    try {
      entry = run ? { name, status: "passed", details: await run() }
        : { name, status: "pending", reason: "此用户故事在后续阶段接入。" };
    } catch (error) {
      entry = { name, status: "failed", error: error.message };
    }
    report.checks.push(entry);
    console.log(`${entry.status} ${name} ${entry.error ?? entry.reason ?? ""}`.trimEnd());
  }

  const context = { appRoot, evidenceDir, caseDir };
  const editorSuites = [];
  for (const name of selected) {
    const suite = suites.get(name);
    if (suite.editor) editorSuites.push([name, suite.run]);
    else await check(name, suite.run && (() => suite.run(context)));
  }
  if (editorSuites.length) {
    await check("editor", () => withEditor({ ...context, signal: new AbortController().signal }, async (editor) => {
      for (const [name, run] of editorSuites) {
        const target = join(evidenceDir, name);
        await check(name, async () => {
          await mkdir(target);
          return run({ ...context, ...editor, evidenceDir: target });
        });
      }
    }, { isolateUploads: true, demo: true }));
  }
  report.status = report.checks.some(({ status }) => status === "failed") ? "failed"
    : report.checks.some(({ status }) => status === "pending") ? "pending" : "passed";
  report.finishedAt = new Date().toISOString();
  const result = join(evidenceDir, "result.json");
  await writeFile(result, JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
  console.log(result);
  process.exitCode = { passed: 0, failed: 1, pending: 2 }[report.status];
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
