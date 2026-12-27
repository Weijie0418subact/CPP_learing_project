using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace CPPLearningAcademy;

public sealed class MainForm : Form
{
    private const int DWMWA_USE_IMMERSIVE_DARK_MODE_BEFORE_20H1 = 19;
    private const int DWMWA_USE_IMMERSIVE_DARK_MODE = 20;

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

    private const string AppVersion = "1.4.1";
    private readonly string _baseDir;
    private readonly JudgeEngine _engine;
    private readonly CloudSyncService _cloud;
    private readonly ContentUpdateService _contentUpdater;
    private readonly AppUpdateService _appUpdater;
    private readonly WebView2 _webView;
    private readonly string _progressFile;

    public MainForm(string baseDir)
    {
        _baseDir = baseDir;
        _engine = new JudgeEngine(baseDir);

        string dataRoot = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CPPLearningAcademy");
        Directory.CreateDirectory(dataRoot);
        _progressFile = Path.Combine(dataRoot, "progress.json");
        _cloud = new CloudSyncService(dataRoot);
        _contentUpdater = new ContentUpdateService(baseDir, dataRoot, AppVersion, _engine);
        _appUpdater = new AppUpdateService(baseDir, AppVersion);

        Text = "Amber C++ & CPE Academy";
        Width = 1400;
        Height = 880;
        MinimumSize = new Size(1024, 660);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(24, 19, 16);
        ForeColor = Color.FromArgb(239, 228, 212);
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

        SetTitleBarTheme(true);
        _webView = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(24, 19, 16) };
        Controls.Add(_webView);
        Load += async (_, _) => await InitWebViewAsync();
    }

    private void SetTitleBarTheme(bool isDark)
    {
        try
        {
            int val = isDark ? 1 : 0;
            if (DwmSetWindowAttribute(Handle, DWMWA_USE_IMMERSIVE_DARK_MODE, ref val, sizeof(int)) != 0)
                DwmSetWindowAttribute(Handle, DWMWA_USE_IMMERSIVE_DARK_MODE_BEFORE_20H1, ref val, sizeof(int));
            BackColor = isDark ? Color.FromArgb(24, 19, 16) : Color.FromArgb(246, 239, 228);
            if (_webView != null) _webView.DefaultBackgroundColor = BackColor;
        }
        catch { }
    }

    private async Task InitWebViewAsync()
    {
        try
        {
            string userDataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CPPLearningAcademy", "WebView2");
            Directory.CreateDirectory(userDataDir);
            var env = await CoreWebView2Environment.CreateAsync(null, userDataDir);
            await _webView.EnsureCoreWebView2Async(env);
            var core = _webView.CoreWebView2;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = true;
            core.SetVirtualHostNameToFolderMapping("cppacademy.local", _contentUpdater.GetActiveStaticDir(), CoreWebView2HostResourceAccessKind.Allow);
            core.WebMessageReceived += OnWebMessageReceived;
            _webView.Source = new Uri($"https://cppacademy.local/index.html?v={AppVersion}");
        }
        catch (Exception ex)
        {
            MessageBox.Show($"WebView2 初始化失敗：{ex.Message}\n\n請確認系統已安裝 Microsoft Edge WebView2 Runtime。", "錯誤", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    private async void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        long id = 0;
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            if (root.TryGetProperty("id", out var idEl)) id = idEl.GetInt64();
            string action = root.GetProperty("action").GetString() ?? "";
            JsonElement payload = root.TryGetProperty("payload", out var pEl) ? pEl.Clone() : default;

            if (action == "set_theme")
            {
                string theme = payload.TryGetProperty("theme", out var th) ? (th.GetString() ?? "dark") : "dark";
                SetTitleBarTheme(theme != "light");
                _webView.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { id, ok = true, data = new { theme } }));
                return;
            }
            if (action == "export_backup")
            {
                string filename = payload.TryGetProperty("filename", out var fn) ? (fn.GetString() ?? "amber-cpp-backup.json") : "amber-cpp-backup.json";
                string content = payload.TryGetProperty("content", out var ct) ? (ct.GetString() ?? "{}") : "{}";
                var res = ExportBackupDialog(filename, content);
                _webView.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { id, ok = true, data = res }));
                return;
            }
            if (action == "curriculum")
            {
                _webView.CoreWebView2.PostWebMessageAsJson($"{{\"id\":{id},\"ok\":true,\"data\":{_engine.GetCurriculumJson()}}}");
                return;
            }
            if (action == "content_check_update")
            {
                bool force = payload.TryGetProperty("force", out var fr) && fr.ValueKind == JsonValueKind.True;
                object res = await Task.Run(() => _contentUpdater.CheckAndApplyUpdate(force));
                try { _webView.CoreWebView2.SetVirtualHostNameToFolderMapping("cppacademy.local", _contentUpdater.GetActiveStaticDir(), CoreWebView2HostResourceAccessKind.Allow); } catch { }
                _webView.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { id, ok = true, data = res }));
                return;
            }
            if (action == "content_reset_cache")
            {
                object res = await Task.Run(() => _contentUpdater.ResetCache());
                try { _webView.CoreWebView2.SetVirtualHostNameToFolderMapping("cppacademy.local", _contentUpdater.GetActiveStaticDir(), CoreWebView2HostResourceAccessKind.Allow); } catch { }
                _webView.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { id, ok = true, data = res }));
                return;
            }

            object? result = await Task.Run<object?>(() => HandleAction(action, payload));
            _webView.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { id, ok = true, data = result }));
        }
        catch (Exception ex)
        {
            try { _webView.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new { id, ok = false, error = ex.Message })); } catch { }
        }
    }

    private object? HandleAction(string action, JsonElement payload) => action switch
    {
        "health" => _engine.GetHealth(),
        "problems" => new { problems = _engine.GetProblems() },
        "problem_detail" => _engine.GetProblemDetail(payload.GetProperty("id").GetString() ?? "") ?? throw new InvalidOperationException("找不到題目"),
        "submit" => _engine.Submit(
            payload.GetProperty("problem_id").GetString() ?? "",
            payload.TryGetProperty("language", out var l1) ? (l1.GetString() ?? "cpp_gpp") : "cpp_gpp",
            payload.TryGetProperty("code", out var c1) ? (c1.GetString() ?? "") : ""),
        "run" => _engine.RunCustom(
            payload.TryGetProperty("language", out var l2) ? (l2.GetString() ?? "cpp_gpp") : "cpp_gpp",
            payload.TryGetProperty("code", out var c2) ? (c2.GetString() ?? "") : "",
            payload.TryGetProperty("stdin", out var s2) ? (s2.GetString() ?? "") : ""),
        "judge_mini" => _engine.JudgeMini(
            payload.TryGetProperty("language", out var l3) ? (l3.GetString() ?? "cpp_gpp") : "cpp_gpp",
            payload.TryGetProperty("code", out var c3) ? (c3.GetString() ?? "") : "",
            payload.TryGetProperty("cases", out var cs) ? (JsonSerializer.Deserialize<List<MiniCaseInput>>(cs.GetRawText()) ?? new()) : new()),
        "load_progress" => LoadProgress(),
        "save_progress" => SaveProgress(payload),
        "cloud_status" => _cloud.GetStatus(),
        "cloud_save_config" => _cloud.SaveConfig(
            payload.TryGetProperty("token", out var tk) ? tk.GetString() : null,
            payload.TryGetProperty("gistId", out var gi) ? gi.GetString() : null,
            payload.TryGetProperty("autoSync", out var au) && (au.ValueKind == JsonValueKind.True || au.ValueKind == JsonValueKind.False) ? au.GetBoolean() : null),
        "cloud_disconnect" => _cloud.Disconnect(),
        "cloud_pull" => _cloud.Pull(),
        "cloud_push" => _cloud.Push(payload.TryGetProperty("content", out var cc) ? (cc.GetString() ?? "{}") : "{}"),
        "content_status" => _contentUpdater.GetStatus(),
        "content_check_update" => _contentUpdater.CheckAndApplyUpdate(
            payload.TryGetProperty("force", out var fr) && fr.ValueKind == JsonValueKind.True),
        "content_reset_cache" => _contentUpdater.ResetCache(),
        "app_check_update" => _appUpdater.CheckForUpdate(),
        "app_install_update" => _appUpdater.DownloadAndScheduleRestart(() =>
        {
            Task.Delay(350).ContinueWith(_ =>
            {
                try { BeginInvoke(() => Application.Exit()); } catch { }
            });
        }),
        "open_url" => OpenExternalUrl(payload.TryGetProperty("url", out var u) ? (u.GetString() ?? "") : ""),
        _ => throw new InvalidOperationException($"未知的動作: {action}")
    };

    private static object OpenExternalUrl(string url)
    {
        if (!string.IsNullOrWhiteSpace(url) && (url.StartsWith("https://", StringComparison.OrdinalIgnoreCase) || url.StartsWith("http://", StringComparison.OrdinalIgnoreCase)))
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            return new { opened = true };
        }
        return new { opened = false };
    }

    private object? LoadProgress()
    {
        if (!File.Exists(_progressFile)) return null;
        try { return JsonSerializer.Deserialize<JsonElement>(File.ReadAllText(_progressFile, Encoding.UTF8)); } catch { return null; }
    }

    private object SaveProgress(JsonElement payload)
    {
        if (payload.TryGetProperty("progress", out var prog))
            File.WriteAllText(_progressFile, prog.GetRawText(), new UTF8Encoding(false));
        return new { saved = true };
    }

    private object ExportBackupDialog(string filename, string content)
    {
        using var dlg = new SaveFileDialog
        {
            Title = "匯出學習紀錄與程式碼備份",
            Filter = "JSON 備份檔 (*.json)|*.json|所有檔案 (*.*)|*.*",
            DefaultExt = "json",
            FileName = filename,
            InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory)
        };
        if (dlg.ShowDialog(this) != DialogResult.OK)
            return new { saved = false, cancelled = true, path = "" };
        File.WriteAllText(dlg.FileName, content, new UTF8Encoding(false));
        return new { saved = true, cancelled = false, path = dlg.FileName };
    }
}
