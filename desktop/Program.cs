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
            return RunSelfTest(baseDir);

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

    private static int RunSelfTest(string baseDir)
    {
        try
        {
            Console.WriteLine($"BaseDir: {baseDir}");
            var engine = new JudgeEngine(baseDir);
            var health = engine.GetHealth();
            Console.WriteLine($"Health: g++={health.GppAvailable} ({health.GppVersion}), MSVC={health.MsvcAvailable}");

            using (var doc = JsonDocument.Parse(engine.GetCurriculumJson()))
            {
                int units = doc.RootElement.GetProperty("units").GetArrayLength();
                Console.WriteLine($"Curriculum loaded: {units} units");
                if (units != 10) { Console.Error.WriteLine($"Expected 10 units, got {units}"); return 1; }
            }

            var problems = engine.GetProblems();
            Console.WriteLine($"Problems loaded: {problems.Count}");
            if (problems.Count != 72) { Console.Error.WriteLine($"Expected 72 problems, got {problems.Count}"); return 2; }

            var (peStatus, _) = JudgeEngine.CompareOutputs("1  2  3\n", "1 2 3\n");
            if (peStatus != "PE") { Console.Error.WriteLine($"PE detection failed: {peStatus}"); return 3; }
            Console.WriteLine("PE detection test: PASS");

            if (!health.GppAvailable && !health.MsvcAvailable) { Console.Error.WriteLine("No compiler found"); return 4; }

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
                        Console.WriteLine($"  140401A (cpp_msvc) -> {rM.Verdict} [{rM.Passed}/{rM.Total}]");
                        if (rM.Verdict != "AC") return 10;
                        msvc140401A = true;
                    }
                    else
                    {
                        Console.WriteLine("  140401A (cpp_msvc) -> SKIP (MSVC not installed on runner)");
                    }
                    continue;
                }
                if (health.GppAvailable)
                {
                    var r = engine.Submit(p.Id, "cpp_gpp", detail.ReferenceCode);
                    if (r.Verdict != "AC" || r.Passed != r.Total)
                    {
                        Console.Error.WriteLine($"FAILED {p.Id}: {r.Verdict} [{r.Passed}/{r.Total}] {r.CompileError}");
                        return 11;
                    }
                    gppPassed++;
                }
            }
            Console.WriteLine($"g++ problems passed: {gppPassed}/71");

            var mini = engine.JudgeMini("cpp_gpp", "#include <iostream>\nint main(){int a,b;std::cin>>a>>b;std::cout<<a+b<<'\\n';}",
                new List<MiniCaseInput> { new() { Input = "3 4\n", Output = "7\n" } });
            if (mini.Verdict != "AC") { Console.Error.WriteLine($"JudgeMini failed: {mini.Verdict}"); return 12; }
            Console.WriteLine("JudgeMini test: PASS");
            Console.WriteLine($"\nSELF-TEST PASSED: {gppPassed}/71 g++ AC, 140401A MSVC={(msvc140401A ? "AC" : "SKIP")}, PE PASS, JudgeMini PASS!");
            return 0;
        }
        catch (Exception ex) { Console.Error.WriteLine(ex); return 99; }
    }
}
