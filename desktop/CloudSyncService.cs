using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;

namespace CPPLearningAcademy;

public sealed class CloudSyncService
{
    private const string GistFileName = "amber-cpp-learning-progress.json";
    private const string GistDescription = "Amber C++ Academy — Cloud Progress Backup (Private)";

    private readonly string _configPath;
    private readonly HttpClient _http;
    private readonly object _lock = new();

    private sealed class StoredConfig
    {
        public string TokenProtected { get; set; } = "";
        public string TokenPlainFallback { get; set; } = "";
        public string Username { get; set; } = "";
        public string GistId { get; set; } = "";
        public string GistUrl { get; set; } = "";
        public bool AutoSync { get; set; } = true;
        public string LastSyncAt { get; set; } = "";
        public string LastSyncSummary { get; set; } = "";
    }

    public CloudSyncService(string dataRoot)
    {
        _configPath = Path.Combine(dataRoot, "cloud_sync.json");
        _http = new HttpClient { Timeout = TimeSpan.FromSeconds(25) };
        _http.DefaultRequestHeaders.UserAgent.Add(new ProductInfoHeaderValue("AmberCPPAcademy", "1.2.0"));
        _http.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
        _http.DefaultRequestHeaders.Add("X-GitHub-Api-Version", "2022-11-28");
    }

    public object GetStatus()
    {
        lock (_lock)
        {
            var cfg = LoadConfig();
            string token = UnprotectToken(cfg);
            return BuildStatusObject(cfg, token);
        }
    }

    public object SaveConfig(string? rawToken, string? gistId, bool? autoSync)
    {
        lock (_lock)
        {
            var cfg = LoadConfig();
            string token = !string.IsNullOrWhiteSpace(rawToken) ? rawToken.Trim() : UnprotectToken(cfg);
            if (string.IsNullOrWhiteSpace(token))
                throw new InvalidOperationException("請輸入 GitHub Personal Access Token（需勾選 gist 權限）。");

            if (autoSync.HasValue) cfg.AutoSync = autoSync.Value;
            if (gistId != null)
            {
                string trimmedGist = gistId.Trim();
                if (trimmedGist.Contains("/"))
                    trimmedGist = trimmedGist.TrimEnd('/').Split('/')[^1];
                cfg.GistId = trimmedGist;
                if (string.IsNullOrEmpty(trimmedGist)) cfg.GistUrl = "";
            }

            // Verify token with GitHub API
            var (username, scopes) = VerifyToken(token);
            cfg.Username = username;

            // Auto-discover existing backup gist if GistId is not set
            if (string.IsNullOrWhiteSpace(cfg.GistId))
            {
                var found = FindExistingGist(token);
                if (found.HasValue)
                {
                    cfg.GistId = found.Value.Id;
                    cfg.GistUrl = found.Value.Url;
                }
            }
            else if (string.IsNullOrWhiteSpace(cfg.GistUrl))
            {
                cfg.GistUrl = $"https://gist.github.com/{cfg.Username}/{cfg.GistId}";
            }

            ProtectToken(cfg, token);
            PersistConfig(cfg);
            return new
            {
                configured = true,
                hasToken = true,
                tokenMasked = MaskToken(token),
                username = cfg.Username,
                scopes,
                gistId = cfg.GistId,
                gistUrl = cfg.GistUrl,
                autoSync = cfg.AutoSync,
                lastSyncAt = cfg.LastSyncAt,
                lastSyncSummary = cfg.LastSyncSummary
            };
        }
    }

    public object Disconnect()
    {
        lock (_lock)
        {
            try { if (File.Exists(_configPath)) File.Delete(_configPath); } catch { }
            return new
            {
                configured = false,
                hasToken = false,
                tokenMasked = "",
                username = "",
                gistId = "",
                gistUrl = "",
                autoSync = true,
                lastSyncAt = "",
                lastSyncSummary = ""
            };
        }
    }

