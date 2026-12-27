using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.Tasks;

namespace CPPLearningAcademy;

public sealed class ProblemSample
{
    [JsonPropertyName("input")] public string Input { get; set; } = "";
    [JsonPropertyName("output")] public string Output { get; set; } = "";
}

public sealed class ProblemTestCase
{
    [JsonPropertyName("input")] public string Input { get; set; } = "";
    [JsonPropertyName("output")] public string Output { get; set; } = "";
    [JsonPropertyName("is_sample")] public bool IsSample { get; set; }
}

public sealed class SyntaxTool
{
    [JsonPropertyName("code")] public string Code { get; set; } = "";
    [JsonPropertyName("desc")] public string Desc { get; set; } = "";
}

public sealed class ProblemData
{
    [JsonPropertyName("id")] public string Id { get; set; } = "";
    [JsonPropertyName("unit")] public string Unit { get; set; } = "";
    [JsonPropertyName("course_unit_id")] public string CourseUnitId { get; set; } = "";
    [JsonPropertyName("source_file")] public string SourceFile { get; set; } = "";
    [JsonPropertyName("title")] public string Title { get; set; } = "";
    [JsonPropertyName("difficulty")] public string Difficulty { get; set; } = "";
    [JsonPropertyName("tags")] public List<string> Tags { get; set; } = new();
    [JsonPropertyName("time_limit_sec")] public double TimeLimitSec { get; set; } = 2.0;
    [JsonPropertyName("preferred_compiler")] public string PreferredCompiler { get; set; } = "cpp_gpp";
    [JsonPropertyName("visualizer")] public string? Visualizer { get; set; }
    [JsonPropertyName("statement")] public string Statement { get; set; } = "";
    [JsonPropertyName("input_spec")] public string InputSpec { get; set; } = "";
    [JsonPropertyName("output_spec")] public string OutputSpec { get; set; } = "";
    [JsonPropertyName("note")] public string Note { get; set; } = "";
    [JsonPropertyName("syntax_tools")] public List<SyntaxTool> SyntaxTools { get; set; } = new();
    [JsonPropertyName("hints")] public List<string> Hints { get; set; } = new();
    [JsonPropertyName("starter_code")] public string StarterCode { get; set; } = "";
    [JsonPropertyName("reference_code")] public string ReferenceCode { get; set; } = "";
    [JsonPropertyName("samples")] public List<ProblemSample> Samples { get; set; } = new();
    [JsonPropertyName("testcases")] public List<ProblemTestCase> Testcases { get; set; } = new();
}

public sealed class ProblemSummaryDto
{
    [JsonPropertyName("id")] public string Id { get; set; } = "";
    [JsonPropertyName("unit")] public string Unit { get; set; } = "";
    [JsonPropertyName("course_unit_id")] public string CourseUnitId { get; set; } = "";
    [JsonPropertyName("title")] public string Title { get; set; } = "";
    [JsonPropertyName("difficulty")] public string Difficulty { get; set; } = "";
    [JsonPropertyName("tags")] public List<string> Tags { get; set; } = new();
    [JsonPropertyName("preferred_compiler")] public string PreferredCompiler { get; set; } = "cpp_gpp";
    [JsonPropertyName("time_limit_sec")] public double TimeLimitSec { get; set; }
    [JsonPropertyName("testcase_count")] public int TestcaseCount { get; set; }
}

