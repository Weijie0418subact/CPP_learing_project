using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace CPPLearningAcademy;

public sealed class ContentUpdateService
{
    private const string RemoteRepo = "Weijie0418subact/CPP_learing_project";
    private const string RemoteBaseUrl = "https://raw.githubusercontent.com/Weijie0418subact/CPP_learing_project/main/";
    private static readonly Encoding Utf8NoBom = new UTF8Encoding(false);

    private static readonly string[] StaticFiles =
    {
        "static/index.html",
        "static/style.css",
        "static/assets/logo.svg",
        "static/js/app.js",
        "static/js/bridge.js",
        "static/js/editor.js",
        "static/js/exercises.js",
        "static/js/judge_ui.js",
        "static/js/visualizers.js"
    };

    private readonly string _bundledBaseDir;
    private readonly string _bundledDataDir;
    private readonly string _bundledStaticDir;
    private readonly string _cacheDir;
    private readonly string _staticCacheDir;
    private readonly string _metaPath;
    private readonly string _appVersion;
    private readonly JudgeEngine _engine;
    private readonly HttpClient _http;
    private readonly object _lock = new();

    private string _activeProblemsJson = "";
    private string _activeCurriculumJson = "";
    private string _activeProblemsSha = "";
    private string _activeCurriculumSha = "";
    private string _bundledProblemsSha = "";
    private string _bundledCurriculumSha = "";
    private readonly Dictionary<string, string> _bundledStaticSha = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, string> _activeStaticSha = new(StringComparer.OrdinalIgnoreCase);
    private string _source = "bundled";
    private bool _staticUsingCache;

    private sealed class CacheMeta
    {
        public string AppVersion { get; set; } = "";
        public string BundledProblemsSha256 { get; set; } = "";
        public string BundledCurriculumSha256 { get; set; } = "";
        public string BundledStaticDigest { get; set; } = "";
        public string ProblemsEtag { get; set; } = "";
        public string CurriculumEtag { get; set; } = "";
        public string ProblemsSha256 { get; set; } = "";
        public string CurriculumSha256 { get; set; } = "";
        public Dictionary<string, string> StaticEtags { get; set; } = new();
        public Dictionary<string, string> StaticSha256 { get; set; } = new();
        public string LastCheckedAt { get; set; } = "";
        public string LastUpdatedAt { get; set; } = "";
        public string Source { get; set; } = "bundled";
        public bool StaticUsingCache { get; set; }
    }

    public ContentUpdateService(string baseDir, string dataRoot, string appVersion, JudgeEngine engine)
    {
        _bundledBaseDir = baseDir;
        _bundledDataDir = Path.Combine(baseDir, "data");
        _bundledStaticDir = Path.Combine(baseDir, "static");
        _cacheDir = Path.Combine(dataRoot, "content_cache");
        _staticCacheDir = Path.Combine(_cacheDir, "static");
        _metaPath = Path.Combine(_cacheDir, "cache_meta.json");
        _appVersion = appVersion;
        _engine = engine;
        Directory.CreateDirectory(_cacheDir);

        _http = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        _http.DefaultRequestHeaders.UserAgent.Add(new ProductInfoHeaderValue("AmberCPPAcademy", appVersion));
        _http.DefaultRequestHeaders.CacheControl = new CacheControlHeaderValue { NoCache = true };

        LoadInitialContent();
    }

    public string GetActiveStaticDir()
    {
        lock (_lock)
        {
            return (_staticUsingCache && Directory.Exists(_staticCacheDir) && HasAllCachedStaticFiles())
                ? _staticCacheDir
                : _bundledStaticDir;
        }
    }

    private string ComputeBundledStaticDigest()
    {
        var sb = new StringBuilder();
        foreach (var rel in StaticFiles.OrderBy(x => x, StringComparer.Ordinal))
        {
            string sha = _bundledStaticSha.TryGetValue(rel, out var v) ? v : "";
            sb.Append(rel).Append(':').Append(sha).Append('\n');
        }
        return ComputeSha256(sb.ToString());
    }

    private bool HasAllCachedStaticFiles()
    {
        foreach (var rel in StaticFiles)
        {
            string sub = rel["static/".Length..].Replace('/', Path.DirectorySeparatorChar);
            if (!File.Exists(Path.Combine(_staticCacheDir, sub))) return false;
        }
        return true;
    }