    public object Pull()
    {
        lock (_lock)
        {
            var cfg = LoadConfig();
            string token = UnprotectToken(cfg);
            if (string.IsNullOrWhiteSpace(token))
                throw new InvalidOperationException("尚未設定 GitHub Token，請先連線雲端。");

            if (string.IsNullOrWhiteSpace(cfg.GistId))
            {
                var found = FindExistingGist(token);
                if (!found.HasValue)
                {
                    return new { found = false, gistId = "", gistUrl = "", updatedAt = "", backup = (object?)null };
                }
                cfg.GistId = found.Value.Id;
                cfg.GistUrl = found.Value.Url;
                PersistConfig(cfg);
            }

            using var req = CreateRequest(HttpMethod.Get, $"https://api.github.com/gists/{Uri.EscapeDataString(cfg.GistId)}", token);
            using var resp = _http.Send(req);
            string body = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult();

            if ((int)resp.StatusCode == 404)
            {
                // Gist may have been deleted; re-discover
                var found = FindExistingGist(token);
                if (!found.HasValue)
                {
                    cfg.GistId = "";
                    cfg.GistUrl = "";
                    PersistConfig(cfg);
                    return new { found = false, gistId = "", gistUrl = "", updatedAt = "", backup = (object?)null };
                }
                cfg.GistId = found.Value.Id;
                cfg.GistUrl = found.Value.Url;
                PersistConfig(cfg);

                using var req2 = CreateRequest(HttpMethod.Get, $"https://api.github.com/gists/{Uri.EscapeDataString(cfg.GistId)}", token);
                using var resp2 = _http.Send(req2);
                body = resp2.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                EnsureSuccess(resp2, body);
            }
            else
            {
                EnsureSuccess(resp, body);
            }

            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            string htmlUrl = root.TryGetProperty("html_url", out var hu) ? (hu.GetString() ?? "") : cfg.GistUrl;
            string updatedAt = root.TryGetProperty("updated_at", out var ua) ? (ua.GetString() ?? "") : "";
            if (!string.IsNullOrEmpty(htmlUrl)) cfg.GistUrl = htmlUrl;

            string? content = null;
            if (root.TryGetProperty("files", out var files) && files.ValueKind == JsonValueKind.Object)
            {
                if (files.TryGetProperty(GistFileName, out var fObj))
                {
                    bool truncated = fObj.TryGetProperty("truncated", out var tr) && tr.ValueKind == JsonValueKind.True;
                    if (truncated && fObj.TryGetProperty("raw_url", out var ru) && !string.IsNullOrEmpty(ru.GetString()))
                    {
                        using var rawReq = CreateRequest(HttpMethod.Get, ru.GetString()!, token);
                        using var rawResp = _http.Send(rawReq);
                        string rawBody = rawResp.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                        EnsureSuccess(rawResp, rawBody);
                        content = rawBody;
                    }
                    else if (fObj.TryGetProperty("content", out var ct))
                    {
                        content = ct.GetString();
                    }
                }
            }

            if (string.IsNullOrWhiteSpace(content))
            {
                return new { found = false, gistId = cfg.GistId, gistUrl = cfg.GistUrl, updatedAt, backup = (object?)null };
            }

            JsonElement backupEl = JsonSerializer.Deserialize<JsonElement>(content);
            cfg.LastSyncAt = DateTime.UtcNow.ToString("o");
            cfg.LastSyncSummary = "已從雲端拉取";
            PersistConfig(cfg);

            return new
            {
                found = true,
                gistId = cfg.GistId,
                gistUrl = cfg.GistUrl,
                updatedAt,
                backup = backupEl
            };
        }
    }