public sealed class ProblemDetailDto
{
    [JsonPropertyName("id")] public string Id { get; set; } = "";
    [JsonPropertyName("unit")] public string Unit { get; set; } = "";
    [JsonPropertyName("course_unit_id")] public string CourseUnitId { get; set; } = "";
    [JsonPropertyName("title")] public string Title { get; set; } = "";
    [JsonPropertyName("difficulty")] public string Difficulty { get; set; } = "";
    [JsonPropertyName("tags")] public List<string> Tags { get; set; } = new();
    [JsonPropertyName("preferred_compiler")] public string PreferredCompiler { get; set; } = "cpp_gpp";
    [JsonPropertyName("time_limit_sec")] public double TimeLimitSec { get; set; }
    [JsonPropertyName("visualizer")] public string? Visualizer { get; set; }
    [JsonPropertyName("statement")] public string Statement { get; set; } = "";
    [JsonPropertyName("input_spec")] public string InputSpec { get; set; } = "";
    [JsonPropertyName("output_spec")] public string OutputSpec { get; set; } = "";
    [JsonPropertyName("note")] public string Note { get; set; } = "";
    [JsonPropertyName("syntax_tools")] public List<SyntaxTool> SyntaxTools { get; set; } = new();
    [JsonPropertyName("hints")] public List<string> Hints { get; set; } = new();
    [JsonPropertyName("starter_code")] public string StarterCode { get; set; } = "";
    [JsonPropertyName("reference_code")] public string ReferenceCode { get; set; } = "";
    [JsonPropertyName("samples")] public List<ProblemSample> Samples { get; set; } = new();
    [JsonPropertyName("testcase_count")] public int TestcaseCount { get; set; }
}

public sealed class ToolchainHealthDto
{
    [JsonPropertyName("cpp_available")] public bool CppAvailable { get; set; }
    [JsonPropertyName("gpp_available")] public bool GppAvailable { get; set; }
    [JsonPropertyName("gpp_path")] public string? GppPath { get; set; }
    [JsonPropertyName("gpp_version")] public string? GppVersion { get; set; }
    [JsonPropertyName("msvc_available")] public bool MsvcAvailable { get; set; }
    [JsonPropertyName("msvc_version")] public string? MsvcVersion { get; set; }
    [JsonPropertyName("problem_count")] public int ProblemCount { get; set; }
}

public sealed class CaseResultDto
{
    [JsonPropertyName("index")] public int Index { get; set; }
    [JsonPropertyName("is_sample")] public bool IsSample { get; set; }
    [JsonPropertyName("status")] public string Status { get; set; } = "";
    [JsonPropertyName("message")] public string Message { get; set; } = "";
    [JsonPropertyName("time_ms")] public double TimeMs { get; set; }
    [JsonPropertyName("input")] public string Input { get; set; } = "";
    [JsonPropertyName("expected")] public string Expected { get; set; } = "";
    [JsonPropertyName("actual")] public string Actual { get; set; } = "";
    [JsonPropertyName("stderr")] public string Stderr { get; set; } = "";
}

public sealed class SubmitResultDto
{
    [JsonPropertyName("verdict")] public string Verdict { get; set; } = "";
    [JsonPropertyName("score")] public int Score { get; set; }
    [JsonPropertyName("passed")] public int Passed { get; set; }
    [JsonPropertyName("total")] public int Total { get; set; }
    [JsonPropertyName("compile_error")] public string CompileError { get; set; } = "";
    [JsonPropertyName("total_time_ms")] public double TotalTimeMs { get; set; }
    [JsonPropertyName("cases")] public List<CaseResultDto> Cases { get; set; } = new();
}

public sealed class RunCustomResultDto
{
    [JsonPropertyName("status")] public string Status { get; set; } = "";
    [JsonPropertyName("compile_error")] public string CompileError { get; set; } = "";
    [JsonPropertyName("stdout")] public string Stdout { get; set; } = "";
    [JsonPropertyName("stderr")] public string Stderr { get; set; } = "";
    [JsonPropertyName("time_ms")] public double TimeMs { get; set; }
}

public sealed class MiniCaseInput
{
    [JsonPropertyName("input")] public string Input { get; set; } = "";
    [JsonPropertyName("output")] public string Output { get; set; } = "";
}

