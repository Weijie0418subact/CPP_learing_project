// Zero-dependency Node.js local preview server (static/ + /api/* via local g++).
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC_DIR = path.join(__dirname, "static");
const DATA_DIR = path.join(__dirname, "data");
const PORT = Number(process.env.PORT || 8788);

const problems = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "problems.json"), "utf8"));
const problemsMap = new Map(problems.map((p) => [p.id, p]));
const curriculumJson = fs.readFileSync(path.join(DATA_DIR, "curriculum.json"), "utf8");
const progressFile = path.join(__dirname, ".dev_progress.json");

function findGpp() {
  for (const c of ["g++", "C:\\msys64\\ucrt64\\bin\\g++.exe", "C:\\msys64\\mingw64\\bin\\g++.exe"]) {
    const r = spawnSync(c, ["--version"], { encoding: "utf8" });
    if (r.status === 0) return { path: c, ver: (r.stdout || "").split("\n")[0].trim() };
  }
  return null;
}

const gpp = findGpp();
const env = { ...process.env };
if (gpp && path.isAbsolute(gpp.path)) env.PATH = `${path.dirname(gpp.path)};${env.PATH || ""}`;
const relaxed = (s) => (s || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n").map((l) => l.replace(/[ \t]+$/, "")).join("\n").replace(/\n+$/, "");

function compare(aRaw, eRaw) {
  const a = relaxed(aRaw), e = relaxed(eRaw);
  if (a === e) return { status: "AC", message: "" };
  const at = a.split(/\s+/).filter(Boolean), et = e.split(/\s+/).filter(Boolean);
  if (at.length === et.length && at.every((v, i) => v === et[i])) return { status: "PE", message: "PE：輸出數值完全正確，但空白／換行格式不符！" };
  return { status: "WA", message: "" };
}

function judgeCases(code, cases, timeLimitSec = 2.0) {
  if (!gpp) return { verdict: "CE", score: 0, passed: 0, total: cases.length, compile_error: "找不到 g++", total_time_ms: 0, cases: [] };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cpplearn_dev_"));
  try {
    const src = path.join(dir, "main.cpp");
    const exe = path.join(dir, process.platform === "win32" ? "main.exe" : "main");
    fs.writeFileSync(src, code, "utf8");
    const comp = spawnSync(gpp.path, ["-std=c++17", "-O2", "-finput-charset=UTF-8", "-fexec-charset=UTF-8", src, "-o", exe], { encoding: "utf8", env, cwd: dir });
    if (comp.status !== 0) return { verdict: "CE", score: 0, passed: 0, total: cases.length, compile_error: comp.stderr || comp.stdout, total_time_ms: 0, cases: [] };
    let passed = 0, totalMs = 0, overall = "AC";
    const results = cases.map((tc, i) => {
      const t0 = performance.now();
      const run = spawnSync(exe, [], { input: tc.input || "", encoding: "utf8", env, cwd: dir, timeout: Math.max(200, timeLimitSec * 1000) });
      const ms = Math.round((performance.now() - t0) * 100) / 100;
      totalMs += ms;
      let status = "AC", message = "";
      if (run.error && run.error.code === "ETIMEDOUT") { status = "TLE"; message = "超過時間限制"; }
      else if (run.status !== 0) { status = "RE"; message = run.stderr || `Exit ${run.status}`; }
      else { const cmp = compare(run.stdout, tc.output); status = cmp.status; message = cmp.message; if (status === "AC") passed++; }
      if (status !== "AC" && overall === "AC") overall = status;
      else if (status !== "AC" && status !== "PE" && overall === "PE") overall = status;
      return { index: i + 1, is_sample: Boolean(tc.is_sample), status, message, time_ms: ms, input: tc.input, expected: tc.output, actual: run.stdout || "", stderr: run.stderr || "" };
    });
    return { verdict: overall, score: Math.round((passed * 100) / Math.max(1, cases.length)), passed, total: cases.length, compile_error: "", total_time_ms: Math.round(totalMs * 100) / 100, cases: results };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json; charset=utf-8" };

http.createServer((req, res) => {
  if (req.url.startsWith("/api/") && req.method === "POST") {
    const action = decodeURIComponent(req.url.slice(5));
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      try {
        const p = body ? JSON.parse(body) : {};
        let data = null;
        if (action === "health") data = { cpp_available: Boolean(gpp), gpp_available: Boolean(gpp), gpp_version: gpp?.ver || null, msvc_available: false, problem_count: problems.length };
        else if (action === "curriculum") { res.end(`{"ok":true,"data":${curriculumJson}}`); return; }
        else if (action === "problems") data = { problems: problems.map(({ reference_code, testcases, ...rest }) => ({ ...rest, testcase_count: testcases.length })) };
        else if (action === "problem_detail") { const d = problemsMap.get(p.id); data = { ...d, testcase_count: d.testcases.length }; }
        else if (action === "submit") { const d = problemsMap.get(p.problem_id); data = judgeCases(p.code || "", d.testcases, d.time_limit_sec); }
        else if (action === "judge_mini") data = judgeCases(p.code || "", p.cases || [], 2.0);
        else if (action === "run") {
          const r = judgeCases(p.code || "", [{ input: p.stdin || "", output: "" }], 2.0);
          data = r.verdict === "CE" ? { status: "CE", compile_error: r.compile_error, stdout: "", stderr: "", time_ms: 0 }
            : { status: r.cases[0].status === "RE" || r.cases[0].status === "TLE" ? r.cases[0].status : "OK", compile_error: "", stdout: r.cases[0].actual, stderr: r.cases[0].stderr, time_ms: r.cases[0].time_ms };
        }
        else if (action === "load_progress") data = fs.existsSync(progressFile) ? JSON.parse(fs.readFileSync(progressFile, "utf8")) : null;
        else if (action === "save_progress") { fs.writeFileSync(progressFile, JSON.stringify(p.progress || {}), "utf8"); data = { saved: true }; }
        else if (action === "set_theme") data = { theme: p.theme };
        else if (action === "app_check_update") data = { supported: false, platform: "dev", currentVersion: "1.4.0", latestVersion: "", hasUpdate: false, releaseUrl: "" };
        res.end(JSON.stringify({ ok: true, data }));
      } catch (err) { res.statusCode = 500; res.end(JSON.stringify({ ok: false, error: err.message })); }
    });
    return;
  }
  const filePath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  const full = path.join(STATIC_DIR, filePath);
  if (!full.startsWith(STATIC_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.statusCode = 404; res.end("Not found"); return; }
  res.setHeader("Content-Type", MIME[path.extname(full)] || "application/octet-stream");
  fs.createReadStream(full).pipe(res);
}).listen(PORT, "127.0.0.1", () => console.log(`Amber C++ Learning Academy dev server: http://127.0.0.1:${PORT}/`));
