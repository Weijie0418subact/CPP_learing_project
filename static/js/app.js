// Amber C++ Learning Academy — Main App Controller (10 Units, 18 Lessons, 72 Problems).
(() => {
  const CODE_PREFIX = "cpplearn_code_";
  const LS_SIDEBAR_COLLAPSED = "amber_cpp_sidebar_collapsed";
  const BACKUP_APP_ID = "cpp-learning-academy";
  const GH_TOKEN_URL = "https://github.com/settings/tokens/new?scopes=gist&description=Amber-CPP-Academy-Cloud-Sync";
  const DEFAULT_PROGRESS = {
    xp: 0,
    dailyXp: 0,
    lastDate: todayKey(),
    streak: 1,
    completedNodes: [],
    solvedProblems: [],
    mistakes: [],
    savedCodes: {},
    codeUpdatedAt: {},
    freeExplore: true,
    theme: "dark"
  };
  let saveCodeTimer = null;
  let autoCloudTimer = null;
  let cloudSyncBusy = false;
  let cloudState = { configured: false, username: "", gistId: "", gistUrl: "", autoSync: true, lastSyncAt: "", tokenMasked: "" };
  let contentState = { source: "bundled", problemCount: 72, unitCount: 10, lastCheckedAt: "", lastUpdatedAt: "", problemsHash: "", curriculumHash: "", remoteRepo: "" };
  let contentCheckBusy = false;

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  let progress = { ...DEFAULT_PROGRESS };
  let curriculum = null;
  let problems = [];
  let problemsMap = new Map();
  let health = null;
  let currentView = "path";
  let lastTrackView = "path";
  let activeLabKey = "cppTypesViz";
  let appUpdateState = null;

  const VIEW_META = {
    path: ["循序學習路徑", "從 C++ 基礎語法、指標與 STL 出發，循序累積實戰力"],
    cpe: ["CPE 專區", "獨立 CPE / UVa 演算法學習路徑，從 Unit 0 入門基礎開始挑戰"],
    lesson: ["互動微課程", "概念視覺化 → 快問快答 → 語法填空 → 即時 C++ 微實作"],
    judge: ["實戰評測工作區", "支援搜尋、單元與 CPE 系列篩選、雙編譯器（g++ / MSVC）與 AC / PE / WA / CE / RE / TLE 診斷"],
    lab: ["C++ & 演算法互動實驗室", "涵蓋 C++ 基礎、指標記憶體到 CPE 圖論／DP／數論的動態視覺化教具"],
    cheatsheet: ["C++ 語法與標準函式庫速查", "涵蓋常用 C++ 標頭檔、演算法模板與常見陷阱"],
    mistakes: ["錯題複習本", "自動收錄練習與評測中的失誤，方便考前總複習"]
  };

  function toast(msg) {
    const host = document.getElementById("toastHost");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }

  function persist() {
    try { localStorage.setItem("cpplearn_progress", JSON.stringify(progress)); } catch {}
    window.Bridge.saveProgress(progress).catch(() => {});
  }

  function getLevel(xp) {
    const lvl = Math.floor(xp / 200) + 1;
    const titles = ["初學旅人", "語法學徒", "迴圈工匠", "字串專家", "函式設計師", "指標馴獸師", "向量大師", "STL 行者", "實戰達人", "C++ 滿分傳奇"];
    return { lvl, name: titles[Math.min(titles.length - 1, lvl - 1)], pct: Math.min(100, Math.round(((xp % 200) / 200) * 100)) };
  }

  function updateHud() {
    const { lvl, name, pct } = getLevel(progress.xp);
    document.getElementById("sidebarXp").textContent = `${progress.xp} XP`;
    document.getElementById("topXpChip").textContent = `${progress.xp} XP`;
    document.getElementById("levelFill").style.width = `${pct}%`;
    document.getElementById("sidebarLevel").textContent = `Lv.${lvl} ${name}`;
    document.getElementById("sidebarMastered").textContent = `${progress.solvedProblems.length} AC`;
    document.getElementById("sidebarStreak").textContent = `${progress.streak} 天`;
    document.getElementById("dailyGoalText").textContent = `今日 ${progress.dailyXp} / 100 XP`;
    const modeIcon = document.getElementById("modeToggleIcon");
    const modeLbl = document.getElementById("modeToggleLabel");
    const modeBtn = document.getElementById("modeToggleBtn");
    if (modeIcon) {
      modeIcon.textContent = progress.freeExplore ? "🔓" : "🔒";
      if (modeLbl) modeLbl.textContent = progress.freeExplore ? "自由探索模式" : "循序解鎖模式";
    } else if (modeLbl) {
      modeLbl.textContent = progress.freeExplore ? "🔓 自由探索模式" : "🔒 循序解鎖模式";
    }
    if (modeBtn) {
      modeBtn.title = progress.freeExplore
        ? "目前：自由探索模式（點擊切換為循序解鎖模式）"
        : "目前：循序解鎖模式（點擊切換為自由探索模式）";
    }

    const badge = document.getElementById("mistakeBadge");
    if (progress.mistakes.length > 0) { badge.textContent = String(progress.mistakes.length); badge.classList.remove("hidden"); }
    else badge.classList.add("hidden");
  }

  function addXp(amount, label = "") {
    const today = todayKey();
    if (progress.lastDate !== today) { progress.dailyXp = 0; progress.streak++; progress.lastDate = today; }
    progress.xp += amount;
    progress.dailyXp += amount;
    updateHud();
    persist();
    if (label) toast(`+${amount} XP · ${label}`);
  }

  function applyTheme(theme) {
    progress.theme = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", progress.theme);
    document.getElementById("themeIcon").textContent = progress.theme === "dark" ? "☀️" : "🌙";
    document.getElementById("themeLabel").textContent = progress.theme === "dark" ? "淺色書房" : "深色書房";
    const themeBtn = document.getElementById("themeToggleBtn");
    if (themeBtn) themeBtn.title = progress.theme === "dark" ? "切換為淺色書房主題" : "切換為深色書房主題";
    window.Bridge.setTheme(progress.theme).catch(() => {});
  }

  function applySidebarCollapsed(collapsed, save = true) {
    const sb = document.getElementById("sidebar");
    const btn = document.getElementById("sidebarToggleBtn");
    const isCol = Boolean(collapsed);
    if (sb) sb.classList.toggle("collapsed", isCol);
    if (btn) {
      btn.title = isCol ? "展開左側邊欄" : "收起左側邊欄";
      btn.setAttribute("aria-expanded", String(!isCol));
    }
    if (save) {
      try { localStorage.setItem(LS_SIDEBAR_COLLAPSED, isCol ? "1" : "0"); } catch {}
    }
  }

  function switchView(view) {
    if (currentView === "lesson" && view !== "lesson") {
      window.Exercises.destroyViz();
      if (window.Exercises.clearMiniContext) window.Exercises.clearMiniContext();
    }
    currentView = view;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.getElementById(`view-${view}`).classList.add("active");
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    const [t, s] = VIEW_META[view] || VIEW_META.path;
    document.getElementById("topbarTitle").textContent = t;
    document.getElementById("topbarSub").textContent = s;

    if (view === "path") { lastTrackView = "path"; renderPath(); }
    if (view === "cpe") { lastTrackView = "cpe"; renderCpe(); }
    if (view === "judge") mountJudge();
    if (view === "lab") renderLab();
    if (view === "cheatsheet") renderCheatSheet();
    if (view === "mistakes") renderMistakes();

    if (window.AiAssistant) {
      if (view === "judge") {
        const jCtx = window.JudgeUI && window.JudgeUI.getAiContext ? window.JudgeUI.getAiContext() : null;
        if (jCtx && jCtx.problemId) window.AiAssistant.setActiveContext(`judge:${jCtx.problemId}`, `${jCtx.problemId} ${jCtx.title}`);
        else window.AiAssistant.updateContextBar();
      } else if (view !== "lesson") {
        window.AiAssistant.setActiveContext(`view:${view}`, t);
      }
    }
  }

  function isCpeUnit(unit) {
    return unit && (unit.track === "cpe" || String(unit.id || "").startsWith("cpe_"));
  }

  function renderTrackPath(hostId, units, { heroTitle, heroSub, returnView }) {
    const host = document.getElementById(hostId);
    if (!host || !curriculum) return;
    const doneSet = new Set(progress.completedNodes);
    const solvedSet = new Set(progress.solvedProblems);

    const trackPids = new Set();
    units.forEach((u) => (u.problem_ids || []).forEach((id) => trackPids.add(id)));
    const doneLessons = units.reduce((acc, u) => acc + u.nodes.filter((n) => doneSet.has(n.id)).length, 0);
    const solvedTrack = [...trackPids].filter((id) => solvedSet.has(id)).length;

    host.innerHTML = `
      <div class="path-container">
        <div class="hero-banner">
          <div>
            <h2>${heroTitle}</h2>
            <p>${heroSub}</p>
          </div>
          <div class="hero-stats">
            <div class="hero-stat"><strong>${doneLessons}</strong><span>已完成課程</span></div>
            <div class="hero-stat"><strong>${solvedTrack}</strong><span>本區 AC</span></div>
            <div class="hero-stat"><strong>${progress.xp}</strong><span>總 XP</span></div>
          </div>
        </div>
        <div class="track-units"></div>
      </div>`;

    const unitsHost = host.querySelector(".track-units");
    let prevUnitLessonsDone = true;

    units.forEach((unit, ui) => {
      const unitLessonsDone = unit.nodes.every((n) => doneSet.has(n.id));
      const unitUnlocked = progress.freeExplore || prevUnitLessonsDone;
      const pIds = unit.problem_ids || [];
      const pDone = pIds.filter((id) => solvedSet.has(id)).length;
      const lDone = unit.nodes.filter((n) => doneSet.has(n.id)).length;
      const displayIdx = typeof unit.index === "number" ? unit.index : ui;

      const block = document.createElement("div");
      block.className = "unit-block";
      block.innerHTML = `
        <div class="unit-header">
          <div>
            <span class="unit-badge">${unit.badge}</span>
            <h3 class="unit-title">Unit ${displayIdx}｜${unit.title}</h3>
            <p class="unit-sub">${unit.subtitle}</p>
          </div>
          <div class="unit-progress">課程 ${lDone}/${unit.nodes.length} · 題目 ${pDone}/${pIds.length}</div>
        </div>
        <div class="path-nodes"></div>
        <div class="boss-pack">
          <div class="boss-pack-head">
            <span>⚔ 本單元實戰題組（寫完上方課程即可挑戰！）</span>
            <span>${pDone} / ${pIds.length} AC</span>
          </div>
          <div class="boss-grid"></div>
        </div>`;

      const nodesHost = block.querySelector(".path-nodes");
      unit.nodes.forEach((node, ni) => {
        const isDone = doneSet.has(node.id);
        const unlocked = unitUnlocked && (progress.freeExplore || ni === 0 || doneSet.has(unit.nodes[ni - 1].id));
        const offsetClass = ni % 2 === 1 ? "offset-right" : "";

        const wrap = document.createElement("div");
        wrap.className = `path-node-wrap ${offsetClass}`;
        wrap.innerHTML = `
          <div class="node-circle ${isDone ? "done" : ""} ${!unlocked ? "locked" : ""}">${isDone ? "✓" : "📖"}</div>
          <div class="node-card ${isDone ? "done" : ""} ${!unlocked ? "locked" : ""}">
            <div>
              <div class="node-card-title">${node.title}</div>
              <div class="node-card-sub">${node.subtitle} · 約 ${node.est_min || 6} 分鐘</div>
            </div>
            <div class="node-meta"><span class="pill ${isDone ? "success" : ""}">${isDone ? "已完成" : `+${node.xp} XP`}</span></div>
          </div>`;

        const openLesson = () => {
          if (!unlocked) { toast("請先完成上一課，或左下角切換「自由探索模式」"); return; }
          switchView("lesson");
          window.Exercises.startLesson(document.getElementById("view-lesson"), node, {
            onExit: () => switchView(returnView),
            onXp: (x) => addXp(x),
            onMistake: (m) => {
              progress.mistakes.unshift({ ...m, time: new Date().toLocaleString() });
              progress.mistakes = progress.mistakes.slice(0, 80);
              updateHud(); persist();
            },
            onComplete: (dn) => {
              if (!progress.completedNodes.includes(dn.id)) {
                progress.completedNodes.push(dn.id);
                addXp(dn.xp, `完成「${dn.title}」`);
              } else {
                addXp(15, `複習「${dn.title}」`);
              }
              scheduleAutoCloudSync(1200);
              switchView(returnView);
            }
          });
        };
        wrap.querySelector(".node-circle").onclick = openLesson;
        wrap.querySelector(".node-card").onclick = openLesson;
        nodesHost.appendChild(wrap);
      });

      const grid = block.querySelector(".boss-grid");
      pIds.forEach((pid) => {
        const p = problemsMap.get(pid);
        if (!p) return;
        const isAc = solvedSet.has(pid);
        const chip = document.createElement("button");
        chip.className = `boss-chip ${isAc ? "ac" : ""}`;
        chip.innerHTML = `
          <div class="boss-chip-top">
            <span>${p.id}</span>
            <span class="pill ${isAc ? "success" : "muted"}">${isAc ? "AC" : p.difficulty}</span>
          </div>
          <div class="boss-chip-title">${window.CodeEditor.escHtml(p.title)}</div>`;
        chip.onclick = async () => {
          switchView("judge");
          await mountJudge();
          await window.JudgeUI.openProblem(pid);
        };
        grid.appendChild(chip);
      });

      prevUnitLessonsDone = unitLessonsDone;
      unitsHost.appendChild(block);
    });
  }

  function renderPath() {
    if (!curriculum) return;
    const cppUnits = curriculum.units.filter((u) => !isCpeUnit(u));
    renderTrackPath("view-path", cppUnits, {
      heroTitle: "歡迎來到琥珀書房・C++ 互動學院",
      heroSub: "從基礎語法、指標與 STL 出發，循序練習並親手完成實戰題組！",
      returnView: "path"
    });
  }

  function renderCpe() {
    if (!curriculum) return;
    const cpeUnits = curriculum.units.filter((u) => isCpeUnit(u));
    renderTrackPath("view-cpe", cpeUnits, {
      heroTitle: "🏆 CPE 演算法專區",
      heroSub: "從 Unit 0 入門基礎出發，循序攻略經典 CPE / UVa 演算法與解題思維！",
      returnView: "cpe"
    });
  }

  async function mountJudge() {
    await window.JudgeUI.mount(document.getElementById("view-judge"), {
      problemList: problems,
      healthInfo: health,
      getSolvedSet: () => new Set(progress.solvedProblems),
      getSavedCode: (pid) => (progress.savedCodes && typeof progress.savedCodes[pid] === "string") ? progress.savedCodes[pid] : null,
      onSaveCode: (pid, code) => {
        if (!progress.savedCodes || typeof progress.savedCodes !== "object") progress.savedCodes = {};
        if (!progress.codeUpdatedAt || typeof progress.codeUpdatedAt !== "object") progress.codeUpdatedAt = {};
        progress.savedCodes[pid] = code;
        progress.codeUpdatedAt[pid] = Date.now();
        if (saveCodeTimer) clearTimeout(saveCodeTimer);
        saveCodeTimer = setTimeout(() => {
          persist();
          scheduleAutoCloudSync(5000);
        }, 400);
      },
      onAc: (pid) => {
        if (!progress.solvedProblems.includes(pid)) {
          progress.solvedProblems.push(pid);
          addXp(80, `AC 征服 ${pid}！`);
        } else {
          toast(`再次 AC 通過 ${pid}！`);
        }
        updateHud(); persist();
        scheduleAutoCloudSync(1200);
      },
      onFail: (detail, verdict) => {
        progress.mistakes.unshift({
          nodeId: detail.id,
          nodeTitle: `${detail.id} — ${detail.title}`,
          prompt: `評測結果：${verdict}`,
          explanation: detail.note || `複習「${detail.unit}」提示與輸入/輸出格式。`,
          time: new Date().toLocaleString()
        });
        progress.mistakes = progress.mistakes.slice(0, 80);
        updateHud(); persist();
      }
    });
  }

  function renderLab() {
    const host = document.getElementById("view-lab");
    host.innerHTML = `
      <div class="lab-layout">
        <div class="lab-tabs" id="labTabs">
          ${window.Visualizers.META.map((m) => `<button class="lab-tab ${m.key === activeLabKey ? "active" : ""}" data-k="${m.key}">${m.tag} · ${m.title}</button>`).join("")}
        </div>
        <div id="labStage"></div>
      </div>`;
    host.querySelectorAll(".lab-tab").forEach((b) => {
      b.onclick = () => {
        activeLabKey = b.dataset.k;
        host.querySelectorAll(".lab-tab").forEach((x) => x.classList.toggle("active", x === b));
        window.Visualizers.mount(activeLabKey, host.querySelector("#labStage"));
      };
    });
    window.Visualizers.mount(activeLabKey, host.querySelector("#labStage"));
  }

  function getCheatSheetHtml() {
    const items = [
      ["<iostream>", "cin >> x / cout << x", "EOF 讀取：while (cin >> x) { ... }；換行用 \"\\n\""],
      ["<iomanip>", "fixed / setprecision / setw / setfill / hex", "小數固定位數、補零對齊；hex 為永久狀態，印十進位前切回 dec"],
      ["<string>", "getline(cin, s) / substr / find / find_first_of", "整行含空白用 getline；找不到字元回傳 string::npos"],
      ["<cctype>", "isalpha / isdigit / toupper / tolower", "字元判斷與大小寫轉換（建議傳 (unsigned char)c）"],
      ["<vector>", "push_back / pop_back / insert / erase / reserve / resize", "reserve 只改 capacity；resize 會改變 size（多退少補）"],
      ["<algorithm>", "sort / reverse / count / swap / min / max", "sort(v.begin(), v.end())；去極總和累加索引 1..n-2"],
      ["<set>", "set<int> s; s.insert(x);", "自動由小到大排序且去除重複元素"],
      ["<map>", "map<string, int> mp; mp[k]++;", "統計字串/字元/撲克牌出現次數"],
      ["<bitset>", "bitset<8>(n)", "一行印出固定 8 位元二進位"],
      ["<sstream>", "stringstream ss(line); while (ss >> x)", "把一整行不定長數字拆成整數"],
      ["<fstream>", "ofstream fout(\"square.txt\");", "寫出檔案內容"],
      ["<cstdlib>", "srand(seed); rand() % n;", "產生偽亂數序列（0 ~ n-1）"],
      ["參考與指標", "void f(int& a, int* b)", "傳參考直接改本尊；傳指標需傳位址 &x 並以 *b 存取"],
      ["雙指標", "int *l = a, *r = a + n - 1;", "while (l < r) swap(*l++, *r--); 原地反轉"]
    ];
    return `
      <div class="card">
        <table class="sheet-table">
          <thead><tr><th>標頭檔 / 主題</th><th>常用語法</th><th>關鍵提醒</th></tr></thead>
          <tbody>${items.map((r) => `<tr><td class="mono"><strong>${window.CodeEditor.escHtml(r[0])}</strong></td><td class="mono">${window.CodeEditor.escHtml(r[1])}</td><td>${window.CodeEditor.escHtml(r[2])}</td></tr>`).join("")}</tbody>
        </table>
      </div>`;
  }

  function renderCheatSheet() {
    document.getElementById("view-cheatsheet").innerHTML = `<div class="sheet-container"><h2 style="margin:0 0 12px">C++ 72 題必備語法與標準函式庫速查</h2>${getCheatSheetHtml()}</div>`;
  }

  function renderMistakes() {
    const host = document.getElementById("view-mistakes");
    if (!progress.mistakes.length) {
      host.innerHTML = `<div class="sheet-container"><div class="card" style="text-align:center;padding:48px">
        <div style="font-size:32px;margin-bottom:8px">🕯️</div>
        <h3 style="margin:0 0 6px">目前沒有任何錯題！</h3>
        <p style="color:var(--fg-dim);margin:0">在互動課程或 72 題實戰評測中的失誤都會自動收錄於此。</p>
      </div></div>`;
      return;
    }
    host.innerHTML = `
      <div class="sheet-container">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
          <h2 style="margin:0">共 ${progress.mistakes.length} 筆待複習錯題</h2>
          <button class="btn btn-sm btn-ghost" id="clearMistakesBtn">清空錯題本</button>
        </div>
        ${progress.mistakes.map((m, idx) => `
          <div class="card mb-sm">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <span class="pill warning">${window.CodeEditor.escHtml(m.nodeTitle)}</span>
              <div class="toolbar-group"><span style="font-size:11px;color:var(--fg-dim)">${window.CodeEditor.escHtml(m.time || "")}</span><button class="btn btn-sm btn-ghost" data-del="${idx}">已掌握 ✓</button></div>
            </div>
            <div style="font-weight:600;margin-bottom:4px">${window.CodeEditor.escHtml(m.prompt)}</div>
            <div style="font-size:13px;color:var(--fg-muted);white-space:pre-wrap">${window.CodeEditor.escHtml(m.explanation)}</div>
          </div>`).join("")}
      </div>`;
    host.querySelector("#clearMistakesBtn").onclick = () => { progress.mistakes = []; updateHud(); persist(); renderMistakes(); };
    host.querySelectorAll("[data-del]").forEach((b) => {
      b.onclick = () => { progress.mistakes.splice(Number(b.dataset.del), 1); updateHud(); persist(); renderMistakes(); };
    });
  }

  function collectAllSavedCodes() {
    const merged = { ...(progress.savedCodes && typeof progress.savedCodes === "object" ? progress.savedCodes : {}) };
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(CODE_PREFIX)) {
          const pid = k.slice(CODE_PREFIX.length);
          const v = localStorage.getItem(k);
          if (typeof v === "string" && v.length > 0 && !(pid in merged)) merged[pid] = v;
        }
      }
    } catch {}
    return merged;
  }

  function buildBackupObject() {
    const savedCodes = collectAllSavedCodes();
    progress.savedCodes = savedCodes;
    if (!progress.codeUpdatedAt || typeof progress.codeUpdatedAt !== "object") progress.codeUpdatedAt = {};
    return {
      format: "amber-academy-backup-v1",
      app: BACKUP_APP_ID,
      exportedAt: new Date().toISOString(),
      progress: { ...progress, savedCodes, codeUpdatedAt: { ...progress.codeUpdatedAt } },
      savedCodes,
      codeUpdatedAt: { ...progress.codeUpdatedAt }
    };
  }

  function applyImportedBackup(rawObj, mode = "merge") {
    if (!rawObj || typeof rawObj !== "object") throw new Error("備份格式無效（非 JSON 物件）");
    const impProg = rawObj.progress && typeof rawObj.progress === "object" ? rawObj.progress : rawObj;
    const impCodes = {
      ...(impProg.savedCodes && typeof impProg.savedCodes === "object" ? impProg.savedCodes : {}),
      ...(rawObj.savedCodes && typeof rawObj.savedCodes === "object" ? rawObj.savedCodes : {})
    };
    const impTimes = {
      ...(impProg.codeUpdatedAt && typeof impProg.codeUpdatedAt === "object" ? impProg.codeUpdatedAt : {}),
      ...(rawObj.codeUpdatedAt && typeof rawObj.codeUpdatedAt === "object" ? rawObj.codeUpdatedAt : {})
    };

    if (mode === "replace") {
      progress = {
        ...DEFAULT_PROGRESS,
        ...impProg,
        savedCodes: { ...impCodes },
        codeUpdatedAt: { ...impTimes }
      };
      try {
        const toDel = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(CODE_PREFIX)) toDel.push(k);
        }
        toDel.forEach((k) => localStorage.removeItem(k));
      } catch {}
    } else {
      const localCodes = collectAllSavedCodes();
      const localTimes = (progress.codeUpdatedAt && typeof progress.codeUpdatedAt === "object") ? progress.codeUpdatedAt : {};
      const mergedCodes = {};
      const mergedTimes = {};
      const allPids = new Set([...Object.keys(localCodes), ...Object.keys(impCodes)]);
      allPids.forEach((pid) => {
        const lc = localCodes[pid];
        const rc = impCodes[pid];
        const lt = Number(localTimes[pid] || 0);
        const rt = Number(impTimes[pid] || 0);
        if (typeof lc === "string" && typeof rc === "string") {
          if (lc === rc) {
            mergedCodes[pid] = lc;
            mergedTimes[pid] = Math.max(lt, rt);
          } else if (rt > lt) {
            mergedCodes[pid] = rc;
            mergedTimes[pid] = rt;
          } else if (lt > rt) {
            mergedCodes[pid] = lc;
            mergedTimes[pid] = lt;
          } else {
            mergedCodes[pid] = rc.length >= lc.length ? rc : lc;
            mergedTimes[pid] = Math.max(lt, rt);
          }
        } else if (typeof rc === "string") {
          mergedCodes[pid] = rc;
          mergedTimes[pid] = rt;
        } else if (typeof lc === "string") {
          mergedCodes[pid] = lc;
          mergedTimes[pid] = lt;
        }
      });

      const nodeSet = new Set([...(progress.completedNodes || []), ...(impProg.completedNodes || [])]);
      const solvedSet = new Set([...(progress.solvedProblems || []), ...(impProg.solvedProblems || [])]);
      const seenM = new Set();
      const mergedMistakes = [...(progress.mistakes || []), ...(impProg.mistakes || [])].filter((m) => {
        const key = `${m.nodeId}|${m.prompt}|${m.time || ""}`;
        if (seenM.has(key)) return false;
        seenM.add(key);
        return true;
      }).slice(0, 80);
      progress = {
        ...DEFAULT_PROGRESS,
        ...progress,
        xp: Math.max(Number(progress.xp || 0), Number(impProg.xp || 0)),
        dailyXp: progress.lastDate === impProg.lastDate
          ? Math.max(Number(progress.dailyXp || 0), Number(impProg.dailyXp || 0))
          : Number(progress.dailyXp || 0),
        streak: Math.max(Number(progress.streak || 1), Number(impProg.streak || 1)),
        completedNodes: [...nodeSet],
        solvedProblems: [...solvedSet],
        mistakes: mergedMistakes,
        savedCodes: mergedCodes,
        codeUpdatedAt: mergedTimes
      };
    }

    Object.entries(progress.savedCodes || {}).forEach(([pid, code]) => {
      if (typeof code === "string") {
        try { localStorage.setItem(CODE_PREFIX + pid, code); } catch {}
      }
    });

    persist();
    applyTheme(progress.theme);
    updateHud();
    if (currentView === "path") renderPath();
    if (currentView === "cpe") renderCpe();
    if (currentView === "mistakes") renderMistakes();
    window.JudgeUI.renderProblemList();
    window.JudgeUI.reloadCurrentEditor();
  }

  function formatSyncTime(iso) {
    if (!iso) return "尚未同步";
    try { return new Date(iso).toLocaleString(); } catch { return iso; }
  }

  function updateCloudButtonLabel() {
    const lbl = document.getElementById("backupBtnLabel");
    const hasIcon = Boolean(document.getElementById("backupIcon"));
    const btn = document.getElementById("backupBtn");
    let text = "雲端同步／備份";
    if (cloudSyncBusy) text = "雲端同步中…";
    else if (cloudState && cloudState.configured) text = `雲端已連線 (@${cloudState.username || "GitHub"})`;
    if (lbl) lbl.textContent = hasIcon ? text : `☁️ ${text}`;
    if (btn) btn.title = `${text} — GitHub Private Gist 雲端同步、題庫熱更新與本機檔案備份`;
  }

  async function refreshCloudStatus() {
    try {
      const st = await window.Bridge.getCloudStatus();
      if (st && typeof st === "object") cloudState = st;
    } catch {}
    updateCloudButtonLabel();
    return cloudState;
  }

  function scheduleAutoCloudSync(delayMs = 3000) {
    if (!cloudState || !cloudState.configured || !cloudState.autoSync) return;
    if (autoCloudTimer) clearTimeout(autoCloudTimer);
    autoCloudTimer = setTimeout(() => {
      syncCloudNow({ silent: true, direction: "both" }).catch(() => {});
    }, delayMs);
  }

  async function syncCloudNow({ silent = false, direction = "both" } = {}) {
    if (cloudSyncBusy) return null;
    if (!cloudState || !cloudState.configured) {
      if (!silent) toast("尚未連線 GitHub 雲端備份");
      return null;
    }
    cloudSyncBusy = true;
    updateCloudButtonLabel();
    try {
      let pulled = false;
      const beforeAc = (progress.solvedProblems || []).length;
      const beforeCodes = Object.keys(collectAllSavedCodes()).length;
      if (direction === "both" || direction === "pull") {
        const pullRes = await window.Bridge.cloudPull();
        if (pullRes && pullRes.found && pullRes.backup) {
          applyImportedBackup(pullRes.backup, "merge");
          pulled = true;
        }
      }
      if (direction === "both" || direction === "push") {
        const data = buildBackupObject();
        persist();
        await window.Bridge.cloudPush(JSON.stringify(data, null, 2));
      }
      await refreshCloudStatus();
      const afterAc = (progress.solvedProblems || []).length;
      const afterCodes = Object.keys(progress.savedCodes || {}).length;
      const summary = direction === "pull"
        ? (pulled ? `已從雲端拉取並合併（AC ${afterAc} 題、程式碼 ${afterCodes} 份）` : "雲端尚無備份檔")
        : `雲端同步完成（AC ${afterAc} 題、程式碼 ${afterCodes} 份）`;
      if (!silent || afterAc > beforeAc || afterCodes > beforeCodes) {
        toast(`☁️ ${summary}`);
      }
      return { ok: true, summary, pulled };
    } catch (err) {
      if (!silent) toast(`雲端同步失敗：${err.message}`);
      throw err;
    } finally {
      cloudSyncBusy = false;
      updateCloudButtonLabel();
    }
  }

  async function refreshContentStatus() {
    try {
      const st = await window.Bridge.getContentStatus();
      if (st && typeof st === "object") contentState = st;
    } catch { }
    return contentState;
  }

  async function applyHotReloadData() {
    const [cRes, pRes] = await Promise.all([window.Bridge.getCurriculum(), window.Bridge.getProblems()]);
    curriculum = cRes;
    problems = pRes.problems || [];
    problemsMap = new Map(problems.map((p) => [p.id, p]));
    updateHud();
    if (window.JudgeUI && typeof window.JudgeUI.updateProblems === "function") {
      await window.JudgeUI.updateProblems(problems);
    }
    if (currentView === "path") renderPath();
    else if (currentView === "cpe") renderCpe();
    else if (currentView === "lab") renderLab();
    else if (currentView === "cheatsheet") renderCheatSheet();
    else if (currentView === "mistakes") renderMistakes();
  }

  async function checkContentUpdateNow({ silent = false, force = false } = {}) {
    if (contentCheckBusy) return null;
    contentCheckBusy = true;
    try {
      const res = await window.Bridge.checkContentUpdate(force);
      if (res && res.status) contentState = res.status;
      if (res && res.updated) {
        if (res.staticUpdated) {
          toast(`✨ ${res.message || "介面與動畫教具已熱更新"}，即將重新載入…`);
          setTimeout(() => window.location.reload(), 1200);
          return res;
        }
        await applyHotReloadData();
        toast(`✨ ${res.message || "題庫已完成熱更新！"}`);
      } else if (!silent) {
        if (res && res.offline) toast(`⚠️ ${res.message || "無法連線至遠端題庫"}`);
        else toast(`✔ ${res?.message || "題庫已是最新版本"}`);
      }
      return res;
    } catch (err) {
      if (!silent) toast(`檢查題庫更新失敗：${err.message}`);
      return { checked: false, updated: false, offline: true, error: err.message };
    } finally {
      contentCheckBusy = false;
    }
  }

  async function openBackupModal() {
    await Promise.all([refreshCloudStatus(), refreshContentStatus()]);
    const codes = collectAllSavedCodes();
    const codeCount = Object.keys(codes).length;
    const esc = window.CodeEditor.escHtml;
    document.getElementById("modalTitle").textContent = "☁️ 雲端同步、題庫熱更新與本機備份";

    const cloudHtml = cloudState.configured ? `
      <div class="spec-box" style="border-color:var(--primary)">
        <h4>☁️ GitHub Private Gist 雲端同步（已連線）</h4>
        <div class="tiny" style="line-height:1.7">
          帳號：<strong>@${esc(cloudState.username || "GitHub")}</strong>（Token：<code class="inline-code">${esc(cloudState.tokenMasked || "••••")}</code>）<br/>
          私密備份 Gist：${cloudState.gistUrl ? `<a href="#" id="cloudOpenGistLink" style="color:var(--primary)">${esc(cloudState.gistId)} ↗</a>` : `<span style="color:var(--fg-dim)">首次上傳時自動建立私密 Gist</span>`}<br/>
          最後同步：<strong>${esc(formatSyncTime(cloudState.lastSyncAt))}</strong>
        </div>
        <div class="toolbar-group mt-sm" style="flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" id="cloudSyncBothBtn">🔄 立即雙向同步</button>
          <button class="btn btn-ghost btn-sm" id="cloudPullOnlyBtn">⬇ 僅從雲端拉取合併</button>
          <button class="btn btn-ghost btn-sm" id="cloudPushOnlyBtn">⬆ 強制上傳本機</button>
          <button class="btn btn-ghost btn-sm" id="cloudDisconnectBtn" style="color:var(--error)">中斷連線</button>
        </div>
        <label class="tiny mt-sm" style="display:flex;align-items:center;gap:6px;cursor:pointer">
          <input type="checkbox" id="cloudAutoSyncChk" ${cloudState.autoSync ? "checked" : ""} />
          <span>自動同步（開啟 App 時自動拉取合併，AC 過關與寫完程式碼後自動備份至雲端）</span>
        </label>
        <div class="tiny mt-xs" id="cloudStatusMsg" style="color:var(--fg-dim)"></div>
      </div>` : `
      <div class="spec-box" style="border-color:var(--primary)">
        <h4>☁️ GitHub Private Gist 雲端同步（Windows ↔ Mac 免費自動同步）</h4>
        <div class="tiny" style="color:var(--fg-muted);line-height:1.65;margin-bottom:8px">
          將你的進度、XP、錯題本與全部程式碼加密備份到你 GitHub 帳號底下的<strong>私密 Gist（只有你看得到）</strong>。換到 Mac 或另一台 Windows 時，只要貼上同一把 Token 就會<strong>自動找到雲端備份並合併</strong>！
        </div>
        <div class="toolbar-group mb-sm" style="flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" id="cloudOpenTokenPageBtn">🔑 1. 前往 GitHub 產生 Token（已預勾 gist 權限）</button>
        </div>
        <div class="toolbar-group" style="flex-wrap:wrap;gap:8px">
          <input type="password" id="cloudTokenInput" placeholder="2. 貼上 ghp_... 或 github_pat_... Token" style="flex:1;min-width:220px;padding:7px 10px;border-radius:8px;border:1px solid var(--border);background:var(--bg-deep);color:var(--fg);font-size:12.5px" />
          <button class="btn btn-primary btn-sm" id="cloudConnectBtn">☁️ 連線並同步</button>
        </div>
        <div class="tiny mt-xs" id="cloudStatusMsg" style="color:var(--fg-dim)">Token 只會加密保存在本機電腦，絕不會寫入備份檔或上傳到網路。</div>
      </div>`;

    document.getElementById("modalBody").innerHTML = `
      <div class="spec-box" style="margin-top:0">
        <h4>目前本機紀錄摘要</h4>
        <div>已完成課程：<strong>${(progress.completedNodes || []).length}</strong> 堂｜已 AC 題目：<strong>${(progress.solvedProblems || []).length}</strong> 題｜已儲存程式碼：<strong>${codeCount}</strong> 份｜XP：<strong>${progress.xp}</strong></div>
        <div class="toolbar-group mt-sm">
          <button class="btn btn-ghost btn-sm" id="bkOpenAiSettingsBtn">🤖 前往設定 Gemini AI 助教（BYOK，獨立儲存不納入備份）</button>
        </div>
      </div>
      ${cloudHtml}
      <div class="spec-box">
        <h4>🚀 主程式版本更新（Windows 一鍵更新並重啟）</h4>
        <div class="tiny" id="appUpdateInfo" style="line-height:1.7">
          ${appUpdateState
            ? (appUpdateState.hasUpdate
                ? `目前版本：<code class="inline-code">v${esc(appUpdateState.currentVersion)}</code> → 發現新版：<strong style="color:var(--primary)">${esc(appUpdateState.latestVersion)}</strong>`
                : `目前版本：<code class="inline-code">v${esc(appUpdateState.currentVersion)}</code>（已是最新正式版）`)
            : `點擊下方按鈕檢查 GitHub Releases 是否有新版主程式。`}
        </div>
        <div class="toolbar-group mt-sm" style="flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" id="appCheckUpdateBtn">🔍 檢查新版主程式</button>
          ${appUpdateState && appUpdateState.hasUpdate && appUpdateState.supported
            ? `<button class="btn btn-primary btn-sm" id="appInstallUpdateBtn">⬇ 一鍵更新至 ${esc(appUpdateState.latestVersion)} 並重啟</button>`
            : (appUpdateState && appUpdateState.hasUpdate && appUpdateState.releaseUrl
                ? `<button class="btn btn-primary btn-sm" id="appOpenReleaseBtn">🔗 前往 GitHub 下載 ${esc(appUpdateState.latestVersion)} ↗</button>`
                : "")}
        </div>
        <div class="tiny mt-xs" id="appUpdateMsg" style="color:var(--fg-dim)">Windows 版支援自動下載覆蓋並重啟（所有進度、程式碼與金鑰 100% 保留）。</div>
      </div>
      <div class="spec-box">
        <h4>🔄 題庫與課程熱更新（啟動時自動檢查）</h4>
        <div class="tiny" style="line-height:1.7">
          目前來源：<strong>${contentState.source === "cache" ? "已熱更新本機快取" : "程式內建題庫"}</strong>（共 <strong>${contentState.problemCount || problems.length}</strong> 題、<strong>${contentState.unitCount || 10}</strong> 單元，雜湊 <code class="inline-code">${esc(contentState.problemsHash || "-")}</code>）<br/>
          最後檢查：<strong>${esc(formatSyncTime(contentState.lastCheckedAt))}</strong>${contentState.lastUpdatedAt ? `｜最後更新：<strong>${esc(formatSyncTime(contentState.lastUpdatedAt))}</strong>` : ""}
        </div>
        <div class="toolbar-group mt-sm" style="flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" id="contentCheckBtn">🔄 立即檢查題庫更新</button>
          ${contentState.source === "cache" ? `<button class="btn btn-ghost btn-sm" id="contentResetBtn">↩ 還原內建題庫</button>` : ""}
        </div>
        <div class="tiny mt-xs" id="contentUpdateMsg" style="color:var(--fg-dim)">每次啟動時會自動比對 GitHub 最新題庫與課程，離線時自動使用本機快取。</div>
      </div>
      <div class="spec-box">
        <h4>📦 本機檔案匯出／匯入（離線手動遷移備用）</h4>
        <div class="toolbar-group mt-sm" style="flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" id="bkExportBtn">⬇ 匯出 .json 備份檔</button>
          <button class="btn btn-ghost btn-sm" id="bkCopyBtn">📋 複製備份 JSON</button>
        </div>
        <div class="tiny mt-xs mb-sm" id="bkExportStatus" style="color:var(--fg-dim)">Windows 可自訂儲存位置；macOS 會自動存至「下載項目 (~/Downloads)」。</div>
        <div class="toolbar-group" style="flex-wrap:wrap;margin-bottom:8px">
          <label class="tiny"><input type="radio" name="bkMode" value="merge" checked /> 合併還原（推薦，保留兩邊進度）</label>
          <label class="tiny"><input type="radio" name="bkMode" value="replace" /> 完全覆蓋本機紀錄</label>
        </div>
        <input type="file" id="bkFileInput" accept=".json,application/json" class="mb-sm" style="width:100%;font-size:12.5px" />
        <textarea id="bkPasteArea" class="stdin-area" placeholder="或在此直接貼上複製的 JSON 備份內容…"></textarea>
        <div class="toolbar-group mt-sm">
          <button class="btn btn-success btn-sm" id="bkImportPasteBtn">✔ 匯入貼上的 JSON</button>
        </div>
        <div class="tiny mt-xs" id="bkImportStatus" style="color:var(--fg-dim)"></div>
      </div>`;
    document.getElementById("modalBackdrop").classList.remove("hidden");

    const openAiBtn = document.getElementById("bkOpenAiSettingsBtn");
    if (openAiBtn) openAiBtn.onclick = () => { if (window.AiAssistant) window.AiAssistant.openSettings(); };

    const setCloudMsg = (html) => {
      const el = document.getElementById("cloudStatusMsg");
      if (el) el.innerHTML = html;
    };

    if (cloudState.configured) {
      const gistLink = document.getElementById("cloudOpenGistLink");
      if (gistLink) gistLink.onclick = (e) => { e.preventDefault(); window.Bridge.openUrl(cloudState.gistUrl); };
      document.getElementById("cloudSyncBothBtn").onclick = async () => {
        setCloudMsg("⏳ 正在雙向同步中（拉取合併 → 上傳）…");
        try {
          const r = await syncCloudNow({ silent: false, direction: "both" });
          openBackupModal();
          setTimeout(() => setCloudMsg(`✔ ${esc(r?.summary || "雙向同步完成！")}`), 30);
        } catch (err) { setCloudMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`); }
      };
      document.getElementById("cloudPullOnlyBtn").onclick = async () => {
        setCloudMsg("⏳ 正在從雲端拉取並合併…");
        try {
          const r = await syncCloudNow({ silent: false, direction: "pull" });
          openBackupModal();
          setTimeout(() => setCloudMsg(`✔ ${esc(r?.summary || "拉取完成！")}`), 30);
        } catch (err) { setCloudMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`); }
      };
      document.getElementById("cloudPushOnlyBtn").onclick = async () => {
        setCloudMsg("⏳ 正在上傳本機紀錄至雲端…");
        try {
          const r = await syncCloudNow({ silent: false, direction: "push" });
          openBackupModal();
          setTimeout(() => setCloudMsg(`✔ ${esc(r?.summary || "上傳完成！")}`), 30);
        } catch (err) { setCloudMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`); }
      };
      document.getElementById("cloudAutoSyncChk").onchange = async (e) => {
        try {
          cloudState = await window.Bridge.saveCloudConfig({ autoSync: Boolean(e.target.checked) });
          updateCloudButtonLabel();
          setCloudMsg(cloudState.autoSync ? "✔ 已啟用自動雲端同步" : "已關閉自動同步（仍可隨時手動同步）");
        } catch (err) { setCloudMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`); }
      };
      document.getElementById("cloudDisconnectBtn").onclick = async () => {
        cloudState = await window.Bridge.disconnectCloud();
        updateCloudButtonLabel();
        toast("已中斷 GitHub 雲端連線（本機進度與雲端 Gist 均保留）");
        openBackupModal();
      };
    } else {
      document.getElementById("cloudOpenTokenPageBtn").onclick = () => window.Bridge.openUrl(GH_TOKEN_URL);
      document.getElementById("cloudConnectBtn").onclick = async () => {
        const tk = (document.getElementById("cloudTokenInput").value || "").trim();
        if (!tk) { setCloudMsg(`<span style="color:var(--error)">請先貼上 GitHub Personal Access Token！</span>`); return; }
        setCloudMsg("⏳ 正在驗證 Token 並尋找雲端私密備份…");
        try {
          cloudState = await window.Bridge.saveCloudConfig({ token: tk, autoSync: true });
          updateCloudButtonLabel();
          setCloudMsg(`✔ 驗證成功（@${esc(cloudState.username)}），正在執行首次雙向同步…`);
          await syncCloudNow({ silent: false, direction: "both" });
          openBackupModal();
        } catch (err) {
          setCloudMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`);
        }
      };
    }

    const setAppUpdMsg = (html) => {
      const el = document.getElementById("appUpdateMsg");
      if (el) el.innerHTML = html;
    };
    const appCheckBtn = document.getElementById("appCheckUpdateBtn");
    if (appCheckBtn) {
      appCheckBtn.onclick = async () => {
        setAppUpdMsg("⏳ 正在查詢 GitHub Releases 最新版本…");
        try {
          appUpdateState = await window.Bridge.checkAppUpdate();
          openBackupModal();
          setTimeout(() => {
            if (appUpdateState?.offline) setAppUpdMsg(`<span style="color:var(--error)">⚠️ ${esc(appUpdateState.message || "無法連線")}</span>`);
            else if (appUpdateState?.hasUpdate) setAppUpdMsg(`<strong style="color:var(--primary)">🎉 發現新版本 ${esc(appUpdateState.latestVersion)}！</strong>`);
            else setAppUpdMsg(`✔ 目前已是最新主程式版本（v${esc(appUpdateState?.currentVersion || "")}）。`);
          }, 30);
        } catch (err) {
          setAppUpdMsg(`<span style="color:var(--error)">✖ 檢查失敗：${esc(err.message)}</span>`);
        }
      };
    }
    const appInstallBtn = document.getElementById("appInstallUpdateBtn");
    if (appInstallBtn) {
      appInstallBtn.onclick = async () => {
        appInstallBtn.disabled = true;
        setAppUpdMsg("⏳ 正在下載新版主程式並驗證檔案，完成後將自動關閉並重啟…");
        try {
          const r = await window.Bridge.installAppUpdate();
          setAppUpdMsg(`✔ ${esc(r?.message || "正在套用更新並重新啟動…")}`);
          toast("🚀 正在套用更新並自動重啟…");
        } catch (err) {
          appInstallBtn.disabled = false;
          setAppUpdMsg(`<span style="color:var(--error)">✖ 更新失敗：${esc(err.message)}</span>`);
        }
      };
    }
    const appOpenRelBtn = document.getElementById("appOpenReleaseBtn");
    if (appOpenRelBtn && appUpdateState?.releaseUrl) {
      appOpenRelBtn.onclick = () => window.Bridge.openUrl(appUpdateState.releaseUrl);
    }

    const setContentMsg = (html) => {
      const el = document.getElementById("contentUpdateMsg");
      if (el) el.innerHTML = html;
    };
    const checkBtn = document.getElementById("contentCheckBtn");
    if (checkBtn) {
      checkBtn.onclick = async () => {
        setContentMsg("⏳ 正在檢查 GitHub 遠端題庫與課程更新…");
        const r = await checkContentUpdateNow({ silent: false, force: true });
        openBackupModal();
        if (r) {
          const msgHtml = r.offline
            ? `<span style="color:var(--error)">⚠️ ${esc(r.message || r.error || "無法連線")}</span>`
            : `✔ ${esc(r.message || "檢查完成")}`;
          setTimeout(() => setContentMsg(msgHtml), 30);
        }
      };
    }
    const resetBtn = document.getElementById("contentResetBtn");
    if (resetBtn) {
      resetBtn.onclick = async () => {
        try {
          const r = await window.Bridge.resetContentCache();
          if (r && r.staticReset) {
            toast(`${r.message || "已還原內建題庫與介面"}，即將重新載入…`);
            setTimeout(() => window.location.reload(), 900);
            return;
          }
          if (r && r.status) contentState = r.status;
          await applyHotReloadData();
          toast(r?.message || "已還原內建題庫");
          openBackupModal();
        } catch (err) {
          setContentMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`);
        }
      };
    }

    document.getElementById("bkExportBtn").onclick = async () => {
      const data = buildBackupObject();
      persist();
      const dateStr = todayKey();
      const filename = `amber-cpp-backup-${dateStr}.json`;
      const res = await window.Bridge.exportBackup(filename, JSON.stringify(data, null, 2));
      const st = document.getElementById("bkExportStatus");
      if (res && res.saved) {
        st.innerHTML = `✔ 已匯出完整紀錄（含 ${Object.keys(data.savedCodes).length} 份程式碼）至：<code class="inline-code">${esc(res.path || filename)}</code>`;
        toast("已匯出完整備份檔！");
      } else if (res && res.cancelled) {
        st.textContent = "已取消匯出。";
      }
    };
    document.getElementById("bkCopyBtn").onclick = async () => {
      const txt = JSON.stringify(buildBackupObject());
      try {
        await navigator.clipboard.writeText(txt);
        document.getElementById("bkExportStatus").textContent = "✔ 已複製備份 JSON 至剪貼簿！";
        toast("已複製備份 JSON！");
      } catch {
        document.getElementById("bkPasteArea").value = txt;
        document.getElementById("bkExportStatus").textContent = "無法直接寫入剪貼簿，已填入下方文字框供手動複製。";
      }
    };
    const getMode = () => (document.querySelector('input[name="bkMode"]:checked')?.value || "merge");
    const runImportText = (text) => {
      const st = document.getElementById("bkImportStatus");
      try {
        const obj = JSON.parse(text);
        applyImportedBackup(obj, getMode());
        st.innerHTML = `✔ 還原成功！目前 AC <strong>${progress.solvedProblems.length}</strong> 題、程式碼 <strong>${Object.keys(progress.savedCodes || {}).length}</strong> 份。`;
        toast("學習紀錄與程式碼已還原！");
      } catch (err) {
        st.innerHTML = `<span style="color:var(--error)">匯入失敗：${esc(err.message)}</span>`;
      }
    };
    document.getElementById("bkFileInput").addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const text = await f.text();
      runImportText(text);
    });
    document.getElementById("bkImportPasteBtn").onclick = () => {
      const txt = document.getElementById("bkPasteArea").value.trim();
      if (!txt) { document.getElementById("bkImportStatus").textContent = "請先貼上 JSON 或選擇 .json 檔案！"; return; }
      runImportText(txt);
    };
  }

  async function init() {
    document.querySelectorAll(".nav-btn").forEach((b) => { b.onclick = () => switchView(b.dataset.view); });
    const sbToggleBtn = document.getElementById("sidebarToggleBtn");
    if (sbToggleBtn) {
      sbToggleBtn.onclick = () => {
        const sb = document.getElementById("sidebar");
        applySidebarCollapsed(!(sb && sb.classList.contains("collapsed")), true);
      };
    }
    try {
      applySidebarCollapsed(localStorage.getItem(LS_SIDEBAR_COLLAPSED) === "1", false);
    } catch {
      applySidebarCollapsed(false, false);
    }
    document.getElementById("themeToggleBtn").onclick = () => { applyTheme(progress.theme === "dark" ? "light" : "dark"); persist(); };
    document.getElementById("backupBtn").onclick = openBackupModal;
    document.getElementById("modeToggleBtn").onclick = () => {
      progress.freeExplore = !progress.freeExplore;
      updateHud(); persist();
      if (currentView === "path") renderPath();
      if (currentView === "cpe") renderCpe();
      toast(progress.freeExplore ? "已切換為自由探索模式" : "已切換為循序解鎖模式");
    };
    document.getElementById("quickHelpBtn").onclick = () => {
      document.getElementById("modalTitle").textContent = "C++ 語法與函式庫速查";
      document.getElementById("modalBody").innerHTML = getCheatSheetHtml();
      document.getElementById("modalBackdrop").classList.remove("hidden");
    };
    document.getElementById("modalCloseBtn").onclick = () => document.getElementById("modalBackdrop").classList.add("hidden");
    document.getElementById("modalBackdrop").onclick = (e) => { if (e.target.id === "modalBackdrop") e.target.classList.add("hidden"); };

    try {
      const saved = await window.Bridge.loadProgress();
      if (saved && typeof saved === "object") progress = { ...DEFAULT_PROGRESS, ...saved };
    } catch {
      try { const ls = localStorage.getItem("cpplearn_progress"); if (ls) progress = { ...DEFAULT_PROGRESS, ...JSON.parse(ls) }; } catch {}
    }
    if (progress.lastDate !== todayKey()) { progress.dailyXp = 0; progress.lastDate = todayKey(); }
    if (!progress.savedCodes || typeof progress.savedCodes !== "object") progress.savedCodes = {};
    // Backfill any pre-existing localStorage code into progress.savedCodes for seamless migration.
    const mergedCodes = collectAllSavedCodes();
    if (Object.keys(mergedCodes).length > Object.keys(progress.savedCodes).length) {
      progress.savedCodes = mergedCodes;
    }
    applyTheme(progress.theme);
    updateHud();

    const [hRes, cRes, pRes] = await Promise.all([window.Bridge.getHealth(), window.Bridge.getCurriculum(), window.Bridge.getProblems()]);
    health = hRes;
    curriculum = cRes;
    problems = pRes.problems || [];
    problemsMap = new Map(problems.map((p) => [p.id, p]));

    if (health.clang_available && (health.platform === "macos" || !health.gpp_available)) window.Bridge.defaultLanguage = "cpp_clang";
    else if (health.gpp_available) window.Bridge.defaultLanguage = "cpp_gpp";
    else if (health.msvc_available) window.Bridge.defaultLanguage = "cpp_msvc";

    const pill = document.getElementById("compilerPill");
    if (health.clang_available && health.gpp_available) { pill.textContent = "Clang++ / g++"; pill.classList.remove("warn"); }
    else if (health.clang_available) { pill.textContent = "Clang++ 就緒"; pill.classList.remove("warn"); }
    else if (health.gpp_available && health.msvc_available) { pill.textContent = "g++ / MSVC"; pill.classList.remove("warn"); }
    else if (health.gpp_available) { pill.textContent = "g++ 就緒"; pill.classList.remove("warn"); }
    else if (health.msvc_available) { pill.textContent = "MSVC 就緒"; pill.classList.remove("warn"); }
    else { pill.textContent = "未偵測編譯器"; pill.classList.add("warn"); }

    renderPath();

    // Initialize BYOK Gemini AI Assistant & live context provider
    if (window.AiAssistant) {
      window.AiAssistant.init();
      window.AiAssistant.registerContextProvider(() => {
        if (currentView === "judge" && window.JudgeUI && window.JudgeUI.getAiContext) {
          return window.JudgeUI.getAiContext();
        }
        if (currentView === "lesson" && window.Exercises && window.Exercises.getAiContext) {
          const mc = window.Exercises.getAiContext();
          if (mc) return mc;
        }
        const meta = VIEW_META[currentView] || VIEW_META.path;
        return { mode: "general", label: meta[0] };
      });
    }

    // Non-blocking cloud status check & startup auto-sync
    refreshCloudStatus().then((st) => {
      if (st && st.configured && st.autoSync) {
        syncCloudNow({ silent: true, direction: "both" }).catch(() => {});
      }
    }).catch(() => {});

    // Non-blocking startup hot-update check for problems, curriculum & static
    checkContentUpdateNow({ silent: true, force: false }).catch(() => {});

    // Non-blocking startup check for newer app release (Windows one-click self-update)
    window.Bridge.checkAppUpdate().then((st) => {
      if (st && typeof st === "object") {
        appUpdateState = st;
        if (st.hasUpdate) {
          toast(`🚀 發現新版主程式 ${st.latestVersion}，可至左下角「雲端同步／備份」一鍵更新並重啟！`);
        }
      }
    }).catch(() => {});
  }

  document.addEventListener("DOMContentLoaded", init);
})();