public sealed class JudgeEngine
{
    private static readonly Encoding Utf8NoBom = new UTF8Encoding(false);
    private static readonly string[] CommonGppPaths =
    {
        @"C:\msys64\ucrt64\bin\g++.exe",
        @"C:\msys64\mingw64\bin\g++.exe",
        @"C:\MinGW\bin\g++.exe",
        @"C:\mingw64\bin\g++.exe",
        @"C:\Program Files (x86)\Dev-Cpp\MinGW64\bin\g++.exe",
        @"C:\Program Files (x86)\Dev-Cpp\TDM-GCC-64\bin\g++.exe",
        @"C:\Program Files (x86)\CodeBlocks\MinGW\bin\g++.exe",
        @"C:\TDM-GCC-64\bin\g++.exe"
    };
    private const string VsWherePath = @"C:\Program Files (x86)\Microsoft Visual Studio\Installer\vswhere.exe";

    private readonly object _dataLock = new();
    private string _curriculumJson = "{}";
    private int _unitCount;
    private List<ProblemData> _problems = new();
    private Dictionary<string, ProblemData> _problemsMap = new(StringComparer.OrdinalIgnoreCase);
    private readonly object _msvcLock = new();
    private MsvcInfo? _msvcCache;

    private sealed class MsvcInfo
    {
        public bool Available { get; init; }
        public string? ClPath { get; init; }
        public string? Version { get; init; }
        public Dictionary<string, string>? Env { get; init; }
    }

    private sealed class PreparedProgram
    {
        public bool Ok { get; init; }
        public string CompileError { get; init; } = "";
        public string FileName { get; init; } = "";
        public string Arguments { get; init; } = "";
        public Dictionary<string, string>? Env { get; init; }
    }

    private sealed class ExecOutput
    {
        public string Status { get; init; } = "";
        public string Stdout { get; init; } = "";
        public string Stderr { get; init; } = "";
        public double TimeMs { get; init; }
    }

    private sealed class ProcessRunResult
    {
        public int ExitCode { get; init; }
        public bool TimedOut { get; init; }
        public string Stdout { get; init; } = "";
        public string Stderr { get; init; } = "";
    }

    public JudgeEngine(string baseDir)
    {
        string dataDir = Path.Combine(baseDir, "data");
        string probJson = File.ReadAllText(Path.Combine(dataDir, "problems.json"), Encoding.UTF8);
        string currJson = File.ReadAllText(Path.Combine(dataDir, "curriculum.json"), Encoding.UTF8);
        ReloadContent(probJson, currJson);
    }

    public void ReloadContent(string problemsJson, string curriculumJson)
    {
        var parsedProblems = JsonSerializer.Deserialize<List<ProblemData>>(problemsJson)
            ?? throw new InvalidOperationException("problems.json 格式無效");
        if (parsedProblems.Count == 0)
            throw new InvalidOperationException("problems.json 題庫不可為空");
        var map = new Dictionary<string, ProblemData>(StringComparer.OrdinalIgnoreCase);
        foreach (var p in parsedProblems)
        {
            if (string.IsNullOrWhiteSpace(p.Id) || string.IsNullOrWhiteSpace(p.Title))
                throw new InvalidOperationException("problems.json 包含缺少 id 或 title 的題目");
            map[p.Id] = p;
        }

        int unitCount;
        using (var doc = JsonDocument.Parse(curriculumJson))
        {
            if (!doc.RootElement.TryGetProperty("units", out var unitsEl) || unitsEl.ValueKind != JsonValueKind.Array || unitsEl.GetArrayLength() == 0)
                throw new InvalidOperationException("curriculum.json 缺少有效的 units 陣列");
            unitCount = unitsEl.GetArrayLength();
        }

        lock (_dataLock)
        {
            _problems = parsedProblems;
            _problemsMap = map;
            _curriculumJson = curriculumJson;
            _unitCount = unitCount;
        }
    }

    public string GetCurriculumJson()
    {
        lock (_dataLock) return _curriculumJson;
    }

    public int GetUnitCount()
    {
        lock (_dataLock) return _unitCount;
    }

    public int GetProblemCount()
    {
        lock (_dataLock) return _problems.Count;
    }

