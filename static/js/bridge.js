// Unified RPC bridge: supports WebView2 postMessage AND macOS/browser HTTP fallback.
window.Bridge = (() => {
  const isWebView2 = Boolean(
    window.chrome && window.chrome.webview && typeof window.chrome.webview.postMessage === "function"
  );

  let nextId = 1;
  const pending = new Map();

  if (isWebView2) {
    window.chrome.webview.addEventListener("message", (ev) => {
      const msg = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
      if (!msg || typeof msg.id !== "number") return;
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      if (msg.ok) entry.resolve(msg.data);
      else entry.reject(new Error(msg.error || "Unknown host error"));
    });
  }

  async function call(action, payload = {}) {
    if (isWebView2) {
      return new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        window.chrome.webview.postMessage({ id, action, payload });
      });
    }

    const res = await fetch("/api/" + encodeURIComponent(action), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || `API ${action} failed`);
    return json.data;
  }

  async function exportBackup(filename, content) {
    try {
      const res = await call("export_backup", { filename, content });
      if (res && (res.saved || res.cancelled)) return res;
    } catch {
      // Fallback to browser Blob download
    }
    const blob = new Blob([content], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { saved: true, cancelled: false, path: filename };
  }

  return {
    isDesktop: isWebView2,
    defaultLanguage: "cpp_gpp",
    call,
    getHealth: () => call("health"),
    getCurriculum: () => call("curriculum"),
    getProblems: () => call("problems"),
    getProblemDetail: (id) => call("problem_detail", { id }),
    submit: (problem_id, language, code) => call("submit", { problem_id, language, code }),
    runCustom: (language, code, stdin) => call("run", { language, code, stdin }),
    judgeMini: (language, code, cases) => call("judge_mini", { language, code, cases }),
    loadProgress: () => call("load_progress"),
    saveProgress: (progress) => call("save_progress", { progress }),
    exportBackup,
    getCloudStatus: () => call("cloud_status"),
    saveCloudConfig: (cfg) => call("cloud_save_config", cfg || {}),
    disconnectCloud: () => call("cloud_disconnect"),
    cloudPull: () => call("cloud_pull"),
    cloudPush: (content) => call("cloud_push", { content }),
    getContentStatus: () => call("content_status"),
    checkContentUpdate: (force = false) => call("content_check_update", { force: Boolean(force) }),
    resetContentCache: () => call("content_reset_cache"),
    openUrl: (url) => call("open_url", { url }).catch(() => { window.open(url, "_blank"); }),
    setTheme: (theme) => call("set_theme", { theme })
  };
})();
