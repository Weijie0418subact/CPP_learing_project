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
    private const string RemoteBaseUrl = "https://raw.githubusercontent.com/Weijie0418subact/CPP_learing_project/main/data/";
    private static readonly Encoding Utf8NoBom = new UTF8Encoding(false);

    private readonly string _bundledDataDir;
    private readonly string _cacheDir;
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
    private string _source = "bundled";

    private sealed class CacheMeta
    {
        public string AppVersion { get; set; } = "";
        public string BundledProblemsSha256 { get; set; } = "";
        public string BundledCurriculumSha256 { get; set; } = "";
        public string ProblemsEtag { get; set; } = "";
        public string CurriculumEtag { get; set; } = "";
        public string ProblemsSha256 { get; set; } = "";
        public string CurriculumSha256 { get; set; } = "";
        public string LastCheckedAt { get; set; } = "";
        public string LastUpdatedAt { get; set; } = "";
        public string Source { get; set; } = "bundled";
    }

    public ContentUpdateService(string baseDir, string dataRoot, string appVersion, JudgeEngine engine)
    {
        _bundledDataDir = Path.Combine(baseDir, "data");
        _cacheDir = Path.Combine(dataRoot, "content_cache");
        _metaPath = Path.Combine(_cacheDir, "cache_meta.json");
        _appVersion = appVersion;
        _engine = engine;
        Directory.CreateDirectory(_cacheDir);

        _http = new HttpClient { Timeout = TimeSpan.FromSeconds(12) };
        _http.DefaultRequestHeaders.UserAgent.Add(new ProductInfoHeaderValue("AmberCPPAcademy", appVersion));
        _http.DefaultRequestHeaders.CacheControl = new CacheControlHeaderValue { NoCache = true };

        LoadInitialContent();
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
            _source = "bundled";

            var meta = LoadMeta();
            string cachedProbPath = Path.Combine(_cacheDir, "problems.json");
            string cachedCurrPath = Path.Combine(_cacheDir, "curriculum.json");

            if (meta.Source == "cache"
                && meta.AppVersion == _appVersion
                && meta.BundledProblemsSha256 == _bundledProblemsSha
                && meta.BundledCurriculumSha256 == _bundledCurriculumSha
                && File.Exists(cachedProbPath)
                && File.Exists(cachedCurrPath))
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
                    // Fallback silently to bundled data if cache is corrupted
                    _source = "bundled";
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
            try
            {
                string? probEtag = (!force && meta.ProblemsSha256 == _activeProblemsSha) ? meta.ProblemsEtag : null;
                string? currEtag = (!force && meta.CurriculumSha256 == _activeCurriculumSha) ? meta.CurriculumEtag : null;

                var probFetch = FetchRemoteFile("problems.json", probEtag);
                var currFetch = FetchRemoteFile("curriculum.json", currEtag);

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
                    {
                        ComputeProblemDiff(_activeProblemsJson, candidateProbJson, addedIds, removedIds, modifiedIds);
                    }

                    // Validate and hot-reload in JudgeEngine before persisting cache
                    _engine.ReloadContent(candidateProbJson, candidateCurrJson);

                    AtomicWrite(Path.Combine(_cacheDir, "problems.json"), candidateProbJson);
                    AtomicWrite(Path.Combine(_cacheDir, "curriculum.json"), candidateCurrJson);

                    _activeProblemsJson = candidateProbJson;
                    _activeCurriculumJson = candidateCurrJson;
                    _activeProblemsSha = candidateProbSha;
                    _activeCurriculumSha = candidateCurrSha;
                    _source = "cache";

                    meta.AppVersion = _appVersion;
                    meta.BundledProblemsSha256 = _bundledProblemsSha;
                    meta.BundledCurriculumSha256 = _bundledCurriculumSha;
                    meta.ProblemsSha256 = candidateProbSha;
                    meta.CurriculumSha256 = candidateCurrSha;
                    if (!string.IsNullOrEmpty(probFetch.ETag)) meta.ProblemsEtag = probFetch.ETag;
                    if (!string.IsNullOrEmpty(currFetch.ETag)) meta.CurriculumEtag = currFetch.ETag;
                    meta.LastCheckedAt = nowIso;
                    meta.LastUpdatedAt = nowIso;
                    meta.Source = "cache";
                    SaveMeta(meta);

                    string summary = BuildUpdateSummary(problemsChanged, curriculumChanged, addedIds, removedIds, modifiedIds, _engine.GetProblemCount());
                    return new
                    {
                        @checked = true,
                        updated = true,
                        offline = false,
                        problemsUpdated = problemsChanged,
                        curriculumUpdated = curriculumChanged,
                        addedIds,
                        removedIds,
                        modifiedIds,
                        problemCount = _engine.GetProblemCount(),
                        unitCount = _engine.GetUnitCount(),
                        message = summary,
                        status = BuildStatusObject(meta)
                    };
                }

                // No content change; update check timestamp and ETags
                meta.AppVersion = _appVersion;
                meta.BundledProblemsSha256 = _bundledProblemsSha;
                meta.BundledCurriculumSha256 = _bundledCurriculumSha;
                meta.ProblemsSha256 = _activeProblemsSha;
                meta.CurriculumSha256 = _activeCurriculumSha;
                if (!string.IsNullOrEmpty(probFetch.ETag)) meta.ProblemsEtag = probFetch.ETag;
                if (!string.IsNullOrEmpty(currFetch.ETag)) meta.CurriculumEtag = currFetch.ETag;
                meta.LastCheckedAt = nowIso;
                meta.Source = _source;
                SaveMeta(meta);

                return new
                {
                    @checked = true,
                    updated = false,
                    offline = false,
                    problemsUpdated = false,
                    curriculumUpdated = false,
                    addedIds,
                    removedIds,
                    modifiedIds,
                    problemCount = _engine.GetProblemCount(),
                    unitCount = _engine.GetUnitCount(),
                    message = $"題庫與課程已是最新版本（共 {_engine.GetProblemCount()} 題）",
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
                    error = ex.Message,
                    message = $"無法檢查題庫更新：{ex.Message}",
                    problemCount = _engine.GetProblemCount(),
                    unitCount = _engine.GetUnitCount(),
                    status = BuildStatusObject(meta)
                };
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
            }
            catch { }

            string bundledProbJson = File.ReadAllText(Path.Combine(_bundledDataDir, "problems.json"), Encoding.UTF8);
            string bundledCurrJson = File.ReadAllText(Path.Combine(_bundledDataDir, "curriculum.json"), Encoding.UTF8);
            _engine.ReloadContent(bundledProbJson, bundledCurrJson);
            _activeProblemsJson = bundledProbJson;
            _activeCurriculumJson = bundledCurrJson;
            _activeProblemsSha = ComputeSha256(bundledProbJson);
            _activeCurriculumSha = ComputeSha256(bundledCurrJson);
            _source = "bundled";

            var meta = new CacheMeta { Source = "bundled" };
            return new
            {
                reset = true,
                problemCount = _engine.GetProblemCount(),
                unitCount = _engine.GetUnitCount(),
                message = $"已還原內建題庫（共 {_engine.GetProblemCount()} 題）",
                status = BuildStatusObject(meta)
            };
        }
    }

    private (bool NotModified, string? Content, string? ETag) FetchRemoteFile(string fileName, string? ifNoneMatch)
    {
        string url = RemoteBaseUrl + fileName;
        using var req = new HttpRequestMessage(HttpMethod.Get, url);
        if (!string.IsNullOrWhiteSpace(ifNoneMatch))
        {
            req.Headers.TryAddWithoutValidation("If-None-Match", ifNoneMatch);
        }

        using var resp = _http.Send(req);
        if (resp.StatusCode == HttpStatusCode.NotModified)
        {
            string? etag = resp.Headers.ETag?.Tag ?? ifNoneMatch;
            return (true, null, etag);
        }

        if (!resp.IsSuccessStatusCode)
        {
            throw new InvalidOperationException($"遠端伺服器回應 HTTP {(int)resp.StatusCode}");
        }

        string body = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult();
        string? newEtag = resp.Headers.ETag?.Tag;
        return (false, body, newEtag);
    }

    private static void ComputeProblemDiff(
        string oldJson,
        string newJson,
        List<string> addedIds,
        List<string> removedIds,
        List<string> modifiedIds)
    {
        try
        {
            var oldMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            using (var oldDoc = JsonDocument.Parse(oldJson))
            {
                foreach (var el in oldDoc.RootElement.EnumerateArray())
                {
                    if (el.TryGetProperty("id", out var idEl))
                    {
                        string id = idEl.GetString() ?? "";
                        if (!string.IsNullOrEmpty(id)) oldMap[id] = el.GetRawText();
                    }
                }
            }

            var newMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            using (var newDoc = JsonDocument.Parse(newJson))
            {
                foreach (var el in newDoc.RootElement.EnumerateArray())
                {
                    if (el.TryGetProperty("id", out var idEl))
                    {
                        string id = idEl.GetString() ?? "";
                        if (!string.IsNullOrEmpty(id)) newMap[id] = el.GetRawText();
                    }
                }
            }

            foreach (var kv in newMap)
            {
                if (!oldMap.TryGetValue(kv.Key, out var oldRaw)) addedIds.Add(kv.Key);
                else if (oldRaw != kv.Value) modifiedIds.Add(kv.Key);
            }
            foreach (var kv in oldMap)
            {
                if (!newMap.ContainsKey(kv.Key)) removedIds.Add(kv.Key);
            }
        }
        catch { }
    }

    private static string BuildUpdateSummary(
        bool problemsChanged,
        bool curriculumChanged,
        List<string> addedIds,
        List<string> removedIds,
        List<string> modifiedIds,
        int totalProblems)
    {
        var parts = new List<string>();
        if (addedIds.Count > 0) parts.Add($"新增 {addedIds.Count} 題");
        if (modifiedIds.Count > 0) parts.Add($"更新 {modifiedIds.Count} 題");
        if (removedIds.Count > 0) parts.Add($"移除 {removedIds.Count} 題");
        if (curriculumChanged) parts.Add("課程內容已更新");
        string detail = parts.Count > 0 ? string.Join("、", parts) : (problemsChanged ? "題庫資料已更新" : "內容已更新");
        return $"題庫已熱更新（{detail}，共 {totalProblems} 題）";
    }

    private object BuildStatusObject(CacheMeta meta) => new
    {
        source = _source,
        problemCount = _engine.GetProblemCount(),
        unitCount = _engine.GetUnitCount(),
        lastCheckedAt = meta.LastCheckedAt,
        lastUpdatedAt = meta.LastUpdatedAt,
        problemsHash = _activeProblemsSha.Length >= 8 ? _activeProblemsSha[..8] : _activeProblemsSha,
        curriculumHash = _activeCurriculumSha.Length >= 8 ? _activeCurriculumSha[..8] : _activeCurriculumSha,
        remoteRepo = RemoteRepo
    };

    private CacheMeta LoadMeta()
    {
        try
        {
            if (File.Exists(_metaPath))
            {
                string raw = File.ReadAllText(_metaPath, Encoding.UTF8);
                return JsonSerializer.Deserialize<CacheMeta>(raw) ?? new CacheMeta();
            }
        }
        catch { }
        return new CacheMeta();
    }

    private void SaveMeta(CacheMeta meta)
    {
        string raw = JsonSerializer.Serialize(meta, new JsonSerializerOptions { WriteIndented = true });
        AtomicWrite(_metaPath, raw);
    }

    private static void AtomicWrite(string path, string content)
    {
        string tmp = path + ".tmp";
        File.WriteAllText(tmp, content, Utf8NoBom);
        File.Move(tmp, path, overwrite: true);
    }

    private static string ComputeSha256(string text)
    {
        string normalized = text.Replace("\r\n", "\n").Replace("\r", "\n");
        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(normalized));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
