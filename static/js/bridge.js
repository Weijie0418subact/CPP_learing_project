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
    checkAppUpdate: () => call("app_check_update"),
    installAppUpdate: () => call("app_install_update"),
    openUrl: (url) => call("open_url", { url }).catch(() => { window.open(url, "_blank"); }),
    setTheme: (theme) => call("set_theme", { theme })
  };
})();

// BYOK Google Gemini AI Teaching Assistant (Zero external deps, isolated localStorage keys).
window.AiAssistant = (() => {
  const LS_API_KEY = "amber_cpp_gemini_api_key";
  const LS_MODEL = "amber_cpp_gemini_model";
  const LS_CUSTOM_MODEL = "amber_cpp_gemini_custom_model";
  const LS_SYSTEM_PROMPT = "amber_cpp_gemini_system_prompt";
  const LS_DRAWER_WIDTH = "amber_cpp_ai_drawer_width";
  const DEFAULT_MODEL = "gemini-3.5-flash-lite";
  const AI_STUDIO_URL = "https://aistudio.google.com/apikey";

  const PRESET_MODELS = [
    {
      id: "gemini-3.5-flash-lite",
      shortLabel: "Flash-Lite",
      desc: "預設｜免費額度高、速度最快，適合日常 CE 提示與 C++ 基礎題"
    },
    {
      id: "gemini-helium",
      shortLabel: "Helium Low",
      desc: "新一代程式與推理主力模型（強制低思考模式 thinkingLevel: LOW，兼顧速度與品質）"
    },
    {
      id: "gemini-4-hydrogen",
      shortLabel: "Gemini 4 Hydrogen",
      desc: "進階邏輯與 CPE 演算法解析（強制低思考模式以節省額度）"
    }
  ];

  const DEFAULT_SYSTEM_INSTRUCTION = [
    "你是「Amber C++ & CPE Academy」的專屬 C++17 與 CPE 程式競賽 AI 助教，請一律使用繁體中文回答。",
    "你非常熟悉 g++、clang++ 與 MSVC cl.exe 的編譯錯誤訊息與行為差異。",
    "1. 面對 CE（編譯錯誤）：請先明確指出出錯的行號（參考使用者附帶的 1-based 行號），用白話解釋出錯原因與背後的 C++ 語法觀念，再給出具體修改方向。",
    "2. 面對 WA / PE / RE / TLE（特別是 CPE 演算法題）：請從邊界條件、PE 空白與換行格式、陣列越界或 int 溢位（需改用 long long）、以及演算法時間複雜度方向引導排查。",
    "3. 預設採「引導不暴雷」原則：不要一開始就直接給出整題完整正解程式碼，先指出問題點、觀念提示或關鍵小片段；只有在使用者明確要求看完整範例實作時，才提供完整程式碼。",
    "4. 回答保持精簡清晰、分段有條理，善用粗體、條列與行內程式碼標示。"
  ].join("\n");

  // Per-context isolated chat histories: Map<contextKey, Array<{role, text, fallbackNote, isError}>>
  const histories = new Map();
  let activeContextKey = "global";
  let activeContextLabel = "一般 C++ 問答";
  let contextProvider = null;
  let currentAbort = null;
  let isStreaming = false;
  let initialized = false;

  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getApiKey() {
    try { return (localStorage.getItem(LS_API_KEY) || "").trim(); } catch { return ""; }
  }
  function setApiKey(key) {
    try {
      const k = (key || "").trim();
      if (k) localStorage.setItem(LS_API_KEY, k);
      else localStorage.removeItem(LS_API_KEY);
    } catch {}
    updateBadges();
  }
  function getPresetModel() {
    try {
      const m = (localStorage.getItem(LS_MODEL) || "").trim();
      return PRESET_MODELS.some((x) => x.id === m) ? m : DEFAULT_MODEL;
    } catch {
      return DEFAULT_MODEL;
    }
  }
  function setPresetModel(model) {
    try { localStorage.setItem(LS_MODEL, model || DEFAULT_MODEL); } catch {}
    syncQuickModelSelect();
  }
  function getCustomModel() {
    try { return (localStorage.getItem(LS_CUSTOM_MODEL) || "").trim(); } catch { return ""; }
  }
  function setCustomModel(model) {
    try {
      const m = (model || "").trim();
      if (m) localStorage.setItem(LS_CUSTOM_MODEL, m);
      else localStorage.removeItem(LS_CUSTOM_MODEL);
    } catch {}
    syncQuickModelSelect();
  }
  function getEffectiveModel() {
    return getCustomModel() || getPresetModel();
  }
  function getSystemInstruction() {
    try {
      const custom = (localStorage.getItem(LS_SYSTEM_PROMPT) || "").trim();
      return custom || DEFAULT_SYSTEM_INSTRUCTION;
    } catch {
      return DEFAULT_SYSTEM_INSTRUCTION;
    }
  }
  function setSystemInstruction(text) {
    try {
      const trimmed = String(text || "").trim();
      if (!trimmed || trimmed === DEFAULT_SYSTEM_INSTRUCTION.trim()) {
        localStorage.removeItem(LS_SYSTEM_PROMPT);
      } else {
        localStorage.setItem(LS_SYSTEM_PROMPT, trimmed);
      }
    } catch {}
  }

  function buildFallbackChain(startModel) {
    if (/^gemini-(?:4-|helium\b)/i.test(startModel)) {
      return [startModel, "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
    }
    if (startModel === "gemini-3.5-flash-lite") {
      return ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
    }
    return [startModel];
  }

  function buildGenerationConfig(model) {
    // Gemini 4 / Gemini Helium rule: enforce LOW thinkingLevel and NEVER send temperature!
    if (/^gemini-(?:4-|helium\b)/i.test(model)) {
      return { thinkingConfig: { thinkingLevel: "LOW" } };
    }
    return undefined;
  }

  function addLineNumbers(code) {
    const lines = String(code || "").replace(/\r\n/g, "\n").split("\n");
    return lines.map((line, i) => `${i + 1}: ${line}`).join("\n");
  }

  function truncate(s, maxLen = 1200) {
    const str = String(s || "");
    if (str.length <= maxLen) return str;
    return str.slice(0, maxLen) + `\n…（已截斷，原長 ${str.length} 字元）`;
  }

  function formatContextSnapshot(ctx) {
    if (!ctx) return "";
    const parts = [];
    if (ctx.mode === "judge") {
      parts.push(`【目前模式】實戰評測題目`);
      parts.push(`- 題號與標題：${ctx.problemId || ""} ${ctx.title || ""}`);
      if (ctx.unitLabel) parts.push(`- 所屬單元／系列：${ctx.unitLabel}`);
      if (ctx.tags && ctx.tags.length) parts.push(`- 標籤：${ctx.tags.join(", ")}`);
      if (ctx.compiler) parts.push(`- 使用編譯器：${ctx.compiler}`);
      if (ctx.statement) parts.push(`\n【題目敘述】\n${ctx.statement}`);
      if (ctx.inputSpec) parts.push(`【輸入格式】\n${ctx.inputSpec}`);
      if (ctx.outputSpec) parts.push(`【輸出格式】\n${ctx.outputSpec}`);
      if (ctx.note) parts.push(`【題目備註／提示】\n${truncate(ctx.note, 900)}`);
    } else if (ctx.mode === "mini_code") {
      parts.push(`【目前模式】互動微課程・即時微實作`);
      if (ctx.lessonTitle) parts.push(`- 所屬課程：${ctx.lessonTitle}`);
      if (ctx.title) parts.push(`- 實驗標題：${ctx.title}`);
      if (ctx.compiler) parts.push(`- 使用編譯器：${ctx.compiler}`);
      if (ctx.statement) parts.push(`\n【實驗題目與目標】\n${ctx.statement}`);
    } else {
      parts.push(`【目前畫面】${ctx.label || "一般瀏覽頁面"}`);
    }

    if (ctx.samples && ctx.samples.length) {
      parts.push("\n【範例測資】");
      ctx.samples.slice(0, 3).forEach((s, i) => {
        parts.push(`範例 #${i + 1} 輸入：\n${truncate(s.input, 400)}\n範例 #${i + 1} 預期輸出：\n${truncate(s.output, 400)}`);
      });
    }

    if (typeof ctx.code === "string" && ctx.code.trim().length > 0) {
      parts.push(`\n【使用者目前的 C++ 程式碼（含 1-based 行號）】\n\`\`\`cpp\n${addLineNumbers(ctx.code)}\n\`\`\``);
    }

    if (ctx.lastResult) {
      const r = ctx.lastResult;
      parts.push(`\n【最近一次評測結果】`);
      parts.push(`- 判定：${r.verdict || r.status || "未知"}（通過 ${r.passed ?? "-"}/${r.total ?? "-"}，耗時 ${r.total_time_ms ?? r.time_ms ?? "-"} ms）`);
      if (r.compile_error) {
        parts.push(`- 完整編譯錯誤輸出：\n\`\`\`\n${truncate(r.compile_error, 2500)}\n\`\`\``);
      }
      if (Array.isArray(r.cases) && r.cases.length > 0) {
        parts.push(`- 各筆測資比對明細：`);
        r.cases.forEach((c) => {
          const tag = c.is_sample ? "範例" : "隱藏";
          let line = `  測資 #${c.index} (${tag}) -> ${c.status} (${c.time_ms} ms)`;
          if (c.message) line += `｜${c.message}`;
          parts.push(line);
          if (c.status !== "AC") {
            parts.push(`    輸入：${truncate(c.input, 350)}`);
            parts.push(`    預期輸出：${truncate(c.expected, 350)}`);
            parts.push(`    實際輸出：${truncate(c.actual, 350)}`);
            if (c.stderr) parts.push(`    stderr：${truncate(c.stderr, 350)}`);
          }
        });
      }
    }

    if (ctx.lastRun) {
      const lr = ctx.lastRun;
      parts.push(`\n【最近一次自訂測資執行】`);
      parts.push(`- 狀態：${lr.status}（${lr.time_ms ?? 0} ms）`);
      if (lr.stdin) parts.push(`- 自訂 stdin：\n${truncate(lr.stdin, 400)}`);
      if (lr.compile_error) parts.push(`- 編譯錯誤：\n\`\`\`\n${truncate(lr.compile_error, 2000)}\n\`\`\``);
      if (lr.stdout) parts.push(`- stdout：\n${truncate(lr.stdout, 500)}`);
      if (lr.stderr) parts.push(`- stderr：\n${truncate(lr.stderr, 500)}`);
    }

    return parts.join("\n");
  }

  function renderMarkdown(md) {
    const src = String(md || "").replace(/\r\n/g, "\n");
    const blocks = [];
    const fenceRe = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
    let last = 0;
    let m;
    while ((m = fenceRe.exec(src)) !== null) {
      if (m.index > last) blocks.push({ type: "text", content: src.slice(last, m.index) });
      blocks.push({ type: "code", lang: (m[1] || "").toLowerCase(), content: m[2] });
      last = fenceRe.lastIndex;
    }
    if (last < src.length) blocks.push({ type: "text", content: src.slice(last) });

    function fmtInline(raw) {
      let s = escHtml(raw);
      s = s.replace(/`([^`\n]+)`/g, '<code class="inline-code">$1</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      return s;
    }

    return blocks.map((b) => {
      if (b.type === "code") {
        const inner = (b.lang === "cpp" || b.lang === "c++" || b.lang === "c" || !b.lang) && window.CodeEditor && window.CodeEditor.highlightCpp
          ? window.CodeEditor.highlightCpp(b.content)
          : escHtml(b.content);
        return `<pre><code>${inner}</code></pre>`;
      }
      const lines = b.content.split("\n");
      const html = [];
      let inUl = false;
      let inOl = false;
      const closeLists = () => {
        if (inUl) { html.push("</ul>"); inUl = false; }
        if (inOl) { html.push("</ol>"); inOl = false; }
      };
      for (const rawLine of lines) {
        const line = rawLine.trimEnd();
        const trimmed = line.trim();
        if (!trimmed) {
          closeLists();
          continue;
        }
        const ulMatch = trimmed.match(/^[-*•]\s+(.*)$/);
        const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);
        if (ulMatch) {
          if (inOl) { html.push("</ol>"); inOl = false; }
          if (!inUl) { html.push("<ul>"); inUl = true; }
          html.push(`<li>${fmtInline(ulMatch[1])}</li>`);
        } else if (olMatch) {
          if (inUl) { html.push("</ul>"); inUl = false; }
          if (!inOl) { html.push("<ol>"); inOl = true; }
          html.push(`<li>${fmtInline(olMatch[1])}</li>`);
        } else {
          closeLists();
          const hMatch = trimmed.match(/^#{1,4}\s+(.*)$/);
          if (hMatch) html.push(`<p><strong>${fmtInline(hMatch[1])}</strong></p>`);
          else html.push(`<p>${fmtInline(trimmed)}</p>`);
        }
      }
      closeLists();
      return html.join("");
    }).join("");
  }

  function getHistory() {
    if (!histories.has(activeContextKey)) histories.set(activeContextKey, []);
    return histories.get(activeContextKey);
  }

  function updateBadges() {
    const hasKey = Boolean(getApiKey());
    const btnLbl = document.getElementById("aiSettingsBtnLabel");
    const hasIcon = Boolean(document.getElementById("aiSettingsIcon"));
    const btn = document.getElementById("aiSettingsBtn");
    const labelText = hasKey ? "AI 助教（已設定 Key）" : "AI 助教設定";
    if (btnLbl) btnLbl.textContent = hasIcon ? labelText : `🤖 ${labelText}`;
    if (btn) btn.title = `${labelText} — 設定 Google Gemini API Key 與模型（純本機 BYOK，絕不同步或匯出）`;
    if (window.AppSettings && typeof window.AppSettings.refreshSidebarBadge === "function") {
      window.AppSettings.refreshSidebarBadge();
    }
    const keyBadge = document.getElementById("aiKeyBadge");
    if (keyBadge) {
      keyBadge.textContent = hasKey ? `使用：${getEffectiveModel()}` : "尚未設定 API Key";
      keyBadge.style.color = hasKey ? "var(--fg-dim)" : "var(--warning)";
    }
  }

  function syncQuickModelSelect() {
    const sel = document.getElementById("aiQuickModelSelect");
    if (!sel) return;
    const custom = getCustomModel();
    const preset = getPresetModel();
    const opts = PRESET_MODELS.map((m) => `<option value="${escHtml(m.id)}">${escHtml(m.shortLabel)}</option>`);
    if (custom && !PRESET_MODELS.some((m) => m.id === custom)) {
      opts.push(`<option value="${escHtml(custom)}">自訂：${escHtml(custom)}</option>`);
    }
    sel.innerHTML = opts.join("");
    sel.value = custom || preset;
    updateBadges();
  }

  function updateContextBar() {
    const el = document.getElementById("aiContextSyncText");
    if (!el) return;
    const ctx = contextProvider ? contextProvider() : null;
    if (ctx && ctx.mode === "judge") {
      el.innerHTML = `已同步：<strong>${escHtml(ctx.problemId)}</strong>・題目・測資・程式碼・評測結果`;
    } else if (ctx && ctx.mode === "mini_code") {
      el.innerHTML = `已同步：<strong>微實作</strong>・題目・測資・程式碼・評測結果`;
    } else {
      el.innerHTML = `已同步：<strong>${escHtml(activeContextLabel || "一般 C++ 問答")}</strong>`;
    }
    updateBadges();
  }

  function renderMessages() {
    const host = document.getElementById("aiMessages");
    if (!host) return;
    const list = getHistory();
    if (!list.length) {
      const hasKey = Boolean(getApiKey());
      host.innerHTML = `
        <div class="ai-empty-state">
          <h4>👋 嗨！我是你的 Amber C++ &amp; CPE AI 助教</h4>
          ${hasKey
            ? `<div>我已自動同步你畫面上的<strong>題目、測資、目前程式碼（含行號）與評測結果</strong>，不需要手動複製貼上！</div>
               <div class="ai-quick-prompts">
                 <button class="ai-quick-chip" data-qp="請幫我看看目前的程式碼有沒有邏輯或邊界條件漏洞（先給方向就好）">🔍 幫我健檢目前程式碼</button>
                 <button class="ai-quick-chip" data-qp="請幫我分析這題的解題思路與時間複雜度方向，不要直接給完整解答">💡 解題思路引導</button>
                 <button class="ai-quick-chip" data-qp="請幫我解釋最近一次評測失敗的原因與排查方向">🐛 分析評測錯誤</button>
               </div>`
            : `<div>本功能採 <strong>BYOK（自備免費 Gemini API Key）</strong>，未設定時完全不影響本機離線評測與學習。</div>
               <div class="mt-sm"><button class="btn btn-primary btn-sm" id="aiEmptyOpenSettings">🔑 前往設定 Gemini API Key</button></div>`}
        </div>`;
      host.querySelectorAll("[data-qp]").forEach((btn) => {
        btn.onclick = () => sendMessage(btn.dataset.qp);
      });
      const goBtn = host.querySelector("#aiEmptyOpenSettings");
      if (goBtn) goBtn.onclick = () => openSettings();
      return;
    }

    host.innerHTML = list.map((msg, idx) => {
      const cls = `ai-msg ${msg.role}${msg.isError ? " err" : ""}`;
      const bodyHtml = msg.role === "user"
        ? escHtml(msg.text).replace(/\n/g, "<br/>")
        : `<div class="ai-md">${msg.text ? renderMarkdown(msg.text) : (msg.streaming ? "⏳ 思考與生成回覆中…" : "")}</div>`;
      const meta = msg.role === "assistant" ? `
        <div class="ai-meta-note">
          ${msg.model ? `<span>模型：${escHtml(msg.model)}</span>` : ""}
          ${msg.fallbackNote ? `<span class="ai-fallback-badge">${escHtml(msg.fallbackNote)}</span>` : ""}
          ${msg.aborted ? `<span>（已中止生成）</span>` : ""}
        </div>` : "";
      return `<div class="${cls}" data-idx="${idx}"><div class="ai-bubble">${bodyHtml}</div>${meta}</div>`;
    }).join("");
    host.scrollTop = host.scrollHeight;
  }

  function setStreamingUi(active) {
    isStreaming = active;
    const sendBtn = document.getElementById("aiSendBtn");
    const abortBtn = document.getElementById("aiAbortBtn");
    if (sendBtn) sendBtn.classList.toggle("hidden", active);
    if (abortBtn) abortBtn.classList.toggle("hidden", !active);
  }

  async function callGeminiStream({ apiKey, model, apiContents, signal, onChunk }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    const body = {
      systemInstruction: { parts: [{ text: getSystemInstruction() }] },
      contents: apiContents
    };
    const genCfg = buildGenerationConfig(model);
    if (genCfg) body.generationConfig = genCfg;

    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify(body),
      signal
    });

    if (!resp.ok) {
      let detail = "";
      try {
        const errJson = await resp.json();
        detail = errJson?.error?.message || "";
      } catch {
        try { detail = await resp.text(); } catch {}
      }
      const err = new Error(detail || `HTTP ${resp.status}`);
      err.status = resp.status;
      throw err;
    }

    if (!resp.body || typeof resp.body.getReader !== "function") {
      const raw = await resp.text();
      let combined = "";
      raw.split("\n").forEach((line) => {
        const t = line.trim();
        if (!t.startsWith("data:")) return;
        const payload = t.slice(5).trim();
        if (!payload || payload === "[DONE]") return;
        try {
          const obj = JSON.parse(payload);
          const parts = obj?.candidates?.[0]?.content?.parts || [];
          parts.forEach((p) => { if (!p.thought && typeof p.text === "string") combined += p.text; });
        } catch {}
      });
      if (combined) onChunk(combined);
      return;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const rawLine of lines) {
        const trimmed = rawLine.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const obj = JSON.parse(payload);
          const parts = obj?.candidates?.[0]?.content?.parts || [];
          for (const p of parts) {
            if (!p.thought && typeof p.text === "string" && p.text.length > 0) {
              onChunk(p.text);
            }
          }
        } catch {}
      }
    }
  }

  async function sendMessage(rawText) {
    const text = String(rawText || "").trim();
    if (!text) return;

    const apiKey = getApiKey();
    if (!apiKey) {
      openDrawer();
      renderMessages();
      openSettings("請先填入你的免費 Google Gemini API Key，即可開始使用 AI 助教。");
      return;
    }
    if (isStreaming) return;

    openDrawer();
    updateContextBar();

    const hist = getHistory();
    hist.push({ role: "user", text });

    const assistantMsg = {
      role: "assistant",
      text: "",
      model: getEffectiveModel(),
      fallbackNote: "",
      streaming: true,
      isError: false,
      aborted: false
    };
    hist.push(assistantMsg);
    renderMessages();

    // Build Gemini multi-turn contents with live screen context injected into the latest user turn
    const liveCtx = contextProvider ? contextProvider() : null;
    const ctxBlock = formatContextSnapshot(liveCtx);
    const priorTurns = hist.slice(0, -2).filter((m) => !m.isError && m.text).slice(-12);
    const apiContents = priorTurns.map((m) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.text }]
    }));
    const currentUserPrompt = ctxBlock
      ? `以下是使用者目前畫面的即時上下文：\n${ctxBlock}\n\n---\n使用者提問：\n${text}`
      : text;
    apiContents.push({ role: "user", parts: [{ text: currentUserPrompt }] });

    const chain = buildFallbackChain(getEffectiveModel());
    currentAbort = new AbortController();
    setStreamingUi(true);

    let lastErr = null;
    let succeeded = false;

    for (let i = 0; i < chain.length; i++) {
      const tryModel = chain[i];
      assistantMsg.model = tryModel;
      assistantMsg.text = "";
      assistantMsg.fallbackNote = i > 0 ? `已自動降級為 ${tryModel} 回覆` : "";
      renderMessages();

      try {
        await callGeminiStream({
          apiKey,
          model: tryModel,
          apiContents,
          signal: currentAbort.signal,
          onChunk: (delta) => {
            assistantMsg.text += delta;
            renderMessages();
          }
        });
        succeeded = true;
        break;
      } catch (err) {
        if (err && err.name === "AbortError") {
          assistantMsg.aborted = true;
          succeeded = true;
          break;
        }
        lastErr = err;
        if (err && err.status === 429 && i + 1 < chain.length) {
          continue;
        }
        break;
      }
    }

    assistantMsg.streaming = false;
    if (!succeeded) {
      assistantMsg.isError = true;
      const st = lastErr && lastErr.status;
      if (st === 429) {
        assistantMsg.text = "目前 API 請求已達頻率或免費額度上限（HTTP 429），已嘗試自動降級仍受限。請稍候片刻再試，或至 Google AI Studio 檢查額度。";
      } else if (st === 400 || st === 401 || st === 403) {
        assistantMsg.text = `API Key 無效、權限不足或模型名稱錯誤（HTTP ${st}）。請點擊右上角「⚙️」檢查 Gemini API Key 與模型設定。\n\n詳細訊息：${lastErr.message}`;
      } else if (!navigator.onLine || (lastErr && /Failed to fetch|NetworkError|Load failed/i.test(String(lastErr.message)))) {
        assistantMsg.text = "無法連線至 Google Gemini API（目前可能處於離線狀態或網路連線受阻）。本機離線 C++ 評測仍可正常使用！";
      } else {
        assistantMsg.text = `AI 助教請求失敗：${lastErr ? lastErr.message : "未知錯誤"}`;
      }
    } else if (!assistantMsg.text && !assistantMsg.aborted) {
      assistantMsg.text = "（模型未回傳文字內容，請換個方式提問或切換模型再試。）";
    }

    currentAbort = null;
    setStreamingUi(false);
    renderMessages();
  }

  function abortGeneration() {
    if (currentAbort) {
      try { currentAbort.abort(); } catch {}
    }
  }

  function openDrawer() {
    const drawer = document.getElementById("aiDrawer");
    const resizer = document.getElementById("aiResizer");
    if (!drawer) return;
    drawer.classList.remove("hidden");
    if (resizer) resizer.classList.remove("hidden");
    syncQuickModelSelect();
    updateContextBar();
    renderMessages();
  }

  function closeDrawer() {
    const drawer = document.getElementById("aiDrawer");
    const resizer = document.getElementById("aiResizer");
    if (drawer) drawer.classList.add("hidden");
    if (resizer) resizer.classList.add("hidden");
  }

  function toggleDrawer() {
    const drawer = document.getElementById("aiDrawer");
    if (!drawer) return;
    if (drawer.classList.contains("hidden")) openDrawer();
    else closeDrawer();
  }

  function askCompileError() {
    const apiKey = getApiKey();
    if (!apiKey) {
      openSettings("請先填入你的免費 Google Gemini API Key，即可一鍵分析編譯錯誤原因！");
      return;
    }
    openDrawer();
    sendMessage("請幫我解釋這次編譯錯誤的原因與修改方向");
  }

  function setActiveContext(key, label) {
    const nextKey = key || "global";
    const changed = nextKey !== activeContextKey;
    if (changed && isStreaming) abortGeneration();
    activeContextKey = nextKey;
    if (label) activeContextLabel = label;
    updateContextBar();
    const drawer = document.getElementById("aiDrawer");
    if (changed && drawer && !drawer.classList.contains("hidden")) {
      renderMessages();
    }
  }

  function registerContextProvider(fn) {
    contextProvider = typeof fn === "function" ? fn : null;
    updateContextBar();
  }

  async function testConnection(apiKey, model) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const body = {
      contents: [{ role: "user", parts: [{ text: "請只回覆 OK" }] }]
    };
    const genCfg = buildGenerationConfig(model);
    if (genCfg) body.generationConfig = { ...genCfg, maxOutputTokens: 64 };
    else body.generationConfig = { maxOutputTokens: 16 };

    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify(body)
    });
    if (!resp.ok) {
      let msg = `HTTP ${resp.status}`;
      try {
        const j = await resp.json();
        if (j?.error?.message) msg += `：${j.error.message}`;
      } catch {}
      throw new Error(msg);
    }
    return true;
  }

  function renderSettingsInto(containerEl, bannerNote = "") {
    if (!containerEl) return;

    const savedKey = getApiKey();
    const savedModel = getPresetModel();
    const savedCustom = getCustomModel();

    containerEl.innerHTML = `
      ${bannerNote ? `<div class="spec-box" style="margin-top:0;border-color:var(--primary)">${escHtml(bannerNote)}</div>` : ""}
      <div class="spec-box" style="margin-top:0">
        <h4>🔑 1. Google Gemini API Key（自備免費金鑰）</h4>
        <div class="tiny" style="color:var(--fg-muted);line-height:1.65;margin-bottom:8px">
          前往 Google AI Studio 免費建立一把 Gemini API Key，貼上後即可在解題與微實作中直接詢問 AI 助教。
        </div>
        <div class="toolbar-group mb-sm">
          <button class="btn btn-ghost btn-sm" id="aiOpenStudioBtn">🔗 前往 Google AI Studio 免費取得 Key ↗</button>
        </div>
        <div class="ai-key-input-wrap">
          <input type="password" id="aiApiKeyInput" class="ai-key-input" placeholder="貼上 AIzaSy... Gemini API Key" value="${escHtml(savedKey)}" autocomplete="off" />
          <button class="btn btn-ghost btn-sm" id="aiToggleKeyVisBtn" title="顯示／隱藏金鑰">👁</button>
        </div>
        <div class="tiny mt-xs" style="color:var(--fg-dim)">
          🔒 安全隔離：API Key 僅獨立存於本機瀏覽器 <code class="inline-code">localStorage</code>，<strong>絕不會</strong>寫入 <code class="inline-code">progress.json</code>、<strong>絕不會</strong>上傳至 GitHub Private Gist，也<strong>絕不會</strong>出現在匯出的 <code class="inline-code">.json</code> 備份檔中。
        </div>
      </div>

      <div class="spec-box">
        <h4>🧠 2. 模型選擇與自動降級策略</h4>
        <div class="mb-sm">
          <label class="tiny" style="display:block;margin-bottom:4px;color:var(--fg-muted)">預設模型</label>
          <select id="aiModelSelect" class="unit-select" style="padding:7px 10px;font-size:13px">
            ${PRESET_MODELS.map((m) => `<option value="${escHtml(m.id)}" ${m.id === savedModel ? "selected" : ""}>${escHtml(m.id)} — ${escHtml(m.desc)}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="tiny" style="display:block;margin-bottom:4px;color:var(--fg-muted)">自訂模型名稱（選填，留空則使用上方下拉選單）</label>
          <input type="text" id="aiCustomModelInput" class="ai-key-input" style="width:100%" placeholder="例如：gemini-3.5-flash 或其他相容模型 ID" value="${escHtml(savedCustom)}" />
        </div>
        <div class="tiny mt-xs" style="color:var(--fg-dim);line-height:1.6">
          ⚡ 使用 <code class="inline-code">gemini-helium</code>（Helium Low）與 <code class="inline-code">gemini-4-hydrogen</code> 時自動套用低思考模式 (<code class="inline-code">thinkingLevel: LOW</code>) 節省額度；遇 HTTP 429 限流時自動依序降級為 <code class="inline-code">gemini-3.5-flash-lite</code> → <code class="inline-code">gemini-3.1-flash-lite</code> 重試。
        </div>
      </div>

      <div class="spec-box">
        <h4>📝 3. 系統提示詞（System Prompt，可自訂助教風格）</h4>
        <textarea id="aiSystemPromptInput" class="stdin-area" style="min-height:110px;width:100%;font-size:12px;line-height:1.55">${escHtml(getSystemInstruction())}</textarea>
        <div class="toolbar-group mt-xs" style="justify-content:space-between;flex-wrap:wrap">
          <span class="tiny" style="color:var(--fg-dim)">可自由修改 AI 助教的語氣、教學風格或是否允許直接給程式碼（僅存於本機）。</span>
          <button class="btn btn-ghost btn-sm" id="aiResetPromptBtn">↩ 還原預設提示詞</button>
        </div>
      </div>

      <div class="toolbar-group mt-sm" style="flex-wrap:wrap">
        <button class="btn btn-primary btn-sm" id="aiSaveSettingsBtn">💾 儲存設定</button>
        <button class="btn btn-ghost btn-sm" id="aiTestConnBtn">⚡ 測試連線</button>
        <button class="btn btn-ghost btn-sm" id="aiClearKeyBtn" style="color:var(--error)">🗑 清除 API Key</button>
      </div>
      <div class="tiny mt-sm" id="aiSettingsStatus" style="color:var(--fg-dim)"></div>
    `;

    const keyInput = containerEl.querySelector("#aiApiKeyInput");
    const visBtn = containerEl.querySelector("#aiToggleKeyVisBtn");
    const modelSel = containerEl.querySelector("#aiModelSelect");
    const customInput = containerEl.querySelector("#aiCustomModelInput");
    const promptInput = containerEl.querySelector("#aiSystemPromptInput");
    const statusEl = containerEl.querySelector("#aiSettingsStatus");

    const setStatus = (html) => { if (statusEl) statusEl.innerHTML = html; };

    containerEl.querySelector("#aiOpenStudioBtn").onclick = () => window.Bridge.openUrl(AI_STUDIO_URL);
    visBtn.onclick = () => {
      const showing = keyInput.type === "text";
      keyInput.type = showing ? "password" : "text";
      visBtn.textContent = showing ? "👁" : "🙈";
    };
    containerEl.querySelector("#aiResetPromptBtn").onclick = () => {
      promptInput.value = DEFAULT_SYSTEM_INSTRUCTION;
      setSystemInstruction("");
      setStatus("已還原為預設教學系統提示詞。");
    };
    containerEl.querySelector("#aiSaveSettingsBtn").onclick = () => {
      setApiKey(keyInput.value);
      setPresetModel(modelSel.value);
      setCustomModel(customInput.value);
      setSystemInstruction(promptInput.value);
      renderMessages();
      setStatus(`<span style="color:var(--success)">✔ 已儲存！目前使用模型：<code class="inline-code">${escHtml(getEffectiveModel())}</code></span>`);
    };
    containerEl.querySelector("#aiClearKeyBtn").onclick = () => {
      keyInput.value = "";
      setApiKey("");
      renderMessages();
      setStatus("已清除本機 Gemini API Key（完全恢復純離線模式）。");
    };
    containerEl.querySelector("#aiTestConnBtn").onclick = async () => {
      const k = (keyInput.value || "").trim();
      const m = (customInput.value || "").trim() || modelSel.value;
      if (!k) {
        setStatus(`<span style="color:var(--error)">請先貼上 Gemini API Key 再測試連線！</span>`);
        return;
      }
      setStatus(`⏳ 正在測試連線至 <code class="inline-code">${escHtml(m)}</code>…`);
      try {
        await testConnection(k, m);
        setApiKey(k);
        setPresetModel(modelSel.value);
        setCustomModel(customInput.value);
        renderMessages();
        setStatus(`<span style="color:var(--success)">✔ 連線成功！金鑰與模型 <code class="inline-code">${escHtml(m)}</code> 運作正常並已自動儲存。</span>`);
      } catch (err) {
        setStatus(`<span style="color:var(--error)">✖ 測試失敗：${escHtml(err.message)}</span>`);
      }
    };
  }

  function openSettings(bannerNote = "") {
    if (window.AppSettings && typeof window.AppSettings.open === "function") {
      window.AppSettings.open("ai", bannerNote);
      return;
    }
    const backdrop = document.getElementById("modalBackdrop");
    const titleEl = document.getElementById("modalTitle");
    const bodyEl = document.getElementById("modalBody");
    if (!backdrop || !titleEl || !bodyEl) return;
    titleEl.textContent = "🤖 AI 助教設定（BYOK Google Gemini）";
    renderSettingsInto(bodyEl, bannerNote);
    backdrop.classList.remove("hidden");
  }

  function init() {
    if (initialized) return;
    initialized = true;

    const toggleBtn = document.getElementById("aiToggleBtn");
    const settingsBtn = document.getElementById("aiSettingsBtn");
    const drawerSettingsBtn = document.getElementById("aiDrawerSettingsBtn");
    const closeBtn = document.getElementById("aiCloseBtn");
    const clearBtn = document.getElementById("aiClearBtn");
    const sendBtn = document.getElementById("aiSendBtn");
    const abortBtn = document.getElementById("aiAbortBtn");
    const inputEl = document.getElementById("aiInput");
    const quickSel = document.getElementById("aiQuickModelSelect");

    if (toggleBtn) toggleBtn.onclick = toggleDrawer;
    if (settingsBtn) settingsBtn.onclick = () => openSettings();
    if (drawerSettingsBtn) drawerSettingsBtn.onclick = () => openSettings();
    if (closeBtn) closeBtn.onclick = closeDrawer;
    if (clearBtn) {
      clearBtn.onclick = () => {
        if (isStreaming) abortGeneration();
        histories.set(activeContextKey, []);
        renderMessages();
      };
    }
    if (sendBtn) {
      sendBtn.onclick = () => {
        const val = inputEl ? inputEl.value : "";
        if (!val.trim()) return;
        if (inputEl) inputEl.value = "";
        sendMessage(val);
      };
    }
    if (abortBtn) abortBtn.onclick = abortGeneration;
    if (inputEl) {
      inputEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          const val = inputEl.value;
          if (!val.trim() || isStreaming) return;
          inputEl.value = "";
          sendMessage(val);
        }
      });
    }
    if (quickSel) {
      quickSel.onchange = () => {
        const chosen = quickSel.value;
        if (PRESET_MODELS.some((m) => m.id === chosen)) {
          setCustomModel("");
          setPresetModel(chosen);
        } else {
          setCustomModel(chosen);
        }
      };
    }

    // Left-right drag resizer for docked AI pane
    const drawer = document.getElementById("aiDrawer");
    const resizer = document.getElementById("aiResizer");
    if (drawer) {
      try {
        const savedW = parseInt(localStorage.getItem(LS_DRAWER_WIDTH) || "", 10);
        if (savedW >= 280 && savedW <= 720) drawer.style.width = `${savedW}px`;
      } catch {}
    }
    if (drawer && resizer) {
      resizer.onmousedown = (e) => {
        e.preventDefault();
        const startX = e.clientX;
        const startW = drawer.getBoundingClientRect().width;
        resizer.classList.add("dragging");
        document.body.style.cursor = "col-resize";
        const onMove = (ev) => {
          const maxW = Math.min(720, Math.floor(window.innerWidth * 0.55));
          const nextW = Math.max(280, Math.min(maxW, Math.round(startW - (ev.clientX - startX))));
          drawer.style.width = `${nextW}px`;
        };
        const onUp = () => {
          resizer.classList.remove("dragging");
          document.body.style.cursor = "";
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
          try {
            const w = Math.round(drawer.getBoundingClientRect().width);
            if (w >= 280) localStorage.setItem(LS_DRAWER_WIDTH, String(w));
          } catch {}
        };
        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
      };
    }

    syncQuickModelSelect();
    updateContextBar();
    renderMessages();
  }

  return {
    init,
    openDrawer,
    closeDrawer,
    toggleDrawer,
    openSettings,
    renderSettingsInto,
    askCompileError,
    sendMessage,
    setActiveContext,
    registerContextProvider,
    updateContextBar,
    getApiKey,
    getEffectiveModel
  };
})();
