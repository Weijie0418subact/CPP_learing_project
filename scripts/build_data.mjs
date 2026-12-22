import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { UNITS, PROBLEM_UNIT_MAP } from "./curriculum_data.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");
const SRC_PROBLEMS = "c:\\Users\\09793\\OneDrive\\桌面\\simpleCPPExamJudge-git\\problems.json";

function findGpp() {
  for (const c of ["g++", "C:\\msys64\\ucrt64\\bin\\g++.exe", "C:\\msys64\\mingw64\\bin\\g++.exe"]) {
    const r = spawnSync(c, ["--version"], { encoding: "utf8" });
    if (r.status === 0) return c;
  }
  throw new Error("g++ not found!");
}

const GPP = findGpp();
const ENV = { ...process.env };
if (path.isAbsolute(GPP)) ENV.PATH = `${path.dirname(GPP)};${ENV.PATH || ""}`;

const normLF = (s) => (s || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
const relaxed = (s) => normLF(s).split("\n").map((l) => l.replace(/[ \t]+$/, "")).join("\n").replace(/\n+$/, "");

function pickVisualizer(id) {
  if (["1312-B02A", "1312-B02B", "P17", "P04"].includes(id)) return "cppTypesViz";
  if (["P01", "P15", "1312-B06A", "1312-B06B"].includes(id)) return "loopFactorViz";
  if (["P09", "P13", "P14"].includes(id)) return "formatPreviewViz";
  if (["1312-B03A", "1312-B03B"].includes(id)) return "bitsetViz";
  if (["1312-B01", "P02", "P05", "P12"].includes(id)) return "arrayIndexViz";
  if (["P03", "P06", "P07", "P19", "P20", "1312-B07", "1312-B08"].includes(id)) return "stringOpsViz";
  if (id.startsWith("1303") || id.startsWith("1304") || id.startsWith("1305") || id.startsWith("1307")) return "passByRefViz";
  if (id.startsWith("1401") || id.startsWith("1402")) return "vectorOpsViz";
  if (id.startsWith("1404")) return "vectorCapViz";
  if (id.startsWith("1405")) return "ptrTraverseViz";
  return null;
}

function buildStarterCode(p) {
  const tags = p.tags || [];
  const needStr = tags.includes("字串") || p.reference_code.includes("<string>");
  const needVec = tags.includes("vector") || p.reference_code.includes("<vector>");
  const needAlgo = p.reference_code.includes("<algorithm>");
  const needIomanip = p.reference_code.includes("<iomanip>");
  const needMap = p.reference_code.includes("<map>");
  const needSet = p.reference_code.includes("<set>");
  const needBitset = p.reference_code.includes("<bitset>");
  const needCctype = p.reference_code.includes("<cctype>");
  const needSstream = p.reference_code.includes("<sstream>");
  const needCstdlib = p.reference_code.includes("<cstdlib>");
  const needFstream = p.reference_code.includes("<fstream>");

  const incs = ["#include <iostream>"];
  if (needStr) incs.push("#include <string>");
  if (needVec) incs.push("#include <vector>");
  if (needAlgo) incs.push("#include <algorithm>");
  if (needIomanip) incs.push("#include <iomanip>");
  if (needMap) incs.push("#include <map>");
  if (needSet) incs.push("#include <set>");
  if (needBitset) incs.push("#include <bitset>");
  if (needCctype) incs.push("#include <cctype>");
  if (needSstream) incs.push("#include <sstream>");
  if (needCstdlib) incs.push("#include <cstdlib>");
  if (needFstream) incs.push("#include <fstream>");

  return `${incs.join("\n")}\nusing namespace std;\n\nint main() {\n    // 題目：${p.id} ${p.title}\n    // TODO: 請依右側題目說明完成程式\n    return 0;\n}\n`;
}

function buildHints(p, unitTitle) {
  const tags = (p.tags || []).join("、");
  const hints = [
    `本題對應「${unitTitle}」，關鍵標籤：${tags || "基礎語法"}。先確認輸入是否為 while (cin >> ...) EOF 多筆測資。`,
    `輸入規格提示：${(p.input_spec || "").replace(/\s+/g, " ").slice(0, 110)}`,
    p.note
      ? `特別注意：${p.note}`
      : `輸出規格提示：${(p.output_spec || "").replace(/\s+/g, " ").slice(0, 120)}（若卡關可點「參考解答」對照結構）。`
  ];
  return hints;
}

function extractHeaders(code) {
  const out = [];
  const re = /#include\s*<([^>]+)>/g;
  let m;
  while ((m = re.exec(code)) !== null) {
    if (!out.includes(m[1])) out.push(m[1]);
  }
  return out.map((h) => ({ code: `#include <${h}>`, desc: headerDesc(h) }));
}

function headerDesc(h) {
  const map = {
    iostream: "標準輸入輸出 cin / cout",
    iomanip: "格式化輸出 fixed / setprecision / setw / setfill / hex",
    string: "std::string 字串操作、getline、substr、find",
    vector: "動態陣列 push_back / pop_back / insert / erase / resize / reserve",
    algorithm: "sort / reverse / min / max / count / swap",
    cctype: "字元分類與轉換 isalpha / isdigit / toupper / tolower",
    map: "鍵值對映射容器 map<K, V>",
    set: "自動排序去重集合 set<T>",
    bitset: "固定長度二進位位元陣列 bitset<8>",
    sstream: "字串串流 stringstream 拆行解析",
    fstream: "檔案輸出入 ofstream / ifstream",
    cstdlib: "亂數 srand / rand 與工具函式",
    cmath: "數學函式 sqrt / pow / abs"
  };
  return map[h] || "C++ 標準函式庫標頭檔";
}

function compileAndVerify(label, code, testcases, tmpDir, strictWarn = false) {
  const safe = label.replace(/[^A-Za-z0-9_]/g, "_");
  const srcPath = path.join(tmpDir, `${safe}.cpp`);
  const exePath = path.join(tmpDir, process.platform === "win32" ? `${safe}.exe` : safe);
  fs.writeFileSync(srcPath, code, "utf8");

  const args = ["-std=c++17", "-O2", "-finput-charset=UTF-8", "-fexec-charset=UTF-8"];
  if (strictWarn) args.push("-Wall", "-Wextra");
  args.push(srcPath, "-o", exePath);

  const comp = spawnSync(GPP, args, { encoding: "utf8", env: ENV, cwd: tmpDir });
  if (comp.status !== 0) throw new Error(`[CE] ${label}:\n${comp.stderr || comp.stdout}`);
  if (strictWarn && comp.stderr && comp.stderr.trim().length > 0) {
    throw new Error(`[WARNING] ${label}:\n${comp.stderr}`);
  }

  for (let i = 0; i < testcases.length; i++) {
    const tc = testcases[i];
    const run = spawnSync(exePath, [], { input: tc.input, encoding: "utf8", env: ENV, cwd: tmpDir, timeout: 5000 });
    if (run.error) throw new Error(`[RUN ERR] ${label} #${i + 1}: ${run.error.message}`);
    if (run.status !== 0) throw new Error(`[RE] ${label} #${i + 1}: exit ${run.status}\n${run.stderr}`);
    if (relaxed(run.stdout) !== relaxed(tc.output)) {
      throw new Error(`[WA] ${label} #${i + 1}\nEXP: ${JSON.stringify(relaxed(tc.output))}\nACT: ${JSON.stringify(relaxed(run.stdout))}`);
    }
  }
}

function main() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const rawProblems = JSON.parse(fs.readFileSync(SRC_PROBLEMS, "utf8"));
  const rawIds = new Set(rawProblems.map((p) => p.id));

  // Verify 1-to-1 unit mapping for all 72 problems
  const idToUnit = new Map();
  for (const [unitId, ids] of Object.entries(PROBLEM_UNIT_MAP)) {
    for (const id of ids) {
      if (!rawIds.has(id)) throw new Error(`PROBLEM_UNIT_MAP references missing ID: ${id}`);
      if (idToUnit.has(id)) throw new Error(`Duplicate ID in PROBLEM_UNIT_MAP: ${id}`);
      idToUnit.set(id, unitId);
    }
  }
  for (const id of rawIds) {
    if (!idToUnit.has(id)) throw new Error(`Unmapped problem ID: ${id}`);
  }

  const unitTitleMap = new Map(UNITS.map((u) => [u.id, `Unit ${u.index}：${u.title}`]));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cpp_learn_build_"));

  try {
    console.log(`Using g++: ${GPP}`);
    const enriched = [];
    let gppVerified = 0;

    for (const p of rawProblems) {
      const cleanRef = (p.reference_code || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
      const courseUnitId = idToUnit.get(p.id);
      const preferredCompiler = p.id === "140401A" ? "cpp_msvc" : "cpp_gpp";

      if (preferredCompiler === "cpp_gpp") {
        compileAndVerify(p.id, cleanRef, p.testcases, tmpDir, false);
        gppVerified++;
      } else {
        console.log(`  [SKIP g++] ${p.id} (uses MSVC 1.5x vector capacity; verified by exe --self-test)`);
      }

      enriched.push({
        id: p.id,
        unit: p.unit || "",
        course_unit_id: courseUnitId,
        source_file: p.source_file || "",
        title: p.title,
        difficulty: p.difficulty || "基礎",
        tags: p.tags || [],
        time_limit_sec: p.time_limit_sec || 2.0,
        preferred_compiler: preferredCompiler,
        visualizer: pickVisualizer(p.id),
        statement: p.statement || "",
        input_spec: p.input_spec || "",
        output_spec: p.output_spec || "",
        note: p.note || "",
        syntax_tools: extractHeaders(cleanRef),
        hints: buildHints(p, unitTitleMap.get(courseUnitId)),
        starter_code: buildStarterCode({ ...p, reference_code: cleanRef }),
        reference_code: cleanRef,
        samples: p.samples || [],
        testcases: p.testcases || []
      });
    }
    console.log(`  [PASS] All ${gppVerified}/${rawProblems.length - 1} g++ problems passed 100% of testcases!`);

    // Verify every mini_code lab strictly with -Wall -Wextra
    let lessonCount = 0;
    let miniCount = 0;
    for (const u of UNITS) {
      for (const n of u.nodes) {
        lessonCount++;
        for (let si = 0; si < n.steps.length; si++) {
          const st = n.steps[si];
          if (st.type === "mini_code") {
            miniCount++;
            compileAndVerify(`${n.id}_s${si}`, st.reference_code, st.testcases, tmpDir, true);
            console.log(`  [PASS] mini_code ${n.id}_s${si} (${st.title}) - 0 warnings`);
          }
        }
      }
    }

    const curriculum = {
      title: "Amber C++ Learning Academy — 琥珀書房・C++ 循序漸進互動學院",
      version: "1.0.0",
      total_units: UNITS.length,
      total_lessons: lessonCount,
      total_mini_labs: miniCount,
      total_problems: enriched.length,
      units: UNITS
    };

    fs.writeFileSync(path.join(DATA_DIR, "problems.json"), JSON.stringify(enriched, null, 2) + "\n", "utf8");
    fs.writeFileSync(path.join(DATA_DIR, "curriculum.json"), JSON.stringify(curriculum, null, 2) + "\n", "utf8");
    console.log(`\nDONE! ${enriched.length} problems, ${UNITS.length} units, ${lessonCount} lessons, ${miniCount} mini-labs.`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