    public List<ProblemSummaryDto> GetProblems()
    {
        lock (_dataLock)
        {
            return _problems.Select(p => new ProblemSummaryDto
            {
                Id = p.Id,
                Unit = p.Unit,
                CourseUnitId = p.CourseUnitId,
                Title = p.Title,
                Difficulty = p.Difficulty,
                Tags = p.Tags,
                PreferredCompiler = p.PreferredCompiler,
                TimeLimitSec = p.TimeLimitSec,
                TestcaseCount = p.Testcases.Count
            }).ToList();
        }
    }

    public ProblemDetailDto? GetProblemDetail(string id)
    {
        ProblemData? p;
        lock (_dataLock)
        {
            if (!_problemsMap.TryGetValue(id, out p)) return null;
        }
        return new ProblemDetailDto
        {
            Id = p.Id,
            Unit = p.Unit,
            CourseUnitId = p.CourseUnitId,
            Title = p.Title,
            Difficulty = p.Difficulty,
            Tags = p.Tags,
            PreferredCompiler = p.PreferredCompiler,
            TimeLimitSec = p.TimeLimitSec,
            Visualizer = p.Visualizer,
            Statement = p.Statement,
            InputSpec = p.InputSpec,
            OutputSpec = p.OutputSpec,
            Note = p.Note,
            SyntaxTools = p.SyntaxTools,
            Hints = p.Hints,
            StarterCode = p.StarterCode,
            ReferenceCode = p.ReferenceCode,
            Samples = p.Samples,
            TestcaseCount = p.Testcases.Count
        };
    }

    public ToolchainHealthDto GetHealth()
    {
        string? gpp = FindGpp();
        string? gppVer = null;
        if (gpp != null)
        {
            var env = BuildPathEnv(Path.GetDirectoryName(gpp)!);
            var res = RunProcessSync(gpp, "--version", "", 5000, Environment.CurrentDirectory, env);
            if (res.ExitCode == 0 && !string.IsNullOrWhiteSpace(res.Stdout))
                gppVer = res.Stdout.Split('\n')[0].Trim();
        }
        var msvc = GetMsvcInfo();
        return new ToolchainHealthDto
        {
            CppAvailable = gpp != null || msvc.Available,
            GppAvailable = gpp != null,
            GppPath = gpp,
            GppVersion = gppVer,
            MsvcAvailable = msvc.Available,
            MsvcVersion = msvc.Version,
            ProblemCount = GetProblemCount()
        };
    }

    public static (string Status, string Message) CompareOutputs(string actualRaw, string expectedRaw)
    {
        string aNorm = RelaxedNormalize(actualRaw);
        string eNorm = RelaxedNormalize(expectedRaw);
        if (aNorm == eNorm) return ("AC", "");

        var aToks = aNorm.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        var eToks = eNorm.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        if (aToks.SequenceEqual(eToks, StringComparer.Ordinal))
            return ("PE", "PE：輸出數值完全正確，但空白／換行格式不符！");

        return ("WA", "");
    }

    private static string RelaxedNormalize(string? s)
    {
        if (string.IsNullOrEmpty(s)) return "";
        string lf = s.Replace("\r\n", "\n").Replace("\r", "\n");
        var lines = lf.Split('\n').Select(l => l.TrimEnd(' ', '\t'));
        return string.Join("\n", lines).TrimEnd('\n');
    }

    public SubmitResultDto Submit(string problemId, string language, string code)
    {
        ProblemData? prob;
        lock (_dataLock)
        {
            if (!_problemsMap.TryGetValue(problemId, out prob))
                throw new KeyNotFoundException($"找不到題目 {problemId}");
        }
        return JudgeCases(language, code, prob.Testcases, prob.TimeLimitSec);
    }

    public SubmitResultDto JudgeMini(string language, string code, List<MiniCaseInput> cases, double timeLimitSec = 2.0)
    {
        var wrapped = cases.Select(c => new ProblemTestCase { Input = c.Input ?? "", Output = c.Output ?? "", IsSample = true }).ToList();
        return JudgeCases(language, code, wrapped, timeLimitSec);
    }

