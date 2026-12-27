using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

namespace CPPLearningAcademy;

public sealed class AppUpdateService
{
    private const string LatestReleaseApi = "https://api.github.com/repos/Weijie0418subact/CPP_learing_project/releases/latest";
    private static readonly Encoding Utf8NoBom = new UTF8Encoding(false);

    private readonly string _baseDir;
    private readonly string _appVersion;
    private readonly HttpClient _http;
    private readonly object _lock = new();

    private ReleaseInfo? _cachedRelease;

    private sealed class ReleaseInfo
    {
        public string Tag { get; init; } = "";
        public string ReleaseUrl { get; init; } = "";
        public string Notes { get; init; } = "";
        public string AssetName { get; init; } = "";
        public string AssetUrl { get; init; } = "";
        public long AssetSize { get; init; }
        public bool IsZip { get; init; }
    }

    public AppUpdateService(string baseDir, string appVersion)
    {
        _baseDir = baseDir;
        _appVersion = appVersion;
        _http = new HttpClient { Timeout = TimeSpan.FromSeconds(120) };
        _http.DefaultRequestHeaders.UserAgent.Add(new ProductInfoHeaderValue("AmberCPPAcademy", appVersion));
        _http.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
    }

    public object CheckForUpdate()
    {
        lock (_lock)
        {
            try
            {
                var rel = FetchLatestRelease();
                _cachedRelease = rel;
                bool hasUpdate = CompareSemVer(rel.Tag, _appVersion) > 0 && !string.IsNullOrEmpty(rel.AssetUrl);
                return new
                {
                    supported = true,
                    platform = "windows",
                    currentVersion = _appVersion,
                    latestVersion = rel.Tag,
                    hasUpdate,
                    releaseUrl = rel.ReleaseUrl,
                    assetName = rel.AssetName,
                    assetSize = rel.AssetSize,
                    offline = false,
                    message = hasUpdate ? $"發現新版本 {rel.Tag}" : $"已是最新版本 (v{_appVersion})"
                };
            }
            catch (Exception ex)
            {
                return new
                {
                    supported = true,
                    platform = "windows",
                    currentVersion = _appVersion,
                    latestVersion = "",
                    hasUpdate = false,
                    releaseUrl = "https://github.com/Weijie0418subact/CPP_learing_project/releases/latest",
                    offline = true,
                    message = $"無法檢查主程式更新：{ex.Message}"
                };
            }
        }
    }

    public object DownloadAndScheduleRestart(Action requestAppExit)
    {
        lock (_lock)
        {
            var rel = _cachedRelease ?? FetchLatestRelease();
            if (CompareSemVer(rel.Tag, _appVersion) <= 0 || string.IsNullOrEmpty(rel.AssetUrl))
            {
                return new
                {
                    started = false,
                    message = $"目前版本 v{_appVersion} 已是最新，無須更新。"
                };
            }

            string currentExe = Environment.ProcessPath ?? Path.Combine(_baseDir, "CPPLearningAcademy.exe");
            string installDir = Path.GetDirectoryName(currentExe) ?? _baseDir;

            string stageRoot = Path.Combine(Path.GetTempPath(), "CPPLearningAcademy_Update_" + Guid.NewGuid().ToString("N")[..8]);
            Directory.CreateDirectory(stageRoot);

            string downloadPath = Path.Combine(stageRoot, rel.AssetName);
            using (var resp = _http.GetAsync(rel.AssetUrl, HttpCompletionOption.ResponseHeadersRead).GetAwaiter().GetResult())
            {
                if (!resp.IsSuccessStatusCode)
                    throw new InvalidOperationException($"下載新版失敗（HTTP {(int)resp.StatusCode}）");
                using var srcStream = resp.Content.ReadAsStreamAsync().GetAwaiter().GetResult();
                using var dstStream = File.Create(downloadPath);
                srcStream.CopyTo(dstStream);
            }

            var fi = new FileInfo(downloadPath);
            if (!fi.Exists || fi.Length < 100_000)
                throw new InvalidOperationException("下載的更新檔大小異常，已中止套用。");

            string payloadDir = Path.Combine(stageRoot, "payload");
            Directory.CreateDirectory(payloadDir);

            if (rel.IsZip)
            {
                string extractDir = Path.Combine(stageRoot, "extracted");
                ZipFile.ExtractToDirectory(downloadPath, extractDir, overwriteFiles: true);
                string? foundExe = Directory.EnumerateFiles(extractDir, "CPPLearningAcademy.exe", SearchOption.AllDirectories).FirstOrDefault();
                if (string.IsNullOrEmpty(foundExe))
                    throw new InvalidOperationException("更新壓縮檔中找不到 CPPLearningAcademy.exe，已中止套用。");
                payloadDir = Path.GetDirectoryName(foundExe)!;
            }
            else
            {
                File.Copy(downloadPath, Path.Combine(payloadDir, "CPPLearningAcademy.exe"), overwrite: true);
            }

            string scriptPath = Path.Combine(stageRoot, "apply_update.ps1");
            int pid = Environment.ProcessId;
            string psScript = BuildUpdaterScript(pid, payloadDir, installDir, currentExe, stageRoot);
            File.WriteAllText(scriptPath, psScript, new UTF8Encoding(true));

            var psi = new ProcessStartInfo
            {
                FileName = "powershell.exe",
                Arguments = $"-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"{scriptPath}\"",
                UseShellExecute = false,
                CreateNoWindow = true,
                WorkingDirectory = Path.GetTempPath()
            };
            Process.Start(psi);

            requestAppExit();

            return new
            {
                started = true,
                targetVersion = rel.Tag,
                message = $"已下載 {rel.Tag}，正在關閉舊版並自動更新重啟…"
            };
        }
    }