    private void LoadInitialContent()
    {
        lock (_lock)
        {
            string bundledProbPath = Path.Combine(_bundledDataDir, "problems.json");
            string bundledCurrPath = Path.Combine(_bundledDataDir, "curriculum.json");
            string bundledProbJson = File.ReadAllText(bundledProbPath, Encoding.UTF8);
            string bundledCurrJson = File.ReadAllText(bundledCurrPath, Encoding.UTF8);

            _bundledProblemsSha = ComputeSha256(bundledProbJson);
            _bundledCurriculumSha = ComputeSha256(bundledCurrJson);
            _activeProblemsJson = bundledProbJson;
            _activeCurriculumJson = bundledCurrJson;
            _activeProblemsSha = _bundledProblemsSha;
            _activeCurriculumSha = _bundledCurriculumSha;

            _bundledStaticSha.Clear();
            _activeStaticSha.Clear();
            foreach (var rel in StaticFiles)
            {
                string full = Path.Combine(_bundledBaseDir, rel.Replace('/', Path.DirectorySeparatorChar));
                if (File.Exists(full))
                {
                    string sha = ComputeSha256(File.ReadAllText(full, Encoding.UTF8));
                    _bundledStaticSha[rel] = sha;
                    _activeStaticSha[rel] = sha;
                }
            }
            string bundledStaticDigest = ComputeBundledStaticDigest();

            _source = "bundled";
            _staticUsingCache = false;

            var meta = LoadMeta();
            string cachedProbPath = Path.Combine(_cacheDir, "problems.json");
            string cachedCurrPath = Path.Combine(_cacheDir, "curriculum.json");

            if (meta.AppVersion == _appVersion
                && meta.BundledProblemsSha256 == _bundledProblemsSha
                && meta.BundledCurriculumSha256 == _bundledCurriculumSha
                && meta.BundledStaticDigest == bundledStaticDigest)
            {
                if (meta.Source == "cache" && File.Exists(cachedProbPath) && File.Exists(cachedCurrPath))
                {
                    try
                    {
                        string cachedProbJson = File.ReadAllText(cachedProbPath, Encoding.UTF8);
                        string cachedCurrJson = File.ReadAllText(cachedCurrPath, Encoding.UTF8);
                        _engine.ReloadContent(cachedProbJson, cachedCurrJson);
                        _activeProblemsJson = cachedProbJson;
                        _activeCurriculumJson = cachedCurrJson;
                        _activeProblemsSha = ComputeSha256(cachedProbJson);
                        _activeCurriculumSha = ComputeSha256(cachedCurrJson);
                        _source = "cache";
                    }
                    catch
                    {
                        _source = "bundled";
                    }
                }

                if (meta.StaticUsingCache && HasAllCachedStaticFiles())
                {
                    _staticUsingCache = true;
                    foreach (var rel in StaticFiles)
                    {
                        string sub = rel["static/".Length..].Replace('/', Path.DirectorySeparatorChar);
                        string cp = Path.Combine(_staticCacheDir, sub);
                        if (File.Exists(cp))
                            _activeStaticSha[rel] = ComputeSha256(File.ReadAllText(cp, Encoding.UTF8));
                    }
                }
            }
        }
    }

    public object GetStatus()
    {
        lock (_lock)
        {
            var meta = LoadMeta();
            return BuildStatusObject(meta);
        }
    }

