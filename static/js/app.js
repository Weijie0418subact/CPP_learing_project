// Amber C++ Learning Academy — Main App Controller (10 Units, 18 Lessons, 72 Problems).
(() => {
  const DEFAULT_PROGRESS = {
    xp: 0,
    dailyXp: 0,
    lastDate: todayKey(),
    streak: 1,
    completedNodes: [],
    solvedProblems: [],
    mistakes: [],
    freeExplore: true,
    theme: "dark"
  };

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
  let activeLabKey = "cppTypesViz";

  const VIEW_META = {
    path: ["循序學習路徑（Unit 0 ~ Unit 9）", "先學觀念與語法、再做微實作，最後挑戰每章對應的實戰題組（共 72 題）"],
    lesson: ["互動微課程", "概念視覺化 → 快問快答 → 語法填空 → 即時 C++ 微實作"],
    judge: ["72 題實戰評測工作區", "支援搜尋、單元篩選、雙編譯器（g++ / MSVC）與 AC / PE / WA / CE / RE / TLE 診斷"],
    lab: ["C++ 互動實驗室", "10 套為這 72 題量身打造的動態視覺化教具"],
    cheatsheet: ["C++ 語法與標準函式庫速查", "涵蓋 72 題會用到的全部標頭檔、語法模板與常見陷阱"],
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
    document.getElementById("sidebarMastered").textContent = `${progress.solvedProblems.length} / 72 AC`;
    document.getElementById("sidebarStreak").textContent = `${progress.streak} 天`;
    document.getElementById("dailyGoalText").textContent = `今日 ${progress.dailyXp} / 100 XP`;
    document.getElementById("modeToggleLabel").textContent = progress.freeExplore ? "🔓 自由探索模式" : "🔒 循序解鎖模式";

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
    window.Bridge.setTheme(progress.theme).catch(() => {});
  }

  function switchView(view) {
    if (currentView === "lesson" && view !== "lesson") window.Exercises.destroyViz();
    currentView = view;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.getElementById(`view-${view}`).classList.add("active");
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    const [t, s] = VIEW_META[view] || VIEW_META.path;
    document.getElementById("topbarTitle").textContent = t;
    document.getElementById("topbarSub").textContent = s;

    if (view === "path") renderPath();
    if (view === "judge") mountJudge();
    if (view === "lab") renderLab();
    if (view === "cheatsheet") renderCheatSheet();
    if (view === "mistakes") renderMistakes();
  }

  function renderPath() {
    const host = document.getElementById("view-path");
    if (!curriculum) return;
    const doneSet = new Set(progress.completedNodes);
    const solvedSet = new Set(progress.solvedProblems);

    const totalLessons = curriculum.units.reduce((acc, u) => acc + u.nodes.length, 0);
    const doneLessons = curriculum.units.reduce((acc, u) => acc + u.nodes.filter((n) => doneSet.has(n.id)).length, 0);

    host.innerHTML = `
      <div class="path-container">
        <div class="hero-banner">
          <div>
            <h2>歡迎來到琥珀書房・C++ 72 題互動學院</h2>
            <p>從基礎骨架與迴圈開始複習，逐步掌握函式、指標、vector 與 STL，最後親手 AC 全部 72 題！</p>
          </div>
          <div class="hero-stats">
            <div class="hero-stat"><strong>${doneLessons}/${totalLessons}</strong><span>互動課程</span></div>
            <div class="hero-stat"><strong>${solvedSet.size}/72</strong><span>題庫 AC</span></div>
            <div class="hero-stat"><strong>${progress.xp}</strong><span>總 XP</span></div>
          </div>
        </div>
        <div id="pathUnits"></div>
      </div>`;

    const unitsHost = host.querySelector("#pathUnits");
    let prevUnitLessonsDone = true;

    curriculum.units.forEach((unit) => {
      const unitLessonsDone = unit.nodes.every((n) => doneSet.has(n.id));
      const unitUnlocked = progress.freeExplore || prevUnitLessonsDone;
      const pIds = unit.problem_ids || [];
      const pDone = pIds.filter((id) => solvedSet.has(id)).length;
      const lDone = unit.nodes.filter((n) => doneSet.has(n.id)).length;

      const block = document.createElement("div");
      block.className = "unit-block";
      block.innerHTML = `
        <div class="unit-header">
          <div>
            <span class="unit-badge">${unit.badge}</span>
            <h3 class="unit-title">Unit ${unit.index}｜${unit.title}</h3>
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
            onExit: () => switchView("path"),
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
              switchView("path");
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

  async function mountJudge() {
    await window.JudgeUI.mount(document.getElementById("view-judge"), {
      problemList: problems,
      healthInfo: health,
      getSolvedSet: () => new Set(progress.solvedProblems),
      onAc: (pid) => {
        if (!progress.solvedProblems.includes(pid)) {
          progress.solvedProblems.push(pid);
          addXp(80, `AC 征服 ${pid}！`);
        } else {
          toast(`再次 AC 通過 ${pid}！`);
        }
        updateHud(); persist();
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

  async function init() {
    document.querySelectorAll(".nav-btn").forEach((b) => { b.onclick = () => switchView(b.dataset.view); });
    document.getElementById("themeToggleBtn").onclick = () => { applyTheme(progress.theme === "dark" ? "light" : "dark"); persist(); };
    document.getElementById("modeToggleBtn").onclick = () => {
      progress.freeExplore = !progress.freeExplore;
      updateHud(); persist();
      if (currentView === "path") renderPath();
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
    applyTheme(progress.theme);
    updateHud();

    const [hRes, cRes, pRes] = await Promise.all([window.Bridge.getHealth(), window.Bridge.getCurriculum(), window.Bridge.getProblems()]);
    health = hRes;
    curriculum = cRes;
    problems = pRes.problems || [];
    problemsMap = new Map(problems.map((p) => [p.id, p]));

    const pill = document.getElementById("compilerPill");
    if (health.gpp_available && health.msvc_available) { pill.textContent = "g++ / MSVC"; pill.classList.remove("warn"); }
    else if (health.gpp_available) { pill.textContent = "g++ 就緒"; pill.classList.remove("warn"); }
    else if (health.msvc_available) { pill.textContent = "MSVC 就緒"; pill.classList.remove("warn"); }
    else { pill.textContent = "未偵測編譯器"; pill.classList.add("warn"); }

    renderPath();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
