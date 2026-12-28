// Full 72-Problem Online Judge Workspace with search, unit filter, hints & MSVC auto-switch for 140401A.
window.JudgeUI = (() => {
  let problems = [];
  let currentId = null;
  let currentDetail = null;
  let filterUnit = "ALL";
  let searchQuery = "";
  let editor = null;
  let consoleTab = "result";
  let lastResult = null;
  let lastRun = null;
  let revealedHints = 0;
  let showingRef = false;
  let initialized = false;
  let health = null;
  let rootEl = null;
  let callbacks = {};

  function getSavedCode(id, fallback) {
    if (callbacks.getSavedCode) {
      const fromProg = callbacks.getSavedCode(id);
      if (typeof fromProg === "string") return fromProg;
    }
    try { const s = localStorage.getItem(`cpplearn_code_${id}`); return s !== null ? s : fallback; }
    catch { return fallback; }
  }
  function saveCode(id, code) {
    try { localStorage.setItem(`cpplearn_code_${id}`, code); } catch {}
    if (callbacks.onSaveCode) callbacks.onSaveCode(id, code);
  }

  function populateLangSelect() {
    const sel = rootEl && rootEl.querySelector("#jLangSelect");
    if (!sel) return;
    const opts = [];
    if (health && health.clang_available) opts.push(`<option value="cpp_clang">C++17 (Clang++)</option>`);
    if (health && health.gpp_available) opts.push(`<option value="cpp_gpp">C++17 (g++)</option>`);
    if (health && health.msvc_available) opts.push(`<option value="cpp_msvc">C++17 (MSVC cl.exe)</option>`);
    if (!opts.length) {
      opts.push(`<option value="cpp_clang">C++17 (Clang++)</option>`);
      opts.push(`<option value="cpp_gpp">C++17 (g++)</option>`);
    }
    sel.innerHTML = opts.join("");
    if (window.Bridge.defaultLanguage && [...sel.options].some((o) => o.value === window.Bridge.defaultLanguage)) {
      sel.value = window.Bridge.defaultLanguage;
    }
  }

  function renderLayout() {
    rootEl.innerHTML = `
      <div class="judge-layout">
        <aside class="judge-list" id="jList">
          <div class="judge-list-header">
            <div id="jListTitle" style="font-weight:700;font-size:13px">C++ &amp; CPE 實戰題庫</div>
            <input type="text" class="search-input" id="jSearchInput" placeholder="搜尋題號、標題或標籤…" />
            <select class="unit-select" id="jUnitFilter">
              <option value="ALL">全部單元</option>
              <option value="unit0">Unit 0 零基礎與商餘</option>
              <option value="unit1">Unit 1 判斷迴圈與因數</option>
              <option value="unit2">Unit 2 格式化/二進位/亂數</option>
              <option value="unit3">Unit 3 字元與字串處理</option>
              <option value="unit4">Unit 4 自訂函式與多載</option>
              <option value="unit5">Unit 5 傳值/參考/指標</option>
              <option value="unit6">Unit 6 vector 基礎與迭代</option>
              <option value="unit7">Unit 7 vector 排序與容量</option>
              <option value="unit8">Unit 8 指標走訪與雙指標</option>
              <option value="unit9">Unit 9 STL 進階與綜合</option>
              <option value="unit10">Unit 10 高精度大數運算</option>
              <option value="unit11">Unit 11 Cantor 階乘排列</option>
              <option value="unit_const">補充單元 const 唯讀保護</option>
              <option value="src:Amber-Unit-Practice">來源：單元補強實戰題組 (A01-A17)</option>
              <option value="src:CPE-CPE26F">CPE 專區：CPE26F</option>
              <option value="src:CPE-CPE26D">CPE 專區：CPE26D</option>
              <option value="src:CPE-CPE26H">CPE 專區：CPE26H</option>
              <option value="src:CPC17.5-CCEB-1111">來源：CPC17.5-CCEB-1111</option>
              <option value="src:CPC13-自訂函數，傳情銘心">來源：CPC13 自訂函數</option>
              <option value="src:CPC14-向量容器，一維陣列">來源：CPC14 向量容器</option>
              <option value="src:CPC17.5-CCEB-1312">來源：CPC17.5-CCEB-1312</option>
              <option value="src:CPC17.5-CCEB-1501">來源：CPC17.5-CCEB-1501</option>
              <option value="src:CPC17.5-CCEB-1601">來源：CPC17.5-CCEB-1601</option>
              <option value="src:CPC17.5-CCEB-1701">來源：CPC17.5-CCEB-1701</option>
            </select>
          </div>
          <div class="problem-items" id="jProblemItems"></div>
        </aside>
        <div class="resizer-v" id="jResizer1"></div>
        <div class="judge-center" id="jCenter">
          <div class="editor-toolbar">
            <div class="toolbar-group">
              <select id="jLangSelect" class="select-input">
                <option value="cpp_gpp">C++17 (g++)</option>
                <option value="cpp_msvc">C++17 (MSVC cl.exe)</option>
              </select>
              <button class="btn btn-sm btn-ghost" id="jResetCodeBtn">重置骨架</button>
              <button class="btn btn-sm btn-ghost" id="jToggleRefBtn">參考解答</button>
            </div>
            <div class="toolbar-group">
              <button class="btn btn-sm btn-ai-trigger" id="jAiChatBtn" title="開啟 AI 助教對話面板（自動同步本題程式碼與評測結果）">💬 AI 助教</button>
              <button class="btn btn-sm" id="jRunBtn" title="自訂測試 (Ctrl+Enter)">▶ 執行測資</button>
              <button class="btn btn-sm btn-primary" id="jSubmitBtn">🚀 提交評測</button>
            </div>
          </div>
          <div class="editor-container" id="jEditorHost"></div>
          <div class="resizer-h" id="jResizerH"></div>
          <div class="judge-console" id="jConsole">
            <div class="console-tabs" id="jConsoleTabs">
              <div class="console-tab-indicator" id="jConsoleTabIndicator" aria-hidden="true"></div>
              <button class="console-tab active" data-ct="result">評測結果</button>
              <button class="console-tab" data-ct="stdin">自訂輸入 / 輸出</button>
              <button class="console-tab" data-ct="viz" id="jVizTab">互動圖解</button>
            </div>
            <div class="console-body" id="jConsoleBody"></div>
          </div>
        </div>
        <div class="resizer-v" id="jResizer2"></div>
        <aside class="judge-right" id="jRight"></aside>
      </div>`;

    rootEl.querySelector("#jSearchInput").addEventListener("input", (e) => {
      searchQuery = (e.target.value || "").trim().toLowerCase();
      renderProblemList();
    });
    rootEl.querySelector("#jUnitFilter").addEventListener("change", (e) => {
      filterUnit = e.target.value;
      renderProblemList();
    });
    function moveConsoleTabIndicator(animate = false) {
      const tabsEl = rootEl && rootEl.querySelector("#jConsoleTabs");
      const indEl = rootEl && rootEl.querySelector("#jConsoleTabIndicator");
      const activeBtn = tabsEl && tabsEl.querySelector(".console-tab.active");
      if (!tabsEl || !indEl || !activeBtn) return;
      if (animate) {
        indEl.classList.add("gliding");
        clearTimeout(indEl._glideTimer);
        indEl._glideTimer = setTimeout(() => indEl.classList.remove("gliding"), 260);
      }
      indEl.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
      indEl.style.width = `${activeBtn.offsetWidth}px`;
      indEl.classList.add("ready");
    }

    rootEl.querySelectorAll(".console-tab").forEach((b) => {
      b.onclick = () => {
        consoleTab = b.dataset.ct;
        rootEl.querySelectorAll(".console-tab").forEach((x) => x.classList.toggle("active", x === b));
        moveConsoleTabIndicator(true);
        renderConsole();
      };
    });
    requestAnimationFrame(() => moveConsoleTabIndicator(false));
    window.addEventListener("resize", () => moveConsoleTabIndicator(false));
    rootEl.querySelector("#jResetCodeBtn").onclick = () => {
      if (!currentDetail) return;
      showingRef = false;
      editor.setValue(currentDetail.starter_code);
      saveCode(currentDetail.id, currentDetail.starter_code);
      rootEl.querySelector("#jToggleRefBtn").textContent = "參考解答";
    };
    rootEl.querySelector("#jToggleRefBtn").onclick = () => {
      if (!currentDetail) return;
      showingRef = !showingRef;
      if (showingRef) {
        editor.setValue(currentDetail.reference_code);
        rootEl.querySelector("#jToggleRefBtn").textContent = "返回我的程式";
      } else {
        editor.setValue(getSavedCode(currentDetail.id, currentDetail.starter_code));
        rootEl.querySelector("#jToggleRefBtn").textContent = "參考解答";
      }
    };
    rootEl.querySelector("#jAiChatBtn").onclick = () => {
      if (window.AiAssistant) window.AiAssistant.toggleDrawer();
    };
    rootEl.querySelector("#jRunBtn").onclick = () => doRunCustom();
    rootEl.querySelector("#jSubmitBtn").onclick = () => doSubmit();

    editor = window.CodeEditor.create(rootEl.querySelector("#jEditorHost"), {
      initialCode: "// 選擇左側題目開始練習",
      minHeight: "180px",
      onRun: () => doRunCustom(),
      onChange: (code) => { if (currentDetail && !showingRef) saveCode(currentDetail.id, code); }
    });

    setupResizers();
    populateLangSelect();
  }

  function setupResizers() {
    const r1 = rootEl.querySelector("#jResizer1"), list = rootEl.querySelector("#jList");
    r1.onmousedown = (e) => {
      const sx = e.clientX, sw = list.getBoundingClientRect().width;
      const move = (ev) => { list.style.width = Math.max(190, Math.min(380, sw + ev.clientX - sx)) + "px"; };
      const up = () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
      window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
    };
    const r2 = rootEl.querySelector("#jResizer2"), right = rootEl.querySelector("#jRight");
    r2.onmousedown = (e) => {
      const sx = e.clientX, sw = right.getBoundingClientRect().width;
      const move = (ev) => { right.style.flex = "none"; right.style.width = Math.max(260, Math.min(620, sw - (ev.clientX - sx))) + "px"; };
      const up = () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
      window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
    };
    const rh = rootEl.querySelector("#jResizerH"), cons = rootEl.querySelector("#jConsole");
    rh.onmousedown = (e) => {
      const sy = e.clientY, sh = cons.getBoundingClientRect().height;
      const move = (ev) => { cons.style.flex = "none"; cons.style.height = Math.max(110, Math.min(420, sh - (ev.clientY - sy))) + "px"; };
      const up = () => { window.removeEventListener("mousemove", move); window.removeEventListener("mouseup", up); };
      window.addEventListener("mousemove", move); window.addEventListener("mouseup", up);
    };
  }

  function renderProblemList() {
    if (!initialized || !rootEl) return;
    const itemsEl = rootEl.querySelector("#jProblemItems");
    if (!itemsEl) return;
    const solved = callbacks.getSolvedSet ? callbacks.getSolvedSet() : new Set();
    const list = problems.filter((p) => {
      if (filterUnit !== "ALL") {
        if (filterUnit.startsWith("src:")) {
          if (p.unit !== filterUnit.slice(4)) return false;
        } else if (p.course_unit_id !== filterUnit) {
          return false;
        }
      }
      if (searchQuery) {
        const hay = `${p.id} ${p.title} ${(p.tags || []).join(" ")} ${p.unit}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });
    itemsEl.innerHTML = "";
    list.forEach((p) => {
      const btn = document.createElement("button");
      btn.className = "prob-item" + (p.id === currentId ? " active" : "");
      const isAc = solved.has(p.id);
      btn.innerHTML = `
        <div class="prob-item-top">
          <span>${p.id}${p.preferred_compiler === "cpp_msvc" ? " · MSVC" : ""}</span>
          <span class="pill ${isAc ? "success" : "muted"}">${isAc ? "AC" : p.difficulty}</span>
        </div>
        <div class="prob-item-title">${window.CodeEditor.escHtml(p.title)}</div>`;
      btn.onclick = () => selectProblem(p.id);
      itemsEl.appendChild(btn);
    });
  }

  async function selectProblem(id) {
    currentId = id;
    revealedHints = 0;
    showingRef = false;
    lastResult = null;
    lastRun = null;
    consoleTab = "result";
    rootEl.querySelector("#jToggleRefBtn").textContent = "參考解答";
    renderProblemList();

    currentDetail = await window.Bridge.getProblemDetail(id);
    const sel = rootEl.querySelector("#jLangSelect");
    if (sel) {
      if (currentDetail.preferred_compiler === "cpp_msvc" && health && health.msvc_available) {
        sel.value = "cpp_msvc";
      } else if (window.Bridge.defaultLanguage && [...sel.options].some((o) => o.value === window.Bridge.defaultLanguage)) {
        sel.value = window.Bridge.defaultLanguage;
      } else if (health && health.clang_available) {
        sel.value = "cpp_clang";
      } else if (health && health.gpp_available) {
        sel.value = "cpp_gpp";
      } else if (health && health.msvc_available) {
        sel.value = "cpp_msvc";
      }
    }

    editor.setValue(getSavedCode(id, currentDetail.starter_code));
    if (window.AiAssistant) {
      window.AiAssistant.setActiveContext(`judge:${id}`, `${id} ${currentDetail.title}`);
    }
    rootEl.querySelector("#jVizTab").classList.toggle("hidden", !currentDetail.visualizer);
    rootEl.querySelectorAll(".console-tab").forEach((x) => x.classList.toggle("active", x.dataset.ct === consoleTab));
    renderProblemDetail();
    renderConsole();
  }

  function renderProblemDetail() {
    const right = rootEl.querySelector("#jRight");
    if (!currentDetail) { right.innerHTML = ""; return; }
    const d = currentDetail;
    const esc = window.CodeEditor.escHtml;
    const rich = window.Exercises.renderRichText;

    right.innerHTML = `
      <div class="toolbar-group" style="justify-content:space-between">
        <span class="pill">${d.id} · ${esc(d.unit || "")}</span>
        <span class="pill warning">${esc(d.difficulty)}</span>
      </div>
      <h2 class="prob-title-h">${esc(d.title)}</h2>
      <div class="tag-row">
        ${(d.tags || []).map((t) => `<span class="pill muted">${esc(t)}</span>`).join("")}
        ${d.preferred_compiler === "cpp_msvc" ? `<span class="pill warning">建議 MSVC 評測</span>` : ""}
      </div>
      ${d.note ? `<div class="hint-card mb-sm"><strong>備註：</strong>${esc(d.note)}</div>` : ""}
      <div class="spec-box"><h4>題目敘述</h4><div>${rich(d.statement)}</div></div>
      <div class="spec-box"><h4>輸入格式</h4><div>${rich(d.input_spec)}</div></div>
      <div class="spec-box"><h4>輸出格式</h4><div>${rich(d.output_spec)}</div></div>
      <div class="spec-box">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <h4 style="margin:0">範例測資</h4>
          <button class="btn btn-sm btn-ghost" id="jFillSampleBtn">填入自訂輸入</button>
        </div>
        ${(d.samples || []).map((s, i) => `
          <div class="sample-grid">
            <div><div class="tiny" style="color:var(--fg-dim)">Input #${i + 1}</div><pre class="sample-pre">${esc(s.input)}</pre></div>
            <div><div class="tiny" style="color:var(--fg-dim)">Output #${i + 1}</div><pre class="sample-pre">${esc(s.output)}</pre></div>
          </div>`).join("")}
      </div>
      <div class="spec-box">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <h4 style="margin:0">漸進式提示（${revealedHints} / ${(d.hints || []).length}）</h4>
          <button class="btn btn-sm btn-ghost" id="jHintBtn" ${revealedHints >= (d.hints || []).length ? "disabled" : ""}>顯示下一層提示</button>
        </div>
        ${(d.hints || []).slice(0, revealedHints).map((h, i) => `<div class="hint-card"><strong>提示 ${i + 1}：</strong>${esc(h)}</div>`).join("")}
      </div>
      <div class="spec-box">
        <h4>會用到的標頭檔 / 語法</h4>
        ${(d.syntax_tools || []).map((st) => `
          <div style="margin-bottom:7px">
            <code class="inline-code">${esc(st.code)}</code>
            <span style="font-size:12px;color:var(--fg-muted);margin-left:6px">${esc(st.desc)}</span>
          </div>`).join("")}
      </div>`;

    right.querySelector("#jHintBtn").onclick = () => {
      if (revealedHints < (d.hints || []).length) { revealedHints++; renderProblemDetail(); }
    };
    right.querySelector("#jFillSampleBtn").onclick = () => {
      consoleTab = "stdin";
      rootEl.querySelectorAll(".console-tab").forEach((x) => x.classList.toggle("active", x.dataset.ct === "stdin"));
      renderConsole();
      const el = rootEl.querySelector("#jStdinInput");
      if (el && d.samples && d.samples[0]) el.value = d.samples[0].input;
    };
  }

  function renderConsole() {
    const body = rootEl.querySelector("#jConsoleBody");
    const esc = window.CodeEditor.escHtml;
    if (consoleTab === "viz" && currentDetail && currentDetail.visualizer) {
      window.Visualizers.mount(currentDetail.visualizer, body);
      return;
    }
    if (consoleTab === "stdin") {
      const defIn = currentDetail && currentDetail.samples && currentDetail.samples[0] ? currentDetail.samples[0].input : "";
      const isRunCe = Boolean(lastRun && (lastRun.status === "CE" || lastRun.compile_error));
      const ceLines = isRunCe ? window.CodeEditor.parseCompileErrorLines(lastRun.compile_error || "") : [];
      body.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div><div class="tiny mb-sm" style="color:var(--fg-dim)">自訂輸入 (stdin)</div><textarea class="stdin-area" id="jStdinInput">${esc(lastRun ? lastRun.stdin : defIn)}</textarea></div>
          <div>
            <div class="tiny mb-sm" style="color:var(--fg-dim);display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
              <span>執行輸出 ${lastRun ? `· ${lastRun.status} (${lastRun.time_ms} ms)` : ""}${ceLines.length ? ` · <strong style="color:var(--error)">第 ${ceLines.join("、")} 行</strong>` : ""}</span>
              ${isRunCe ? `<button class="btn-ai-ce" id="jAskAiRunCeBtn" style="padding:2px 9px;font-size:11.5px">✨ 詢問 AI 編譯錯誤原因</button>` : ""}
            </div>
            <pre class="sample-pre" style="height:90px;max-height:90px">${esc(lastRun ? (lastRun.compile_error || lastRun.stdout || lastRun.stderr) : "按下「執行測資」或 Ctrl+Enter")}</pre>
          </div>
        </div>`;
      const runCeBtn = body.querySelector("#jAskAiRunCeBtn");
      if (runCeBtn) runCeBtn.onclick = () => { if (window.AiAssistant) window.AiAssistant.askCompileError(); };
      return;
    }
    if (!lastResult) {
      body.innerHTML = `<div style="color:var(--fg-dim);padding:10px 0">寫好程式碼後按下「🚀 提交評測」，本機 C++ 編譯器將自動執行全部 ${currentDetail ? currentDetail.testcase_count : 5} 筆測資。</div>`;
      return;
    }
    if (lastResult.loading) {
      body.innerHTML = `<div style="color:var(--primary);font-weight:600;padding:12px 0">正在編譯並執行全部測資，請稍候…</div>`;
      return;
    }
    const r = lastResult;
    const isCe = r.verdict === "CE" || Boolean(r.compile_error);
    const errLines = isCe ? window.CodeEditor.parseCompileErrorLines(r.compile_error || "") : [];
    body.innerHTML = `
      <div class="verdict-banner ${r.verdict}">
        <span>${r.verdict} ${r.verdict === "AC" ? "— 全部通過！" : r.verdict === "PE" ? "— 格式錯誤 (PE)" : r.verdict === "CE" ? "— 編譯錯誤 (CE)" : ""}</span>
        <span>${r.passed} / ${r.total} · ${r.score} 分 · ${r.total_time_ms} ms</span>
      </div>
      ${isCe ? `
        <div class="ce-box-head">
          <span class="ce-err-lines-tag">${errLines.length ? `🔴 已標記編譯錯誤行號：第 ${errLines.join("、")} 行` : "🔴 編譯錯誤輸出"}</span>
          <button class="btn-ai-ce" id="jAskAiCeBtn">✨ 詢問 AI 編譯錯誤原因</button>
        </div>
        ${r.compile_error ? `<pre class="sample-pre">${esc(r.compile_error)}</pre>` : ""}
      ` : ""}
      ${(r.cases || []).map((c) => `
        <div class="case-row">
          <div class="case-header" data-toggle="${c.index}">
            <span>測資 #${c.index} ${c.is_sample ? "(範例)" : "(隱藏)"}</span>
            <span><span class="pill ${c.status === "AC" ? "success" : c.status === "PE" ? "warning" : "error"}">${c.status}</span> ${c.time_ms} ms</span>
          </div>
          <div class="case-detail ${c.status === "AC" ? "hidden" : ""}" id="caseDet-${c.index}">
            ${c.message ? `<div class="mb-sm" style="color:var(--warning);font-weight:600">${esc(c.message)}</div>` : ""}
            <div class="sample-grid">
              <div><div class="tiny">輸入</div><pre class="sample-pre">${esc(c.input)}</pre></div>
              <div><div class="tiny">預期輸出</div><pre class="sample-pre">${esc(c.expected)}</pre></div>
            </div>
            <div class="mt-sm"><div class="tiny">實際輸出 / 錯誤</div><pre class="sample-pre">${esc(c.actual || c.stderr)}</pre></div>
          </div>
        </div>`).join("")}`;
    body.querySelectorAll("[data-toggle]").forEach((h) => {
      h.onclick = () => { const el = body.querySelector(`#caseDet-${h.dataset.toggle}`); if (el) el.classList.toggle("hidden"); };
    });
    const ceBtn = body.querySelector("#jAskAiCeBtn");
    if (ceBtn) ceBtn.onclick = () => { if (window.AiAssistant) window.AiAssistant.askCompileError(); };
  }

  async function doRunCustom() {
    if (!currentDetail) return;
    const lang = rootEl.querySelector("#jLangSelect").value;
    const code = editor.getValue();
    let stdin = currentDetail.samples && currentDetail.samples[0] ? currentDetail.samples[0].input : "";
    const el = rootEl.querySelector("#jStdinInput");
    if (el) stdin = el.value;
    try { lastRun = { ...(await window.Bridge.runCustom(lang, code, stdin)), stdin }; }
    catch (err) { lastRun = { status: "ERR", stdout: "", stderr: err.message, time_ms: 0, stdin }; }
    if (lastRun && (lastRun.status === "CE" || lastRun.compile_error)) {
      editor.setErrorLines(window.CodeEditor.parseCompileErrorLines(lastRun.compile_error || ""));
    } else {
      editor.clearErrorLines();
    }
    consoleTab = "stdin";
    rootEl.querySelectorAll(".console-tab").forEach((x) => x.classList.toggle("active", x.dataset.ct === "stdin"));
    renderConsole();
  }

  async function doSubmit() {
    if (!currentDetail) return;
    const lang = rootEl.querySelector("#jLangSelect").value;
    const code = editor.getValue();
    lastResult = { loading: true };
    editor.clearErrorLines();
    consoleTab = "result";
    rootEl.querySelectorAll(".console-tab").forEach((x) => x.classList.toggle("active", x.dataset.ct === "result"));
    renderConsole();
    try {
      const res = await window.Bridge.submit(currentDetail.id, lang, code);
      lastResult = res;
      if (res.verdict === "CE" || res.compile_error) {
        editor.setErrorLines(window.CodeEditor.parseCompileErrorLines(res.compile_error || ""));
      } else {
        editor.clearErrorLines();
      }
      if (res.verdict === "AC" && callbacks.onAc) callbacks.onAc(currentDetail.id);
      else if (res.verdict !== "AC" && callbacks.onFail) callbacks.onFail(currentDetail, res.verdict);
      renderProblemList();
    } catch (err) {
      lastResult = { verdict: "CE", score: 0, passed: 0, total: 0, total_time_ms: 0, compile_error: err.message, cases: [] };
      editor.setErrorLines(window.CodeEditor.parseCompileErrorLines(err.message || ""));
    }
    renderConsole();
  }

  function getAiContext() {
    if (!initialized || !currentDetail) return null;
    const sel = rootEl && rootEl.querySelector("#jLangSelect");
    const compiler = sel && sel.selectedOptions && sel.selectedOptions[0]
      ? sel.selectedOptions[0].textContent
      : (sel ? sel.value : window.Bridge.defaultLanguage || "cpp_gpp");
    const unitParts = [currentDetail.course_unit_id, currentDetail.unit].filter(Boolean);
    return {
      mode: "judge",
      problemId: currentDetail.id,
      title: currentDetail.title,
      unitLabel: unitParts.join(" / "),
      tags: currentDetail.tags || [],
      compiler,
      statement: currentDetail.statement || "",
      inputSpec: currentDetail.input_spec || "",
      outputSpec: currentDetail.output_spec || "",
      note: currentDetail.note || "",
      samples: currentDetail.samples || [],
      code: editor ? editor.getValue() : "",
      lastResult: lastResult && !lastResult.loading ? lastResult : null,
      lastRun: lastRun || null
    };
  }

  async function mount(container, { problemList, healthInfo, onAc, onFail, getSolvedSet, getSavedCode: gsc, onSaveCode: osc }) {
    rootEl = container;
    problems = problemList;
    health = healthInfo;
    callbacks = { onAc, onFail, getSolvedSet, getSavedCode: gsc, onSaveCode: osc };
    if (!initialized) { renderLayout(); initialized = true; }
    else populateLangSelect();
    renderProblemList();
    if (!currentId && problems.length > 0) await selectProblem(problems[0].id);
  }

  function reloadCurrentEditor() {
    if (initialized && rootEl && editor && currentDetail && !showingRef) {
      editor.setValue(getSavedCode(currentDetail.id, currentDetail.starter_code));
    }
  }

  async function openProblem(id) {
    if (initialized) await selectProblem(id);
  }

  async function updateProblems(newProblemList) {
    problems = Array.isArray(newProblemList) ? newProblemList : [];
    if (!initialized || !rootEl) return;
    const titleEl = rootEl.querySelector("#jListTitle");
    if (titleEl) titleEl.textContent = "C++ & CPE 實戰題庫";
    const allOpt = rootEl.querySelector('#jUnitFilter option[value="ALL"]');
    if (allOpt) allOpt.textContent = "全部單元";
    renderProblemList();
    if (currentId && problems.some((p) => p.id === currentId)) {
      const keepCode = editor ? editor.getValue() : null;
      await selectProblem(currentId);
      if (keepCode !== null && !showingRef && editor) editor.setValue(keepCode);
    } else if (problems.length > 0 && !currentId) {
      await selectProblem(problems[0].id);
    }
  }

  return { mount, openProblem, renderProblemList, reloadCurrentEditor, updateProblems, getAiContext };
})();