    public object CheckAndApplyUpdate(bool force)
    {
        lock (_lock)
        {
            var meta = LoadMeta();
            string nowIso = DateTime.UtcNow.ToString("O");
            string bundledStaticDigest = ComputeBundledStaticDigest();
            try
            {
                // 1) Check data/problems.json and data/curriculum.json
                string? probEtag = (!force && meta.ProblemsSha256 == _activeProblemsSha) ? meta.ProblemsEtag : null;
                string? currEtag = (!force && meta.CurriculumSha256 == _activeCurriculumSha) ? meta.CurriculumEtag : null;

                var probFetch = FetchRemoteFile("data/problems.json", probEtag);
                var currFetch = FetchRemoteFile("data/curriculum.json", currEtag);

                string candidateProbJson = probFetch.NotModified ? _activeProblemsJson : probFetch.Content!;
                string candidateCurrJson = currFetch.NotModified ? _activeCurriculumJson : currFetch.Content!;

                string candidateProbSha = probFetch.NotModified ? _activeProblemsSha : ComputeSha256(candidateProbJson);
                string candidateCurrSha = currFetch.NotModified ? _activeCurriculumSha : ComputeSha256(candidateCurrJson);

                bool problemsChanged = candidateProbSha != _activeProblemsSha;
                bool curriculumChanged = candidateCurrSha != _activeCurriculumSha;

                var addedIds = new List<string>();
                var removedIds = new List<string>();
                var modifiedIds = new List<string>();

                if (problemsChanged || curriculumChanged)
                {
                    if (problemsChanged)
                        ComputeProblemDiff(_activeProblemsJson, candidateProbJson, addedIds, removedIds, modifiedIds);

                    _engine.ReloadContent(candidateProbJson, candidateCurrJson);
                    AtomicWrite(Path.Combine(_cacheDir, "problems.json"), candidateProbJson);
                    AtomicWrite(Path.Combine(_cacheDir, "curriculum.json"), candidateCurrJson);

                    _activeProblemsJson = candidateProbJson;
                    _activeCurriculumJson = candidateCurrJson;
                    _activeProblemsSha = candidateProbSha;
                    _activeCurriculumSha = candidateCurrSha;
                    _source = "cache";
                }

                // 2) Check static/* files (HTML / CSS / JS / SVG visualizers)
                meta.StaticEtags ??= new Dictionary<string, string>();
                meta.StaticSha256 ??= new Dictionary<string, string>();

                var updatedStaticFiles = new List<string>();
                var pendingStaticWrites = new Dictionary<string, string>();

                foreach (var rel in StaticFiles)
                {
                    string curSha = _activeStaticSha.TryGetValue(rel, out var s) ? s : "";
                    string? etag = (!force && meta.StaticSha256.TryGetValue(rel, out var ms) && ms == curSha && meta.StaticEtags.TryGetValue(rel, out var me))
                        ? me
                        : null;
                    var fRes = FetchRemoteFile(rel, etag);
                    if (!fRes.NotModified && fRes.Content != null)
                    {
                        string newSha = ComputeSha256(fRes.Content);
                        if (newSha != curSha)
                        {
                            pendingStaticWrites[rel] = fRes.Content;
                            updatedStaticFiles.Add(rel);
                        }
                        meta.StaticSha256[rel] = newSha;
                    }
                    else
                    {
                        meta.StaticSha256[rel] = curSha;
                    }
                    if (!string.IsNullOrEmpty(fRes.ETag)) meta.StaticEtags[rel] = fRes.ETag;
                }

                bool staticChanged = updatedStaticFiles.Count > 0;
                if (staticChanged)
                {
                    // Ensure static_cache has a complete mirror before swapping
                    EnsureStaticCacheMirrored();
                    foreach (var kv in pendingStaticWrites)
                    {
                        string sub = kv.Key["static/".Length..].Replace('/', Path.DirectorySeparatorChar);
                        string target = Path.Combine(_staticCacheDir, sub);
                        Directory.CreateDirectory(Path.GetDirectoryName(target)!);
                        AtomicWrite(target, kv.Value);
                        _activeStaticSha[kv.Key] = ComputeSha256(kv.Value);
                    }
                    _staticUsingCache = true;
                }

                meta.AppVersion = _appVersion;
                meta.BundledProblemsSha256 = _bundledProblemsSha;
                meta.BundledCurriculumSha256 = _bundledCurriculumSha;
                meta.BundledStaticDigest = bundledStaticDigest;
                meta.ProblemsSha256 = _activeProblemsSha;
                meta.CurriculumSha256 = _activeCurriculumSha;
                if (!string.IsNullOrEmpty(probFetch.ETag)) meta.ProblemsEtag = probFetch.ETag;
                if (!string.IsNullOrEmpty(currFetch.ETag)) meta.CurriculumEtag = currFetch.ETag;
                meta.LastCheckedAt = nowIso;
                if (problemsChanged || curriculumChanged || staticChanged) meta.LastUpdatedAt = nowIso;
                meta.Source = _source;
                meta.StaticUsingCache = _staticUsingCache;
                SaveMeta(meta);

                bool anyUpdated = problemsChanged || curriculumChanged || staticChanged;
                string summary = anyUpdated
                    ? BuildUpdateSummary(problemsChanged, curriculumChanged, staticChanged, addedIds, removedIds, modifiedIds, updatedStaticFiles, _engine.GetProblemCount())
                    : $"題庫、課程與介面已是最新版本（共 {_engine.GetProblemCount()} 題）";

                return new
                {
                    @checked = true,
                    updated = anyUpdated,
                    offline = false,
                    problemsUpdated = problemsChanged,
                    curriculumUpdated = curriculumChanged,
                    staticUpdated = staticChanged,
                    updatedStaticFiles,
                    addedIds,
                    removedIds,
                    modifiedIds,
                    problemCount = _engine.GetProblemCount(),
                    unitCount = _engine.GetUnitCount(),
                    message = summary,
                    status = BuildStatusObject(meta)
                };
            }
            catch (Exception ex)
            {
                return new
                {
                    @checked = false,
                    updated = false,
                    offline = true,
                    staticUpdated = false,
                    error = ex.Message,
                    message = $"無法檢查熱更新：{ex.Message}",
                    problemCount = _engine.GetProblemCount(),
                    unitCount = _engine.GetUnitCount(),
                    status = BuildStatusObject(meta)
                };
            }
        }
    }