    private ReleaseInfo FetchLatestRelease()
    {
        using var resp = _http.GetAsync(LatestReleaseApi).GetAwaiter().GetResult();
        if (!resp.IsSuccessStatusCode)
            throw new InvalidOperationException($"GitHub Releases API 回應 HTTP {(int)resp.StatusCode}");

        string raw = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult();
        using var doc = JsonDocument.Parse(raw);
        var root = doc.RootElement;
        string tag = root.TryGetProperty("tag_name", out var tg) ? (tg.GetString() ?? "") : "";
        string htmlUrl = root.TryGetProperty("html_url", out var hu) ? (hu.GetString() ?? "") : "";
        string notes = root.TryGetProperty("body", out var bd) ? (bd.GetString() ?? "") : "";

        string zipName = "", zipUrl = "";
        long zipSize = 0;
        string exeName = "", exeUrl = "";
        long exeSize = 0;

        if (root.TryGetProperty("assets", out var assets) && assets.ValueKind == JsonValueKind.Array)
        {
            foreach (var a in assets.EnumerateArray())
            {
                string name = a.TryGetProperty("name", out var nEl) ? (nEl.GetString() ?? "") : "";
                string dl = a.TryGetProperty("browser_download_url", out var uEl) ? (uEl.GetString() ?? "") : "";
                long sz = a.TryGetProperty("size", out var sEl) ? sEl.GetInt64() : 0;
                if (name.Equals("CPPLearningAcademy-Windows-x64.zip", StringComparison.OrdinalIgnoreCase))
                {
                    zipName = name; zipUrl = dl; zipSize = sz;
                }
                else if (name.Equals("CPPLearningAcademy.exe", StringComparison.OrdinalIgnoreCase))
                {
                    exeName = name; exeUrl = dl; exeSize = sz;
                }
            }
        }

        bool useZip = !string.IsNullOrEmpty(zipUrl);
        return new ReleaseInfo
        {
            Tag = tag,
            ReleaseUrl = htmlUrl,
            Notes = notes,
            AssetName = useZip ? zipName : exeName,
            AssetUrl = useZip ? zipUrl : exeUrl,
            AssetSize = useZip ? zipSize : exeSize,
            IsZip = useZip
        };
    }

    private static string BuildUpdaterScript(int pid, string payloadDir, string installDir, string exePath, string stageRoot)
    {
        string Esc(string s) => s.Replace("'", "''");
        return $@"
$ErrorActionPreference = 'Stop'
$targetPid = {pid}
$payloadDir = '{Esc(payloadDir)}'
$installDir = '{Esc(installDir)}'
$exePath = '{Esc(exePath)}'
$stageRoot = '{Esc(stageRoot)}'
$bakPath = $exePath + '.bak'

for ($i = 0; $i -lt 50; $i++) {{
    if (-not (Get-Process -Id $targetPid -ErrorAction SilentlyContinue)) {{ break }}
    Start-Sleep -Milliseconds 400
}}
Start-Sleep -Milliseconds 400

try {{
    if (Test-Path $exePath) {{
        Copy-Item -Path $exePath -Destination $bakPath -Force
    }}
    Copy-Item -Path (Join-Path $payloadDir '*') -Destination $installDir -Recurse -Force
    if (Test-Path $bakPath) {{ Remove-Item -Path $bakPath -Force -ErrorAction SilentlyContinue }}
}} catch {{
    if (Test-Path $bakPath) {{
        Copy-Item -Path $bakPath -Destination $exePath -Force -ErrorAction SilentlyContinue
    }}
}}

if (Test-Path $exePath) {{
    Start-Process -FilePath $exePath -WorkingDirectory $installDir
}}
Start-Sleep -Seconds 2
Remove-Item -Path $stageRoot -Recurse -Force -ErrorAction SilentlyContinue
";
    }

    private static int CompareSemVer(string a, string b)
    {
        int[] Parse(string s)
        {
            string clean = (s ?? "").Trim().TrimStart('v', 'V').Split('-')[0];
            var parts = clean.Split('.');
            return new[]
            {
                parts.Length > 0 && int.TryParse(parts[0], out var x0) ? x0 : 0,
                parts.Length > 1 && int.TryParse(parts[1], out var x1) ? x1 : 0,
                parts.Length > 2 && int.TryParse(parts[2], out var x2) ? x2 : 0
            };
        }
        var pa = Parse(a);
        var pb = Parse(b);
        for (int i = 0; i < 3; i++)
        {
            if (pa[i] != pb[i]) return pa[i].CompareTo(pb[i]);
        }
        return 0;
    }
}