    public object Push(string contentJson)
    {
        lock (_lock)
        {
            var cfg = LoadConfig();
            string token = UnprotectToken(cfg);
            if (string.IsNullOrWhiteSpace(token))
                throw new InvalidOperationException("尚未設定 GitHub Token，請先連線雲端。");

            if (string.IsNullOrWhiteSpace(cfg.GistId))
            {
                var found = FindExistingGist(token);
                if (found.HasValue)
                {
                    cfg.GistId = found.Value.Id;
                    cfg.GistUrl = found.Value.Url;
                }
            }

            var filesPayload = new Dictionary<string, object>
            {
                [GistFileName] = new { content = string.IsNullOrWhiteSpace(contentJson) ? "{}" : contentJson }
            };

            string payloadJson;
            HttpMethod method;
            string url;
            if (!string.IsNullOrWhiteSpace(cfg.GistId))
            {
                method = HttpMethod.Patch;
                url = $"https://api.github.com/gists/{Uri.EscapeDataString(cfg.GistId)}";
                payloadJson = JsonSerializer.Serialize(new { description = GistDescription, files = filesPayload });
            }
            else
            {
                method = HttpMethod.Post;
                url = "https://api.github.com/gists";
                payloadJson = JsonSerializer.Serialize(new { description = GistDescription, @public = false, files = filesPayload });
            }

            using var req = CreateRequest(method, url, token);
            req.Content = new StringContent(payloadJson, Encoding.UTF8, "application/json");
            using var resp = _http.Send(req);
            string body = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult();

            if ((int)resp.StatusCode == 404 && method == HttpMethod.Patch)
            {
                // Fallback to creating a fresh private gist if old gist ID was deleted
                using var req2 = CreateRequest(HttpMethod.Post, "https://api.github.com/gists", token);
                string createJson = JsonSerializer.Serialize(new { description = GistDescription, @public = false, files = filesPayload });
                req2.Content = new StringContent(createJson, Encoding.UTF8, "application/json");
                using var resp2 = _http.Send(req2);
                body = resp2.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                EnsureSuccess(resp2, body);
            }
            else
            {
                EnsureSuccess(resp, body);
            }

            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            cfg.GistId = root.TryGetProperty("id", out var idEl) ? (idEl.GetString() ?? cfg.GistId) : cfg.GistId;
            cfg.GistUrl = root.TryGetProperty("html_url", out var hu) ? (hu.GetString() ?? cfg.GistUrl) : cfg.GistUrl;
            string updatedAt = root.TryGetProperty("updated_at", out var ua) ? (ua.GetString() ?? "") : "";
            cfg.LastSyncAt = DateTime.UtcNow.ToString("o");
            cfg.LastSyncSummary = "已同步至雲端";
            PersistConfig(cfg);

            return new
            {
                pushed = true,
                gistId = cfg.GistId,
                gistUrl = cfg.GistUrl,
                updatedAt,
                lastSyncAt = cfg.LastSyncAt
            };
        }
    }

    private (string Username, string Scopes) VerifyToken(string token)
    {
        using var req = CreateRequest(HttpMethod.Get, "https://api.github.com/user", token);
        using var resp = _http.Send(req);
        string body = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult();
        EnsureSuccess(resp, body);
        using var doc = JsonDocument.Parse(body);
        string login = doc.RootElement.TryGetProperty("login", out var l) ? (l.GetString() ?? "") : "";
        string scopes = resp.Headers.TryGetValues("X-OAuth-Scopes", out var vals) ? string.Join(", ", vals) : "";
        if (!string.IsNullOrEmpty(scopes) && !scopes.Contains("gist", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("此 Token 未勾選 gist 權限！請重新建立並勾選「gist」權限。");
        return (login, scopes);
    }

    private (string Id, string Url)? FindExistingGist(string token)
    {
        using var req = CreateRequest(HttpMethod.Get, "https://api.github.com/gists?per_page=100", token);
        using var resp = _http.Send(req);
        string body = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult();
        if (!resp.IsSuccessStatusCode) return null;

        using var doc = JsonDocument.Parse(body);
        if (doc.RootElement.ValueKind != JsonValueKind.Array) return null;
        foreach (var item in doc.RootElement.EnumerateArray())
        {
            if (item.TryGetProperty("files", out var files) && files.ValueKind == JsonValueKind.Object)
            {
                if (files.TryGetProperty(GistFileName, out _))
                {
                    string id = item.TryGetProperty("id", out var idEl) ? (idEl.GetString() ?? "") : "";
                    string url = item.TryGetProperty("html_url", out var uEl) ? (uEl.GetString() ?? "") : "";
                    if (!string.IsNullOrEmpty(id)) return (id, url);
                }
            }
        }
        return null;
    }

    private static HttpRequestMessage CreateRequest(HttpMethod method, string url, string token)
    {
        var req = new HttpRequestMessage(method, url);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return req;
    }

    private static void EnsureSuccess(HttpResponseMessage resp, string body)
    {
        if (resp.IsSuccessStatusCode) return;
        string msg = $"GitHub API 錯誤 ({(int)resp.StatusCode})";
        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("message", out var m) && !string.IsNullOrWhiteSpace(m.GetString()))
                msg = $"GitHub API 錯誤 ({(int)resp.StatusCode})：{m.GetString()}";
        }
        catch { }
        if ((int)resp.StatusCode == 401)
            msg = "GitHub Token 無效或已過期（401 Unauthorized），請重新貼上有效 Token。";
        else if ((int)resp.StatusCode == 403)
            msg = "GitHub 權限不足（403 Forbidden），請確認 Token 已勾選 gist 權限。";
        throw new InvalidOperationException(msg);
    }

    private StoredConfig LoadConfig()
    {
        if (!File.Exists(_configPath)) return new StoredConfig();
        try
        {
            return JsonSerializer.Deserialize<StoredConfig>(File.ReadAllText(_configPath, Encoding.UTF8)) ?? new StoredConfig();
        }
        catch
        {
            return new StoredConfig();
        }
    }