    private void EnsureStaticCacheMirrored()
    {
        foreach (var rel in StaticFiles)
        {
            string sub = rel["static/".Length..].Replace('/', Path.DirectorySeparatorChar);
            string dst = Path.Combine(_staticCacheDir, sub);
            if (!File.Exists(dst))
            {
                string src = Path.Combine(_bundledStaticDir, sub);
                if (File.Exists(src))
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(dst)!);
                    File.Copy(src, dst, overwrite: true);
                }
            }
        }
    }

    public object ResetCache()
    {
        lock (_lock)
        {
            try
            {
                string cachedProbPath = Path.Combine(_cacheDir, "problems.json");
                string cachedCurrPath = Path.Combine(_cacheDir, "curriculum.json");
                if (File.Exists(cachedProbPath)) File.Delete(cachedProbPath);
                if (File.Exists(cachedCurrPath)) File.Delete(cachedCurrPath);
                if (File.Exists(_metaPath)) File.Delete(_metaPath);
                if (Directory.Exists(_staticCacheDir)) Directory.Delete(_staticCacheDir, recursive: true);
            }
            catch { }

            string bundledProbJson = File.ReadAllText(Path.Combine(_bundledDataDir, "problems.json"), Encoding.UTF8);
            string bundledCurrJson = File.ReadAllText(Path.Combine(_bundledDataDir, "curriculum.json"), Encoding.UTF8);
            _engine.ReloadContent(bundledProbJson, bundledCurrJson);
            _activeProblemsJson = bundledProbJson;
            _activeCurriculumJson = bundledCurrJson;
            _activeProblemsSha = ComputeSha256(bundledProbJson);
            _activeCurriculumSha = ComputeSha256(bundledCurrJson);
            _activeStaticSha.Clear();
            foreach (var kv in _bundledStaticSha) _activeStaticSha[kv.Key] = kv.Value;
            _source = "bundled";
            _staticUsingCache = false;

            var meta = new CacheMeta { Source = "bundled", StaticUsingCache = false };
            return new
            {
                reset = true,
                staticReset = true,
                problemCount = _engine.GetProblemCount(),
                unitCount = _engine.GetUnitCount(),
                message = $"已還原內建題庫與介面（共 {_engine.GetProblemCount()} 題）",
                status = BuildStatusObject(meta)
            };
        }
    }

    private (bool NotModified, string? Content, string? ETag) FetchRemoteFile(string relPath, string? ifNoneMatch)
    {
        string url = RemoteBaseUrl + relPath;
        using var req = new HttpRequestMessage(HttpMethod.Get, url);
        if (!string.IsNullOrWhiteSpace(ifNoneMatch))
            req.Headers.TryAddWithoutValidation("If-None-Match", ifNoneMatch);

        using var resp = _http.Send(req);
        if (resp.StatusCode == HttpStatusCode.NotModified)
            return (true, null, resp.Headers.ETag?.Tag ?? ifNoneMatch);
        if (!resp.IsSuccessStatusCode)
            throw new InvalidOperationException($"遠端伺服器回應 HTTP {(int)resp.StatusCode} ({relPath})");

        string body = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult();
        return (false, body, resp.Headers.ETag?.Tag);
    }

    private static void ComputeProblemDiff(string oldJson, string newJson, List<string> addedIds, List<string> removedIds, List<string> modifiedIds)
    {
        try
        {
            var oldMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            using (var oldDoc = JsonDocument.Parse(oldJson))
                foreach (var el in oldDoc.RootElement.EnumerateArray())
                    if (el.TryGetProperty("id", out var idEl) && !string.IsNullOrEmpty(idEl.GetString()))
                        oldMap[idEl.GetString()!] = el.GetRawText();

            var newMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            using (var newDoc = JsonDocument.Parse(newJson))
                foreach (var el in newDoc.RootElement.EnumerateArray())
                    if (el.TryGetProperty("id", out var idEl) && !string.IsNullOrEmpty(idEl.GetString()))
                        newMap[idEl.GetString()!] = el.GetRawText();

            foreach (var kv in newMap)
            {
                if (!oldMap.TryGetValue(kv.Key, out var oldRaw)) addedIds.Add(kv.Key);
                else if (oldRaw != kv.Value) modifiedIds.Add(kv.Key);
            }
            foreach (var kv in oldMap)
                if (!newMap.ContainsKey(kv.Key)) removedIds.Add(kv.Key);
        }
        catch { }
    }

    private static string BuildUpdateSummary(
        bool problemsChanged,
        bool curriculumChanged,
        bool staticChanged,
        List<string> addedIds,
        List<string> removedIds,
        List<string> modifiedIds,
        List<string> updatedStaticFiles,
        int totalProblems)
    {
        var parts = new List<string>();
        if (addedIds.Count > 0) parts.Add($"新增 {addedIds.Count} 題");
        if (modifiedIds.Count > 0) parts.Add($"更新 {modifiedIds.Count} 題");
        if (removedIds.Count > 0) parts.Add($"移除 {removedIds.Count} 題");
        if (curriculumChanged) parts.Add("課程單元已更新");
        if (staticChanged) parts.Add($"介面與動畫檔更新 {updatedStaticFiles.Count} 項");
        string detail = parts.Count > 0 ? string.Join("、", parts) : (problemsChanged ? "題庫資料已更新" : "內容已更新");
        return $"已熱更新（{detail}，共 {totalProblems} 題）";
    }

    private object BuildStatusObject(CacheMeta meta) => new
    {
        source = (_source == "cache" || _staticUsingCache) ? "cache" : "bundled",
        dataSource = _source,
        staticSource = _staticUsingCache ? "cache" : "bundled",
        problemCount = _engine.GetProblemCount(),
        unitCount = _engine.GetUnitCount(),
        lastCheckedAt = meta.LastCheckedAt,
        lastUpdatedAt = meta.LastUpdatedAt,
        problemsHash = _activeProblemsSha.Length >= 8 ? _activeProblemsSha[..8] : _activeProblemsSha,
        curriculumHash = _activeCurriculumSha.Length >= 8 ? _activeCurriculumSha[..8] : _activeCurriculumSha,
        staticHash = ComputeSha256(string.Join("\n", _activeStaticSha.OrderBy(k => k.Key).Select(k => k.Key + ":" + k.Value)))[..8],
        remoteRepo = RemoteRepo
    };

    private CacheMeta LoadMeta()
    {
        try
        {
            if (File.Exists(_metaPath))
                return JsonSerializer.Deserialize<CacheMeta>(File.ReadAllText(_metaPath, Encoding.UTF8)) ?? new CacheMeta();
        }
        catch { }
        return new CacheMeta();
    }

    private void SaveMeta(CacheMeta meta) => AtomicWrite(_metaPath, JsonSerializer.Serialize(meta, new JsonSerializerOptions { WriteIndented = true }));

    private static void AtomicWrite(string path, string content)
    {
        string tmp = path + ".tmp";
        File.WriteAllText(tmp, content, Utf8NoBom);
        File.Move(tmp, path, overwrite: true);
    }

    private static string ComputeSha256(string text)
    {
        string normalized = text.Replace("\r\n", "\n").Replace("\r", "\n");
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(normalized))).ToLowerInvariant();
    }
}