    private SubmitResultDto JudgeCases(string language, string code, List<ProblemTestCase> testcases, double timeLimitSec)
    {
        if (string.IsNullOrWhiteSpace(code))
            return new SubmitResultDto { Verdict = "CE", Score = 0, Passed = 0, Total = testcases.Count, CompileError = "程式碼不可為空。" };

        string workdir = Path.Combine(Path.GetTempPath(), "cpplearn_oj_" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(workdir);
        try
        {
            var prep = PrepareProgram(language, code, workdir);
            if (!prep.Ok)
                return new SubmitResultDto { Verdict = "CE", Score = 0, Passed = 0, Total = testcases.Count, CompileError = prep.CompileError };

            var results = new List<CaseResultDto>();
            int passed = 0;
            double totalMs = 0;
            string overall = "AC";
            int timeoutMs = (int)Math.Max(200, timeLimitSec * 1000);

            for (int i = 0; i < testcases.Count; i++)
            {
                var tc = testcases[i];
                var exec = RunOnce(prep.FileName, prep.Arguments, prep.Env, tc.Input, timeoutMs, workdir);
                totalMs += exec.TimeMs;
                string status, message = "";
                if (exec.Status == "TLE") { status = "TLE"; message = $"超過時間限制 ({timeLimitSec:F1}s)"; }
                else if (exec.Status == "RE") { status = "RE"; message = exec.Stderr; }
                else
                {
                    (status, message) = CompareOutputs(exec.Stdout, tc.Output);
                    if (status == "AC") passed++;
                }

                if (status != "AC" && overall == "AC") overall = status;
                else if (status != "AC" && status != "PE" && overall == "PE") overall = status;

                results.Add(new CaseResultDto
                {
                    Index = i + 1,
                    IsSample = tc.IsSample,
                    Status = status,
                    Message = message,
                    TimeMs = exec.TimeMs,
                    Input = tc.Input,
                    Expected = tc.Output,
                    Actual = exec.Stdout,
                    Stderr = exec.Stderr
                });
            }

            int total = testcases.Count;
            return new SubmitResultDto
            {
                Verdict = overall,
                Score = total > 0 ? (int)Math.Round(passed * 100.0 / total) : 0,
                Passed = passed,
                Total = total,
                TotalTimeMs = Math.Round(totalMs, 2),
                Cases = results
            };
        }
        finally { TryDeleteDirectory(workdir); }
    }

    public RunCustomResultDto RunCustom(string language, string code, string stdinText, double timeLimitSec = 2.0)
    {
        if (string.IsNullOrWhiteSpace(code)) return new RunCustomResultDto { Status = "CE", CompileError = "程式碼不可為空。" };
        string workdir = Path.Combine(Path.GetTempPath(), "cpplearn_run_" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(workdir);
        try
        {
            var prep = PrepareProgram(language, code, workdir);
            if (!prep.Ok) return new RunCustomResultDto { Status = "CE", CompileError = prep.CompileError };
            var exec = RunOnce(prep.FileName, prep.Arguments, prep.Env, stdinText ?? "", (int)Math.Max(200, timeLimitSec * 1000), workdir);
            return new RunCustomResultDto { Status = exec.Status, Stdout = exec.Stdout, Stderr = exec.Stderr, TimeMs = exec.TimeMs };
        }
        finally { TryDeleteDirectory(workdir); }
    }

    private PreparedProgram PrepareProgram(string language, string code, string workdir)
    {
        string lang = (language ?? "cpp_gpp").Trim().ToLowerInvariant();
        string srcPath = Path.Combine(workdir, "main.cpp");
        string exePath = Path.Combine(workdir, "main.exe");
        File.WriteAllText(srcPath, (code ?? "").Replace("\r\n", "\n"), Utf8NoBom);

        if (lang is "cpp_msvc" or "msvc" or "cl")
        {
            var msvc = GetMsvcInfo();
            if (!msvc.Available || msvc.ClPath == null || msvc.Env == null)
                return new PreparedProgram { Ok = false, CompileError = "找不到 Visual Studio MSVC (cl.exe)，請改選 g++ 或安裝 C++ 桌面開發工具。" };
            var comp = RunProcessSync(msvc.ClPath, $"/nologo /EHsc /O2 /std:c++17 /utf-8 \"/Fe:{exePath}\" \"{srcPath}\"", "", 20000, workdir, msvc.Env);
            if (comp.TimedOut) return new PreparedProgram { Ok = false, CompileError = "MSVC 編譯逾時（超過 20 秒）。" };
            if (comp.ExitCode != 0)
            {
                string msg = string.Join("\n", new[] { comp.Stdout, comp.Stderr }.Where(s => !string.IsNullOrWhiteSpace(s))).Trim();
                return new PreparedProgram { Ok = false, CompileError = string.IsNullOrEmpty(msg) ? "MSVC 編譯失敗" : msg };
            }
            return new PreparedProgram { Ok = true, FileName = exePath, Env = msvc.Env };
        }

        string? gpp = FindGpp();
        if (gpp == null) return new PreparedProgram { Ok = false, CompileError = "找不到 g++ 編譯器，請安裝 MSYS2 / MinGW-w64 或改選 MSVC。" };
        var env = BuildPathEnv(Path.GetDirectoryName(gpp)!);
        var gppComp = RunProcessSync(gpp, $"-std=c++17 -O2 -finput-charset=UTF-8 -fexec-charset=UTF-8 \"{srcPath}\" -o \"{exePath}\"", "", 15000, workdir, env);
        if (gppComp.TimedOut) return new PreparedProgram { Ok = false, CompileError = "g++ 編譯逾時（超過 15 秒）。" };
        if (gppComp.ExitCode != 0)
        {
            string msg = !string.IsNullOrWhiteSpace(gppComp.Stderr) ? gppComp.Stderr.Trim() : gppComp.Stdout.Trim();
            return new PreparedProgram { Ok = false, CompileError = string.IsNullOrEmpty(msg) ? "編譯失敗" : msg };
        }
        return new PreparedProgram { Ok = true, FileName = exePath, Env = env };
    }

    private static ExecOutput RunOnce(string fileName, string arguments, Dictionary<string, string>? env, string stdinText, int timeoutMs, string workdir)
    {
        var sw = Stopwatch.StartNew();
        var res = RunProcessSync(fileName, arguments, stdinText, timeoutMs, workdir, env);
        sw.Stop();
        double ms = Math.Round(sw.Elapsed.TotalMilliseconds, 2);
        if (res.TimedOut) return new ExecOutput { Status = "TLE", Stdout = res.Stdout, Stderr = $"超過時間限制 ({timeoutMs / 1000.0:F1}s)", TimeMs = ms };
        if (res.ExitCode != 0) return new ExecOutput { Status = "RE", Stdout = res.Stdout, Stderr = string.IsNullOrWhiteSpace(res.Stderr) ? $"Exit code {res.ExitCode}" : res.Stderr.Trim(), TimeMs = ms };
        return new ExecOutput { Status = "OK", Stdout = res.Stdout, Stderr = res.Stderr.Trim(), TimeMs = ms };
    }

    private static ProcessRunResult RunProcessSync(string fileName, string arguments, string stdinText, int timeoutMs, string workdir, Dictionary<string, string>? env)
    {
        var psi = new ProcessStartInfo
        {
            FileName = fileName,
            Arguments = arguments,
            WorkingDirectory = workdir,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardInputEncoding = Utf8NoBom,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8
        };
        if (env != null)
        {
            psi.Environment.Clear();
            foreach (var kv in env) psi.Environment[kv.Key] = kv.Value;
        }
        using var proc = new Process { StartInfo = psi };
        proc.Start();
        var stdoutTask = proc.StandardOutput.ReadToEndAsync();
        var stderrTask = proc.StandardError.ReadToEndAsync();
        if (!string.IsNullOrEmpty(stdinText)) proc.StandardInput.Write(stdinText);
        proc.StandardInput.Close();
        if (!proc.WaitForExit(timeoutMs))
        {
            try { proc.Kill(entireProcessTree: true); } catch { }
            try { proc.WaitForExit(2000); } catch { }
            string outPartial = "";
            try { outPartial = stdoutTask.Wait(500) ? stdoutTask.Result : ""; } catch { }
            return new ProcessRunResult { ExitCode = -1, TimedOut = true, Stdout = outPartial };
        }
        try { proc.WaitForExit(); } catch { }
        Task.WaitAll(new Task[] { stdoutTask, stderrTask }, 5000);
        return new ProcessRunResult
        {
            ExitCode = proc.ExitCode,
            Stdout = stdoutTask.IsCompletedSuccessfully ? stdoutTask.Result : "",
            Stderr = stderrTask.IsCompletedSuccessfully ? stderrTask.Result : ""
        };
    }

    private static string? FindGpp()
    {
        string? fromPath = FindExecutableInPath("g++.exe", Environment.GetEnvironmentVariable("PATH"));
        if (fromPath != null) return fromPath;
        foreach (string p in CommonGppPaths) if (File.Exists(p)) return p;
        return null;
    }

    private static string? FindExecutableInPath(string exeName, string? pathEnv)
    {
        if (string.IsNullOrEmpty(pathEnv)) return null;
        foreach (string dir in pathEnv.Split(';', StringSplitOptions.RemoveEmptyEntries))
        {
            try { string full = Path.Combine(dir.Trim(), exeName); if (File.Exists(full)) return full; } catch { }
        }
        return null;
    }

    private static Dictionary<string, string> BuildPathEnv(string? prependDir)
    {
        var env = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (System.Collections.DictionaryEntry entry in Environment.GetEnvironmentVariables())
            if (entry.Key is string k && entry.Value is string v) env[k] = v;
        if (!string.IsNullOrEmpty(prependDir))
            env["PATH"] = prependDir + ";" + (env.TryGetValue("PATH", out var p) ? p : "");
        return env;
    }

    private MsvcInfo GetMsvcInfo()
    {
        lock (_msvcLock) { return _msvcCache ??= DetectMsvc(); }
    }

    private static MsvcInfo DetectMsvc()
    {
        try
        {
            if (!File.Exists(VsWherePath)) return new MsvcInfo { Available = false };
            var res = RunProcessSync(VsWherePath, "-latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath", "", 5000, Environment.CurrentDirectory, null);
            string installPath = res.Stdout.Trim().Split('\n').FirstOrDefault()?.Trim() ?? "";
            if (string.IsNullOrEmpty(installPath)) return new MsvcInfo { Available = false };
            string vcvars = Path.Combine(installPath, "VC", "Auxiliary", "Build", "vcvars64.bat");
            if (!File.Exists(vcvars)) return new MsvcInfo { Available = false };
            var cmdRes = RunProcessSync("cmd.exe", $"/c \"\"{vcvars}\" >nul 2>&1 && set\"", "", 15000, Environment.CurrentDirectory, null);
            if (cmdRes.ExitCode != 0 || string.IsNullOrWhiteSpace(cmdRes.Stdout)) return new MsvcInfo { Available = false };
            var env = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (string rawLine in cmdRes.Stdout.Split('\n'))
            {
                string line = rawLine.TrimEnd('\r');
                int eq = line.IndexOf('=');
                if (eq > 0) env[line[..eq]] = line[(eq + 1)..];
            }
            env.TryGetValue("PATH", out var msvcPath);
            string? clPath = FindExecutableInPath("cl.exe", msvcPath);
            return clPath == null ? new MsvcInfo { Available = false } : new MsvcInfo { Available = true, ClPath = clPath, Version = "MSVC cl.exe", Env = env };
        }
        catch { return new MsvcInfo { Available = false }; }
    }

    private static void TryDeleteDirectory(string path)
    {
        try { if (Directory.Exists(path)) Directory.Delete(path, true); } catch { }
    }
}