    private void PersistConfig(StoredConfig cfg)
    {
        string tmp = _configPath + ".tmp";
        File.WriteAllText(tmp, JsonSerializer.Serialize(cfg, new JsonSerializerOptions { WriteIndented = true }), new UTF8Encoding(false));
        File.Move(tmp, _configPath, overwrite: true);
    }

    private static object BuildStatusObject(StoredConfig cfg, string token)
    {
        bool hasToken = !string.IsNullOrWhiteSpace(token);
        return new
        {
            configured = hasToken,
            hasToken,
            tokenMasked = hasToken ? MaskToken(token) : "",
            username = cfg.Username,
            gistId = cfg.GistId,
            gistUrl = cfg.GistUrl,
            autoSync = cfg.AutoSync,
            lastSyncAt = cfg.LastSyncAt,
            lastSyncSummary = cfg.LastSyncSummary
        };
    }

    private static string MaskToken(string token)
    {
        if (string.IsNullOrEmpty(token)) return "";
        if (token.Length <= 10) return "••••" + token[^Math.Min(4, token.Length)..];
        return token[..4] + "••••••••" + token[^4..];
    }

    private static void ProtectToken(StoredConfig cfg, string token)
    {
        try
        {
            byte[] plain = Encoding.UTF8.GetBytes(token);
            byte[] enc = DpapiProtect(plain);
            cfg.TokenProtected = Convert.ToBase64String(enc);
            cfg.TokenPlainFallback = "";
        }
        catch
        {
            cfg.TokenProtected = "";
            cfg.TokenPlainFallback = Convert.ToBase64String(Encoding.UTF8.GetBytes(token));
        }
    }

    private static string UnprotectToken(StoredConfig cfg)
    {
        if (!string.IsNullOrWhiteSpace(cfg.TokenProtected))
        {
            try
            {
                byte[] enc = Convert.FromBase64String(cfg.TokenProtected);
                return Encoding.UTF8.GetString(DpapiUnprotect(enc));
            }
            catch { }
        }
        if (!string.IsNullOrWhiteSpace(cfg.TokenPlainFallback))
        {
            try { return Encoding.UTF8.GetString(Convert.FromBase64String(cfg.TokenPlainFallback)); } catch { }
        }
        return "";
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct DATA_BLOB
    {
        public int cbData;
        public IntPtr pbData;
    }

    [DllImport("crypt32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool CryptProtectData(
        ref DATA_BLOB pDataIn, string? szDataDescr, IntPtr pOptionalEntropy,
        IntPtr pvReserved, IntPtr pPromptStruct, int dwFlags, out DATA_BLOB pDataOut);

    [DllImport("crypt32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool CryptUnprotectData(
        ref DATA_BLOB pDataIn, IntPtr ppszDataDescr, IntPtr pOptionalEntropy,
        IntPtr pvReserved, IntPtr pPromptStruct, int dwFlags, out DATA_BLOB pDataOut);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr LocalFree(IntPtr hMem);

    private static byte[] DpapiProtect(byte[] data)
    {
        var input = new DATA_BLOB { cbData = data.Length, pbData = Marshal.AllocHGlobal(data.Length) };
        Marshal.Copy(data, 0, input.pbData, data.Length);
        try
        {
            if (!CryptProtectData(ref input, "AmberCloudSync", IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, 0, out var output))
                throw new InvalidOperationException("DPAPI protect failed");
            try
            {
                byte[] res = new byte[output.cbData];
                Marshal.Copy(output.pbData, res, 0, output.cbData);
                return res;
            }
            finally { LocalFree(output.pbData); }
        }
        finally { Marshal.FreeHGlobal(input.pbData); }
    }

    private static byte[] DpapiUnprotect(byte[] data)
    {
        var input = new DATA_BLOB { cbData = data.Length, pbData = Marshal.AllocHGlobal(data.Length) };
        Marshal.Copy(data, 0, input.pbData, data.Length);
        try
        {
            if (!CryptUnprotectData(ref input, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, 0, out var output))
                throw new InvalidOperationException("DPAPI unprotect failed");
            try
            {
                byte[] res = new byte[output.cbData];
                Marshal.Copy(output.pbData, res, 0, output.cbData);
                return res;
            }
            finally { LocalFree(output.pbData); }
        }
        finally { Marshal.FreeHGlobal(input.pbData); }
    }
}
