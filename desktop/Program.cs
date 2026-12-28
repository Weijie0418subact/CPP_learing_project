using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Windows.Forms;

namespace CPPLearningAcademy;

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        string baseDir = ResolveProjectRoot();
        if (args.Length > 0 && args[0] == "--self-test")
        {
            string? logPath = args.Length > 1 ? args[1] : null;
            return RunSelfTest(baseDir, logPath);
        }

        ApplicationConfiguration.Initialize();
        Application.Run(new MainForm(baseDir));
        return 0;
    }

    private static string ResolveProjectRoot()
    {
        string? dir = AppContext.BaseDirectory;
        for (int i = 0; i < 6 && !string.IsNullOrEmpty(dir); i++)
        {
            if (File.Exists(Path.Combine(dir, "data", "problems.json")) &&
                File.Exists(Path.Combine(dir, "data", "curriculum.json")) &&
                Directory.Exists(Path.Combine(dir, "static")))
                return dir;
            dir = Directory.GetParent(dir)?.FullName;
        }
        return AppContext.BaseDirectory;
    }

    private static int RunSelfTest(string baseDir, string? logPath)
    {
        var sb = new System.Text.StringBuilder();
        void Log(string msg)
        {
            sb.AppendLine(msg);
            try { Console.WriteLine(msg); } catch { }
        }
        void Err(string msg)
        {
            sb.AppendLine("ERROR: " + msg);
            try { Console.Error.WriteLine(msg); } catch { }
        }
        void Flush()
        {
            if (!string.IsNullOrEmpty(logPath))
            {
                try { File.WriteAllText(logPath, sb.ToString(), System.Text.Encoding.UTF8); } catch { }
            }
        }

        try
        {
            Log($"BaseDir: {baseDir}");
            var engine = new JudgeEngine(baseDir);
            var health = engine.GetHealth();
            Log($"Health: g++={health.GppAvailable} ({health.GppVersion}), MSVC={health.MsvcAvailable}");

            using (var doc = JsonDocument.Parse(engine.GetCurriculumJson()))
            {
                int units = doc.RootElement.GetProperty("units").GetArrayLength();
                Log($"Curriculum loaded: {units} units");
                if (units < 22) { Err($"Expected at least 22 units, got {units}"); Flush(); return 1; }
            }

            var problems = engine.GetProblems();
            Log($"Problems loaded: {problems.Count}");
            if (problems.Count < 103) { Err($"Expected at least 103 problems, got {problems.Count}"); Flush(); return 2; }

            var (peStatus, _) = JudgeEngine.CompareOutputs("1  2  3\n", "1 2 3\n");
            if (peStatus != "PE") { Err($"PE detection failed: {peStatus}"); Flush(); return 3; }
            Log("PE detection test: PASS");

            if (!health.GppAvailable && !health.MsvcAvailable) { Err("No compiler found"); Flush(); return 4; }

            int gppPassed = 0;
            bool msvc140401A = false;
            foreach (var p in problems)
            {
                var detail = engine.GetProblemDetail(p.Id)!;
                if (p.Id == "140401A")
                {
                    if (health.MsvcAvailable)
                    {
                        var rM = engine.Submit(p.Id, "cpp_msvc", detail.ReferenceCode);
                        Log($"  140401A (cpp_msvc) -> {rM.Verdict} [{rM.Passed}/{rM.Total}]");
                        if (rM.Verdict != "AC") { Flush(); return 10; }
                        msvc140401A = true;
                    }
                    else
                    {
                        Log("  140401A (cpp_msvc) -> SKIP (MSVC not installed on runner)");
                    }
                    continue;
                }
                if (health.GppAvailable)
                {
                    var r = engine.Submit(p.Id, "cpp_gpp", detail.ReferenceCode);
                    if (r.Verdict != "AC" || r.Passed != r.Total)
                    {
                        Err($"FAILED {p.Id}: {r.Verdict} [{r.Passed}/{r.Total}] {r.CompileError}");
                        Flush();
                        return 11;
                    }
                    gppPassed++;
                }
            }
            int gppExpected = problems.Count - 1;
            Log($"g++ problems passed: {gppPassed}/{gppExpected}");

            var mini = engine.JudgeMini("cpp_gpp", "#include <iostream>\nint main(){int a,b;std::cin>>a>>b;std::cout<<a+b<<'\\n';}",
                new List<MiniCaseInput> { new() { Input = "3 4\n", Output = "7\n" } });
            if (mini.Verdict != "AC") { Err($"JudgeMini failed: {mini.Verdict}"); Flush(); return 12; }
            Log("JudgeMini test: PASS");
            Log($"\nSELF-TEST PASSED: {gppPassed}/{gppExpected} g++ AC, 140401A MSVC={(msvc140401A ? "AC" : "SKIP")}, PE PASS, JudgeMini PASS!");
            Flush();
            return 0;
        }
        catch (Exception ex) { Err(ex.ToString()); Flush(); return 99; }
    }
}
