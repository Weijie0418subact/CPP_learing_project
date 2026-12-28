// Amber C++ Learning Academy — Main App Controller (10 Units, 18 Lessons, 72 Problems).
(() => {
  const CODE_PREFIX = "cpplearn_code_";
  const LS_SIDEBAR_COLLAPSED = "amber_cpp_sidebar_collapsed";
  const LS_APPEARANCE = "amber_academy_appearance";
  const BACKUP_APP_ID = "cpp-learning-academy";

  const THEME_PRESETS = [
    { id: "amber-dark", name: "琥珀書房・深", mode: "dark", primary: "#d98a42", secondary: "#e8b86d", bg: "#16110e", side: "#130f0c", card: "#221b17" },
    { id: "amber-light", name: "琥珀書房・淺", mode: "light", primary: "#a45420", secondary: "#c98838", bg: "#f5ede0", side: "#ece1cf", card: "#fcf8f2" },
    { id: "obsidian-glass", name: "黑曜琉璃", mode: "dark", primary: "#7c8cff", secondary: "#38bdf8", bg: "#0c0e16", side: "#0e111b", card: "#161a28" },
    { id: "forest-study", name: "松林靜謐", mode: "dark", primary: "#4eba87", secondary: "#e0b35e", bg: "#0e1612", side: "#0c1310", card: "#15211b" },
    { id: "midnight-ocean", name: "午夜星海", mode: "dark", primary: "#4ea8de", secondary: "#45c4b0", bg: "#0c1420", side: "#0a111c", card: "#132032" },
    { id: "sakura-paper", name: "和紙晨霧", mode: "light", primary: "#c85a7c", secondary: "#d98b5f", bg: "#f8eff2", side: "#f1e3e8", card: "#fff9fb" }
  ];

  const PRIMARY_SWATCHES = ["#d98a42", "#e06c75", "#4eba87", "#4ea8de", "#7c8cff", "#c85a7c", "#e6b450", "#38b2ac"];
  const SECONDARY_SWATCHES = ["#e8b86d", "#f4a261", "#38bdf8", "#a78bfa", "#45c4b0", "#f28482", "#84cc16", "#f59e0b"];

  let appearance = {
    preset: "amber-dark",
    primary: "#d98a42",
    secondary: "#e8b86d",
    glass: "regular",
    motion: "on",
    darkEditorInLight: true
  };
  let activeSettingsTab = "appearance";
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
    ["topXpChip", "sidebarXp"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.remove("xp-pop");
      void el.offsetWidth;
      el.classList.add("xp-pop");
    });
    persist();
    if (label) toast(`+${amount} XP · ${label}`);
  }

  function hexToRgb(hex) {
    const clean = String(hex || "").replace("#", "").trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 217, g: 138, b: 66 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function shiftHex(hex, delta) {
    const { r, g, b } = hexToRgb(hex);
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
    const nr = clamp(r + delta), ng = clamp(g + delta), nb = clamp(b + delta);
    return "#" + [nr, ng, nb].map((x) => x.toString(16).padStart(2, "0")).join("");
  }

  function contrastFgForHex(hex) {
    const { r, g, b } = hexToRgb(hex);
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luma > 0.56 ? "#181310" : "#fcf8f2";
  }

  function loadAppearanceFromStorage() {
    try {
      const raw = localStorage.getItem(LS_APPEARANCE);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          const validPreset = THEME_PRESETS.find((p) => p.id === parsed.preset) || THEME_PRESETS[0];
          let glassMode = parsed.glass;
          if (glassMode === "medium") glassMode = "regular";
          if (glassMode === "high") glassMode = "clear";
          if (!["off", "regular", "clear"].includes(glassMode)) glassMode = "regular";
          appearance = {
            preset: validPreset.id,
            primary: /^#[0-9a-fA-F]{6}$/.test(parsed.primary || "") ? parsed.primary : validPreset.primary,
            secondary: /^#[0-9a-fA-F]{6}$/.test(parsed.secondary || "") ? parsed.secondary : validPreset.secondary,
            glass: glassMode,
            motion: parsed.motion === "reduced" ? "reduced" : "on",
            darkEditorInLight: parsed.darkEditorInLight !== false
          };
          return true;
        }
      }
    } catch {}
    return false;
  }

  function applyAppearance(save = true) {
    const presetObj = THEME_PRESETS.find((p) => p.id === appearance.preset) || THEME_PRESETS[0];
    const isLight = presetObj.mode === "light";
    const root = document.documentElement;
    root.setAttribute("data-theme", presetObj.mode);
    root.setAttribute("data-preset", presetObj.id);
    root.setAttribute("data-glass", appearance.glass || "regular");
    root.setAttribute("data-motion", appearance.motion === "reduced" ? "reduced" : "on");
    root.setAttribute("data-editor-theme", (isLight && !appearance.darkEditorInLight) ? "light" : "dark");

    const pRgb = hexToRgb(appearance.primary);
    const sRgb = hexToRgb(appearance.secondary);
    const pHover = shiftHex(appearance.primary, isLight ? -18 : 20);
    const codeFg = isLight ? shiftHex(appearance.primary, -16) : shiftHex(appearance.primary, 24);
    const blurPx = appearance.glass === "off" ? "0px" : (appearance.glass === "clear" ? "4px" : "18px");

    root.style.setProperty("--primary", appearance.primary);
    root.style.setProperty("--primary-hover", pHover);
    root.style.setProperty("--primary-fg", contrastFgForHex(appearance.primary));
    root.style.setProperty("--primary-soft", `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${isLight ? 0.13 : 0.17})`);
    root.style.setProperty("--primary-border", `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${isLight ? 0.40 : 0.46})`);
    root.style.setProperty("--primary-glow", `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${isLight ? 0.22 : 0.30})`);
    root.style.setProperty("--home-glow", `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, ${isLight ? 0.16 : 0.20})`);
    root.style.setProperty("--code-fg", codeFg);
    root.style.setProperty("--link", pHover);

    root.style.setProperty("--secondary", appearance.secondary);
    root.style.setProperty("--secondary-soft", `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${isLight ? 0.13 : 0.15})`);
    root.style.setProperty("--secondary-border", `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${isLight ? 0.38 : 0.42})`);
    root.style.setProperty("--secondary-glow", `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, ${isLight ? 0.18 : 0.24})`);
    root.style.setProperty("--glass-blur", blurPx);

    progress.theme = presetObj.mode;
    const themeIcon = document.getElementById("themeIcon");
    const themeLabel = document.getElementById("themeLabel");
    const themeBtn = document.getElementById("themeToggleBtn");
    if (themeIcon) themeIcon.textContent = isLight ? "🌙" : "☀️";
    if (themeLabel) themeLabel.textContent = isLight ? "深色模式" : "淺色模式";
    if (themeBtn) themeBtn.title = isLight ? "快速切換至深色主題" : "快速切換至淺色主題";

    window.Bridge.setTheme(presetObj.mode).catch(() => {});
    if (save) {
      try { localStorage.setItem(LS_APPEARANCE, JSON.stringify(appearance)); } catch {}
    }
    updateSettingsButtonState();
  }

  function applyTheme(theme) {
    const wantMode = theme === "light" ? "light" : "dark";
    const curPreset = THEME_PRESETS.find((p) => p.id === appearance.preset) || THEME_PRESETS[0];
    if (curPreset.mode !== wantMode) {
      const next = wantMode === "light" ? THEME_PRESETS.find((p) => p.id === "amber-light") : THEME_PRESETS.find((p) => p.id === "amber-dark");
      if (next) {
        appearance.preset = next.id;
        appearance.primary = next.primary;
        appearance.secondary = next.secondary;
      }
    }
    applyAppearance(true);
  }

  function pulseLensGlide(indEl) {
    if (!indEl || appearance.motion === "reduced") return;
    indEl.classList.add("gliding");
    clearTimeout(indEl._glideTimer);
    indEl._glideTimer = setTimeout(() => indEl.classList.remove("gliding"), 260);
  }

  function moveNavIndicator(instant = false) {
    const list = document.getElementById("navList");
    const ind = document.getElementById("navIndicator");
    if (!list || !ind) return;
    const activeBtn = list.querySelector(".nav-btn.active");
    if (!activeBtn) {
      ind.classList.remove("ready");
      return;
    }
    if (instant) ind.style.transition = "none";
    else pulseLensGlide(ind);
    ind.style.transform = `translateY(${activeBtn.offsetTop}px)`;
    ind.style.height = `${activeBtn.offsetHeight}px`;
    ind.classList.add("ready");
    if (instant) {
      void ind.offsetHeight;
      ind.style.transition = "";
    }
  }

  function moveSegIndicator(tabsEl, indEl, activeBtn, instant = false) {
    if (!tabsEl || !indEl || !activeBtn) return;
    if (instant) indEl.style.transition = "none";
    else pulseLensGlide(indEl);
    indEl.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    indEl.style.width = `${activeBtn.offsetWidth}px`;
    indEl.classList.add("ready");
    if (instant) {
      void indEl.offsetWidth;
      indEl.style.transition = "";
    }
  }

  function initRippleEngine() {
    const selector = ".btn, .nav-btn, .brand-home, .footer-toggle, .icon-btn, .boss-chip, .node-card, .quiz-opt, .word-tile, .settings-tab, .theme-card, .prob-item, .lab-tab, .console-tab, .ai-quick-chip, .pill-choice, .sidebar-toggle-btn, .lg-select-trigger, .lg-menu-opt";
    document.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || appearance.motion === "reduced") return;
      const target = e.target && e.target.closest ? e.target.closest(selector) : null;
      if (!target || target.disabled || target.classList.contains("locked")) return;
      if (target.closest(".editor-wrap") || target.closest(".viz-stage")) return;
      const rect = target.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const size = Math.max(rect.width, rect.height) * 0.9;
      const ripple = document.createElement("span");
      ripple.className = "ui-ripple";
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      target.appendChild(ripple);
      ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
      setTimeout(() => { if (ripple.parentNode) ripple.remove(); }, 600);
    }, { passive: true });

    // Liquid Glass dynamic specular cursor sheen (lightweight RAF-throttled)
    const sheenSelector = ".hero-banner, .unit-header, .node-card, .theme-card";
    let sheenRaf = 0;
    let lastEvt = null;
    document.addEventListener("pointermove", (e) => {
      if (appearance.motion === "reduced" || appearance.glass === "off") return;
      lastEvt = e;
      if (sheenRaf) return;
      sheenRaf = requestAnimationFrame(() => {
        sheenRaf = 0;
        const ev = lastEvt;
        if (!ev || !ev.target || !ev.target.closest) return;
        const card = ev.target.closest(sheenSelector);
        if (!card) return;
        const r = card.getBoundingClientRect();
        card.style.setProperty("--lg-x", `${Math.round(ev.clientX - r.left)}px`);
        card.style.setProperty("--lg-y", `${Math.round(ev.clientY - r.top)}px`);
      });
    }, { passive: true });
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
    requestAnimationFrame(() => moveNavIndicator(false));
    setTimeout(() => moveNavIndicator(false), 300);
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
    requestAnimationFrame(() => moveNavIndicator(false));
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
      const unitUnlocked = Boolean(unit.is_bonus) || progress.freeExplore || prevUnitLessonsDone;
      const pIds = unit.problem_ids || [];
      const pDone = pIds.filter((id) => solvedSet.has(id)).length;
      const lDone = unit.nodes.filter((n) => doneSet.has(n.id)).length;
      const displayIdx = typeof unit.index === "number" ? unit.index : ui;
      const unitLabel = unit.display_label || `Unit ${displayIdx}`;
      const progressText = pIds.length > 0
        ? `課程 ${lDone}/${unit.nodes.length} · 題目 ${pDone}/${pIds.length}`
        : `補充課程 ${lDone}/${unit.nodes.length}`;

      const block = document.createElement("div");
      block.className = "unit-block";
      block.innerHTML = `
        <div class="unit-header">
          <div>
            <span class="unit-badge">${unit.badge}</span>
            <h3 class="unit-title">${unitLabel}｜${unit.title}</h3>
            <p class="unit-sub">${unit.subtitle}</p>
          </div>
          <div class="unit-progress">${progressText}</div>
        </div>
        <div class="path-nodes"></div>
        ${pIds.length > 0 ? `<div class="boss-pack">
          <div class="boss-pack-head">
            <span>⚔ 本單元實戰題組（寫完上方課程即可挑戰！）</span>
            <span>${pDone} / ${pIds.length} AC</span>
          </div>
          <div class="boss-grid"></div>
        </div>` : ""}`;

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
      if (grid) {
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
      }

      if (!unit.is_bonus) prevUnitLessonsDone = unitLessonsDone;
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
      ["<iostream>", "cin >> x / cout << x", "EOF：while (cin >> x)；皆為 0 停：(a!=0||b!=0)；任一 0 停：(a!=0&&b!=0)；N 筆：while (N--)"],
      ["<cmath>", "ceil / floor / round / hypot / fabs / acos(-1)", "三角函式需角度轉弧度 deg * acos(-1) / 180.0；浮點判等用 fabs(x - y) < 1e-6"],
      ["<iomanip>", "fixed / setprecision / setw / setfill / hex", "小數固定位數、補零對齊；hex 為永久狀態，印十進位前切回 dec"],
      ["<string>", "getline / substr / find / insert / erase / front / back", "整行含空白用 getline；找不到回傳 string::npos；輪轉 (c-'A'+k)%26+'A'"],
      ["<cstring> / <cstdio>", "strlen / strcpy / cin.getline / printf / puts", "C 字串以 '\\0' 結尾（s[k]='\\0' 截斷）；跳脫字元 \\\\、\\\"、\\xHH；printf(\"%.0f\") 四捨五入"],
      ["<cctype>", "isalpha / isdigit / toupper / tolower", "字元判斷與大小寫轉換（建議傳 (unsigned char)c）"],
      ["<vector>", "push_back / pop_back / insert / erase / reserve / resize", "reserve 只改 capacity；resize 會改變 size（多退少補）"],
      ["<algorithm>", "sort / reverse / count / next_permutation / prev_permutation", "sort(v.begin(), v.end())；全排列必先 sort 再配 do-while + next_permutation（自動去重）"],
      ["<set>", "set<int> s; s.insert(x);", "自動由小到大排序且去除重複元素"],
      ["<map>", "map<string, int> mp; mp[k]++;", "統計字串/字元/撲克牌出現次數"],
      ["<bitset> / 進制", "bitset<8>(n) / val = val * B + d / n % B", "B 進轉 10 霍納法則；10 轉 B 短除法特判 0；4-bit 截斷 res & 15（有號 >=8 減 16）"],
      ["<sstream>", "stringstream ss(line); while (ss >> x)", "把一整行不定長數字拆成整數"],
      ["<fstream>", "ofstream fout(\"square.txt\");", "寫出檔案內容"],
      ["<cstdlib> / <typeinfo>", "srand(seed); rand() % (B-A+1) + A / sizeof / typeid(T).name()", "區間 [A,B] 亂數；機率模擬 rand()%100 < p；sizeof 查型別位元組"],
      ["參考與指標", "void f(int& a, int* b)", "傳參考直接改本尊；傳指標需傳位址 &x 並以 *b 存取"],
      ["雙指標", "int *l = a, *r = a + n - 1;", "while (l < r) swap(*l++, *r--); 原地反轉"],
      ["範圍 for（底層迭代器）", "for (char c : s) / for (char& c : s) / for (auto& [k, v] : mp)", "不加 & 為影本、加 & 直接改本尊；遍歷中不可 push_back / erase"],
      ["正向 / 反向迭代器", "begin()..end() / rbegin()..rend()", "end() 為超尾哨兵不可解參考 *end()；反向走訪一樣用 ++it；sort(v.rbegin(), v.rend()) 降冪"],
      ["迭代器能力分級", "vector/string 支援 it+k；set/map 僅支援 ++it/--it", "set/map 不可寫 it+1（改用 next(it)/prev(it)）；迴圈條件一律寫 it != c.end()；stack/queue 無迭代器"],
      ["安全刪除 & 查詢", "if (it != c.end()) ... / it = c.erase(it);", "find/lower_bound 必先判 != end()；迴圈內刪除寫 it = c.erase(it)，沒刪才 ++it"]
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
    document.getElementById("view-cheatsheet").innerHTML = `<div class="sheet-container"><h2 style="margin:0 0 12px">C++ 必備語法、迭代器與標準函式庫速查</h2>${getCheatSheetHtml()}</div>`;
  }

  function renderMistakes() {
    const host = document.getElementById("view-mistakes");
    if (!progress.mistakes.length) {
      host.innerHTML = `<div class="sheet-container"><div class="card" style="text-align:center;padding:48px">
        <div style="font-size:32px;margin-bottom:8px">🕯️</div>
        <h3 style="margin:0 0 6px">目前沒有任何錯題！</h3>
        <p style="color:var(--fg-dim);margin:0">在互動課程或實戰評測中的失誤都會自動收錄於此。</p>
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

  function updateSettingsButtonState() {
    const btn = document.getElementById("settingsBtn");
    const dot = document.getElementById("settingsUpdateDot");
    const presetObj = THEME_PRESETS.find((p) => p.id === appearance.preset) || THEME_PRESETS[0];
    const hasAiKey = Boolean(window.AiAssistant && window.AiAssistant.getApiKey && window.AiAssistant.getApiKey());
    const cloudTxt = cloudSyncBusy
      ? "雲端同步中…"
      : (cloudState && cloudState.configured ? `雲端已連線 (@${cloudState.username || "GitHub"})` : "雲端未連線");
    const aiTxt = hasAiKey ? "AI 已設定 Key" : "AI 未設定";
    if (btn) btn.title = `設定（主題：${presetObj.name}｜${aiTxt}｜${cloudTxt}）`;
    if (dot) dot.classList.toggle("hidden", !(appUpdateState && appUpdateState.hasUpdate));
  }

  function updateCloudButtonLabel() {
    updateSettingsButtonState();
    const lbl = document.getElementById("backupBtnLabel");
    if (!lbl) return;
    const hasIcon = Boolean(document.getElementById("backupIcon"));
    let text = "雲端同步／備份";
    if (cloudSyncBusy) text = "雲端同步中…";
    else if (cloudState && cloudState.configured) text = `雲端已連線 (@${cloudState.username || "GitHub"})`;
    lbl.textContent = hasIcon ? text : `☁️ ${text}`;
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

  function renderAppearanceTab(host) {
    const esc = window.CodeEditor.escHtml;
    const curPreset = THEME_PRESETS.find((p) => p.id === appearance.preset) || THEME_PRESETS[0];
    host.innerHTML = `
      <div class="settings-panel">
        <div class="spec-box" style="margin-top:0">
          <h4>🎨 主題風格選擇器（含毛玻璃層次）</h4>
          <div class="theme-grid">
            ${THEME_PRESETS.map((p) => `
              <button class="theme-card ${p.id === appearance.preset ? "active" : ""}" data-preset-pick="${esc(p.id)}">
                <div class="theme-preview" style="background:${p.bg}">
                  <div class="theme-preview-side" style="background:${p.side}">
                    <span style="background:${p.primary};width:82%"></span>
                    <span style="background:rgba(150,150,150,0.35);width:66%"></span>
                    <span style="background:rgba(150,150,150,0.25);width:54%"></span>
                  </div>
                  <div class="theme-preview-main">
                    <div class="theme-preview-bar" style="background:linear-gradient(90deg, ${p.primary}, ${p.secondary})"></div>
                    <div class="theme-preview-dots">
                      <span class="theme-preview-dot" style="background:${p.primary}"></span>
                      <span class="theme-preview-dot" style="background:${p.secondary}"></span>
                      <span class="theme-preview-dot" style="background:${p.card};border:1px solid rgba(150,150,150,0.35)"></span>
                    </div>
                  </div>
                </div>
                <div class="theme-card-foot">
                  <span class="theme-card-name">${esc(p.name)}</span>
                  <span class="theme-card-mode">${p.mode === "light" ? "淺色" : "深色"}</span>
                </div>
              </button>
            `).join("")}
          </div>
        </div>

        <div class="spec-box">
          <h4>✨ 自訂主色調與副色調（即時預覽）</h4>
          <div class="accent-grid">
            <div class="accent-card">
              <div class="accent-head">
                <span class="accent-title">主色調 Primary</span>
                <span class="accent-hex-pill" id="primaryHexPill">${esc(appearance.primary.toUpperCase())}</span>
              </div>
              <div class="swatch-row">
                ${PRIMARY_SWATCHES.map((c) => `<button class="swatch-btn ${appearance.primary.toLowerCase() === c ? "active" : ""}" data-primary-swatch="${c}" style="background:${c}" title="${c}"></button>`).join("")}
                <label class="color-wheel-wrap" title="自訂任意主色調">
                  <input type="color" id="primaryColorWheel" class="color-wheel-input" value="${esc(appearance.primary)}" />
                  <span>自選</span>
                </label>
              </div>
            </div>

            <div class="accent-card">
              <div class="accent-head">
                <span class="accent-title">副色調 Secondary</span>
                <span class="accent-hex-pill" id="secondaryHexPill">${esc(appearance.secondary.toUpperCase())}</span>
              </div>
              <div class="swatch-row">
                ${SECONDARY_SWATCHES.map((c) => `<button class="swatch-btn ${appearance.secondary.toLowerCase() === c ? "active" : ""}" data-secondary-swatch="${c}" style="background:${c}" title="${c}"></button>`).join("")}
                <label class="color-wheel-wrap" title="自訂任意副色調">
                  <input type="color" id="secondaryColorWheel" class="color-wheel-input" value="${esc(appearance.secondary)}" />
                  <span>自選</span>
                </label>
              </div>
            </div>
          </div>
          <div class="toolbar-group mt-sm" style="justify-content:flex-end">
            <button class="btn btn-ghost btn-sm" id="resetAccentBtn">↩ 還原「${esc(curPreset.name)}」預設雙色</button>
          </div>
        </div>

        <div class="spec-box">
          <h4>🫧 Liquid Glass 液態玻璃、程式碼編輯器與動效</h4>
          <div class="pref-row">
            <div>
              <div style="font-weight:700;font-size:13px">液態玻璃材質（Liquid Glass Material）</div>
              <div class="tiny" style="color:var(--fg-dim)">柔霧 Regular 兼具閱讀對比與鏡面高光；澄澈 Clear 呈現低霧度水晶折射質感</div>
            </div>
            <div class="pill-choice-group">
              <button class="pill-choice ${appearance.glass === "off" ? "active" : ""}" data-glass-opt="off">關閉</button>
              <button class="pill-choice ${appearance.glass === "regular" ? "active" : ""}" data-glass-opt="regular">柔霧 Regular</button>
              <button class="pill-choice ${appearance.glass === "clear" ? "active" : ""}" data-glass-opt="clear">澄澈 Clear</button>
            </div>
          </div>
          <div class="pref-row" style="border-top:1px solid var(--border);padding-top:10px;margin-top:4px">
            <div>
              <div style="font-weight:700;font-size:13px">淺色模式維持深色程式碼編輯器</div>
              <div class="tiny" style="color:var(--fg-dim)">開啟後（預設），切換至淺色主題時寫程式區與程式碼區塊仍維持護眼深色語法配色</div>
            </div>
            <button type="button" role="switch" id="darkEditorSwitch" class="lg-switch" aria-checked="${appearance.darkEditorInLight ? "true" : "false"}" title="切換淺色模式下是否維持深色程式碼編輯器">
              <span class="lg-switch-thumb"></span>
            </button>
          </div>
          <div class="pref-row" style="border-top:1px solid var(--border);padding-top:10px;margin-top:4px">
            <div>
              <div style="font-weight:700;font-size:13px">微互動動畫、透鏡滑動與動態反光</div>
              <div class="tiny" style="color:var(--fg-dim)">包含按鈕水波紋、透鏡膠囊跳動、游標玻璃高光、卡片進場與 XP 跳動</div>
            </div>
            <button type="button" role="switch" id="motionSwitch" class="lg-switch" aria-checked="${appearance.motion !== "reduced" ? "true" : "false"}" title="切換完整動效或精簡動效">
              <span class="lg-switch-thumb"></span>
            </button>
          </div>
        </div>
      </div>`;

    host.querySelectorAll("[data-preset-pick]").forEach((btn) => {
      btn.onclick = () => {
        const picked = THEME_PRESETS.find((p) => p.id === btn.dataset.presetPick);
        if (!picked) return;
        appearance.preset = picked.id;
        appearance.primary = picked.primary;
        appearance.secondary = picked.secondary;
        applyAppearance(true);
        persist();
        renderAppearanceTab(host);
      };
    });

    const syncAccentUi = () => {
      const pp = host.querySelector("#primaryHexPill");
      const sp = host.querySelector("#secondaryHexPill");
      const pw = host.querySelector("#primaryColorWheel");
      const sw = host.querySelector("#secondaryColorWheel");
      if (pp) pp.textContent = appearance.primary.toUpperCase();
      if (sp) sp.textContent = appearance.secondary.toUpperCase();
      if (pw && pw.value.toLowerCase() !== appearance.primary.toLowerCase()) pw.value = appearance.primary;
      if (sw && sw.value.toLowerCase() !== appearance.secondary.toLowerCase()) sw.value = appearance.secondary;
      host.querySelectorAll("[data-primary-swatch]").forEach((b) => {
        b.classList.toggle("active", b.dataset.primarySwatch.toLowerCase() === appearance.primary.toLowerCase());
      });
      host.querySelectorAll("[data-secondary-swatch]").forEach((b) => {
        b.classList.toggle("active", b.dataset.secondarySwatch.toLowerCase() === appearance.secondary.toLowerCase());
      });
    };

    host.querySelectorAll("[data-primary-swatch]").forEach((btn) => {
      btn.onclick = () => {
        appearance.primary = btn.dataset.primarySwatch;
        applyAppearance(true);
        syncAccentUi();
      };
    });
    host.querySelectorAll("[data-secondary-swatch]").forEach((btn) => {
      btn.onclick = () => {
        appearance.secondary = btn.dataset.secondarySwatch;
        applyAppearance(true);
        syncAccentUi();
      };
    });
    const pw = host.querySelector("#primaryColorWheel");
    if (pw) pw.oninput = () => { appearance.primary = pw.value; applyAppearance(true); syncAccentUi(); };
    const sw = host.querySelector("#secondaryColorWheel");
    if (sw) sw.oninput = () => { appearance.secondary = sw.value; applyAppearance(true); syncAccentUi(); };

    const resetBtn = host.querySelector("#resetAccentBtn");
    if (resetBtn) {
      resetBtn.onclick = () => {
        const p = THEME_PRESETS.find((x) => x.id === appearance.preset) || THEME_PRESETS[0];
        appearance.primary = p.primary;
        appearance.secondary = p.secondary;
        applyAppearance(true);
        syncAccentUi();
        toast(`已還原「${p.name}」預設配色`);
      };
    }

    host.querySelectorAll("[data-glass-opt]").forEach((btn) => {
      btn.onclick = () => {
        appearance.glass = btn.dataset.glassOpt;
        applyAppearance(true);
        host.querySelectorAll("[data-glass-opt]").forEach((x) => x.classList.toggle("active", x === btn));
      };
    });
    const darkEdSw = host.querySelector("#darkEditorSwitch");
    if (darkEdSw) {
      darkEdSw.onclick = () => {
        appearance.darkEditorInLight = !appearance.darkEditorInLight;
        darkEdSw.setAttribute("aria-checked", appearance.darkEditorInLight ? "true" : "false");
        applyAppearance(true);
      };
    }
    const motionSw = host.querySelector("#motionSwitch");
    if (motionSw) {
      motionSw.onclick = () => {
        appearance.motion = appearance.motion === "reduced" ? "on" : "reduced";
        motionSw.setAttribute("aria-checked", appearance.motion !== "reduced" ? "true" : "false");
        applyAppearance(true);
      };
    }
  }

  async function renderSyncTab(host) {
    await Promise.all([refreshCloudStatus(), refreshContentStatus()]);
    const codes = collectAllSavedCodes();
    const codeCount = Object.keys(codes).length;
    const esc = window.CodeEditor.escHtml;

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

    host.innerHTML = `<div class="settings-panel">
      <div class="spec-box" style="margin-top:0">
        <h4>目前本機紀錄摘要</h4>
        <div>已完成課程：<strong>${(progress.completedNodes || []).length}</strong> 堂｜已 AC 題目：<strong>${(progress.solvedProblems || []).length}</strong> 題｜已儲存程式碼：<strong>${codeCount}</strong> 份｜XP：<strong>${progress.xp}</strong></div>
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
      </div>
    </div>`;

    const setCloudMsg = (html) => {
      const el = host.querySelector("#cloudStatusMsg");
      if (el) el.innerHTML = html;
    };

    if (cloudState.configured) {
      const gistLink = host.querySelector("#cloudOpenGistLink");
      if (gistLink) gistLink.onclick = (e) => { e.preventDefault(); window.Bridge.openUrl(cloudState.gistUrl); };
      host.querySelector("#cloudSyncBothBtn").onclick = async () => {
        setCloudMsg("⏳ 正在雙向同步中（拉取合併 → 上傳）…");
        try {
          const r = await syncCloudNow({ silent: false, direction: "both" });
          await renderSyncTab(host);
          setTimeout(() => setCloudMsg(`✔ ${esc(r?.summary || "雙向同步完成！")}`), 30);
        } catch (err) { setCloudMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`); }
      };
      host.querySelector("#cloudPullOnlyBtn").onclick = async () => {
        setCloudMsg("⏳ 正在從雲端拉取並合併…");
        try {
          const r = await syncCloudNow({ silent: false, direction: "pull" });
          await renderSyncTab(host);
          setTimeout(() => setCloudMsg(`✔ ${esc(r?.summary || "拉取完成！")}`), 30);
        } catch (err) { setCloudMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`); }
      };
      host.querySelector("#cloudPushOnlyBtn").onclick = async () => {
        setCloudMsg("⏳ 正在上傳本機紀錄至雲端…");
        try {
          const r = await syncCloudNow({ silent: false, direction: "push" });
          await renderSyncTab(host);
          setTimeout(() => setCloudMsg(`✔ ${esc(r?.summary || "上傳完成！")}`), 30);
        } catch (err) { setCloudMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`); }
      };
      host.querySelector("#cloudAutoSyncChk").onchange = async (e) => {
        try {
          cloudState = await window.Bridge.saveCloudConfig({ autoSync: Boolean(e.target.checked) });
          updateCloudButtonLabel();
          setCloudMsg(cloudState.autoSync ? "✔ 已啟用自動雲端同步" : "已關閉自動同步（仍可隨時手動同步）");
        } catch (err) { setCloudMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`); }
      };
      host.querySelector("#cloudDisconnectBtn").onclick = async () => {
        cloudState = await window.Bridge.disconnectCloud();
        updateCloudButtonLabel();
        toast("已中斷 GitHub 雲端連線（本機進度與雲端 Gist 均保留）");
        await renderSyncTab(host);
      };
    } else {
      host.querySelector("#cloudOpenTokenPageBtn").onclick = () => window.Bridge.openUrl(GH_TOKEN_URL);
      host.querySelector("#cloudConnectBtn").onclick = async () => {
        const tk = (host.querySelector("#cloudTokenInput").value || "").trim();
        if (!tk) { setCloudMsg(`<span style="color:var(--error)">請先貼上 GitHub Personal Access Token！</span>`); return; }
        setCloudMsg("⏳ 正在驗證 Token 並尋找雲端私密備份…");
        try {
          cloudState = await window.Bridge.saveCloudConfig({ token: tk, autoSync: true });
          updateCloudButtonLabel();
          setCloudMsg(`✔ 驗證成功（@${esc(cloudState.username)}），正在執行首次雙向同步…`);
          await syncCloudNow({ silent: false, direction: "both" });
          await renderSyncTab(host);
        } catch (err) {
          setCloudMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`);
        }
      };
    }

    const setAppUpdMsg = (html) => {
      const el = host.querySelector("#appUpdateMsg");
      if (el) el.innerHTML = html;
    };
    const appCheckBtn = host.querySelector("#appCheckUpdateBtn");
    if (appCheckBtn) {
      appCheckBtn.onclick = async () => {
        setAppUpdMsg("⏳ 正在查詢 GitHub Releases 最新版本…");
        try {
          appUpdateState = await window.Bridge.checkAppUpdate();
          updateSettingsButtonState();
          await renderSyncTab(host);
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
    const appInstallBtn = host.querySelector("#appInstallUpdateBtn");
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
    const appOpenRelBtn = host.querySelector("#appOpenReleaseBtn");
    if (appOpenRelBtn && appUpdateState?.releaseUrl) {
      appOpenRelBtn.onclick = () => window.Bridge.openUrl(appUpdateState.releaseUrl);
    }

    const setContentMsg = (html) => {
      const el = host.querySelector("#contentUpdateMsg");
      if (el) el.innerHTML = html;
    };
    const checkBtn = host.querySelector("#contentCheckBtn");
    if (checkBtn) {
      checkBtn.onclick = async () => {
        setContentMsg("⏳ 正在檢查 GitHub 遠端題庫與課程更新…");
        const r = await checkContentUpdateNow({ silent: false, force: true });
        await renderSyncTab(host);
        if (r) {
          const msgHtml = r.offline
            ? `<span style="color:var(--error)">⚠️ ${esc(r.message || r.error || "無法連線")}</span>`
            : `✔ ${esc(r.message || "檢查完成")}`;
          setTimeout(() => setContentMsg(msgHtml), 30);
        }
      };
    }
    const resetBtn = host.querySelector("#contentResetBtn");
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
          await renderSyncTab(host);
        } catch (err) {
          setContentMsg(`<span style="color:var(--error)">✖ ${esc(err.message)}</span>`);
        }
      };
    }

    host.querySelector("#bkExportBtn").onclick = async () => {
      const data = buildBackupObject();
      persist();
      const dateStr = todayKey();
      const filename = `amber-cpp-backup-${dateStr}.json`;
      const res = await window.Bridge.exportBackup(filename, JSON.stringify(data, null, 2));
      const st = host.querySelector("#bkExportStatus");
      if (res && res.saved) {
        st.innerHTML = `✔ 已匯出完整紀錄（含 ${Object.keys(data.savedCodes).length} 份程式碼）至：<code class="inline-code">${esc(res.path || filename)}</code>`;
        toast("已匯出完整備份檔！");
      } else if (res && res.cancelled) {
        st.textContent = "已取消匯出。";
      }
    };
    host.querySelector("#bkCopyBtn").onclick = async () => {
      const txt = JSON.stringify(buildBackupObject());
      try {
        await navigator.clipboard.writeText(txt);
        host.querySelector("#bkExportStatus").textContent = "✔ 已複製備份 JSON 至剪貼簿！";
        toast("已複製備份 JSON！");
      } catch {
        host.querySelector("#bkPasteArea").value = txt;
        host.querySelector("#bkExportStatus").textContent = "無法直接寫入剪貼簿，已填入下方文字框供手動複製。";
      }
    };
    const getMode = () => (host.querySelector('input[name="bkMode"]:checked')?.value || "merge");
    const runImportText = (text) => {
      const st = host.querySelector("#bkImportStatus");
      try {
        const obj = JSON.parse(text);
        applyImportedBackup(obj, getMode());
        st.innerHTML = `✔ 還原成功！目前 AC <strong>${progress.solvedProblems.length}</strong> 題、程式碼 <strong>${Object.keys(progress.savedCodes || {}).length}</strong> 份。`;
        toast("學習紀錄與程式碼已還原！");
      } catch (err) {
        st.innerHTML = `<span style="color:var(--error)">匯入失敗：${esc(err.message)}</span>`;
      }
    };
    host.querySelector("#bkFileInput").addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const text = await f.text();
      runImportText(text);
    });
    host.querySelector("#bkImportPasteBtn").onclick = () => {
      const txt = host.querySelector("#bkPasteArea").value.trim();
      if (!txt) { host.querySelector("#bkImportStatus").textContent = "請先貼上 JSON 或選擇 .json 檔案！"; return; }
      runImportText(txt);
    };
  }

  async function openSettingsModal(initialTab = "", bannerNote = "") {
    const tab = ["appearance", "ai", "sync"].includes(initialTab) ? initialTab : (activeSettingsTab || "appearance");
    activeSettingsTab = tab;
    const backdrop = document.getElementById("modalBackdrop");
    const titleEl = document.getElementById("modalTitle");
    const bodyEl = document.getElementById("modalBody");
    if (!backdrop || !titleEl || !bodyEl) return;

    titleEl.textContent = "⚙️ Amber Academy 設定";
    bodyEl.innerHTML = `
      <div class="settings-tabs-wrap">
        <div class="settings-tabs" id="settingsTabs">
          <div class="seg-indicator" id="settingsSegInd" aria-hidden="true"></div>
          <button class="settings-tab ${tab === "appearance" ? "active" : ""}" data-stab="appearance">🎨 外觀與主題</button>
          <button class="settings-tab ${tab === "ai" ? "active" : ""}" data-stab="ai">🤖 AI 助教</button>
          <button class="settings-tab ${tab === "sync" ? "active" : ""}" data-stab="sync">☁️ 同步與更新${appUpdateState && appUpdateState.hasUpdate ? `<span class="settings-dot" style="margin-left:3px"></span>` : ""}</button>
        </div>
      </div>
      <div id="settingsPanelHost"></div>`;
    backdrop.classList.remove("hidden");

    const tabsEl = document.getElementById("settingsTabs");
    const indEl = document.getElementById("settingsSegInd");
    const panelHost = document.getElementById("settingsPanelHost");

    const switchSettingsTab = async (nextTab, note = "", instant = false) => {
      activeSettingsTab = nextTab;
      tabsEl.querySelectorAll(".settings-tab").forEach((b) => b.classList.toggle("active", b.dataset.stab === nextTab));
      const activeBtn = tabsEl.querySelector(".settings-tab.active");
      requestAnimationFrame(() => moveSegIndicator(tabsEl, indEl, activeBtn, instant));
      if (nextTab === "appearance") {
        renderAppearanceTab(panelHost);
      } else if (nextTab === "ai") {
        panelHost.innerHTML = `<div class="settings-panel" id="aiSettingsTabWrap"></div>`;
        if (window.AiAssistant && window.AiAssistant.renderSettingsInto) {
          window.AiAssistant.renderSettingsInto(panelHost.querySelector("#aiSettingsTabWrap"), note);
        }
      } else {
        panelHost.innerHTML = `<div class="tiny" style="padding:20px;text-align:center;color:var(--fg-dim)">⏳ 載入雲端與更新狀態中…</div>`;
        await renderSyncTab(panelHost);
      }
    };

    tabsEl.querySelectorAll(".settings-tab").forEach((b) => {
      b.onclick = () => switchSettingsTab(b.dataset.stab, "", false);
    });
    await switchSettingsTab(tab, bannerNote, true);
  }

  // Universal Liquid Glass Dropdown Menu Enhancer (replaces OS native <select> popups)
  const LiquidSelect = (() => {
    const enhanced = new WeakMap();
    const nativeValueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
    let openPopup = null;
    let openTrigger = null;
    let openCleanup = null;

    function closeMenu(refocus = false) {
      if (openPopup && openPopup.parentNode) openPopup.remove();
      if (openTrigger) {
        openTrigger.setAttribute("aria-expanded", "false");
        if (refocus) openTrigger.focus();
      }
      if (openCleanup) { openCleanup(); openCleanup = null; }
      openPopup = null;
      openTrigger = null;
    }

    function syncTriggerLabel(sel) {
      const rec = enhanced.get(sel);
      if (!rec) return;
      const opt = sel.options[sel.selectedIndex] || sel.options[0];
      const txt = opt ? opt.textContent.trim() : "";
      rec.textEl.textContent = txt || "請選擇…";
      rec.trigger.title = sel.title || txt;
      rec.trigger.disabled = Boolean(sel.disabled);
    }

    function openMenuFor(sel) {
      const rec = enhanced.get(sel);
      if (!rec || sel.disabled) return;
      if (openTrigger === rec.trigger) {
        closeMenu(false);
        return;
      }
      closeMenu(false);

      const popup = document.createElement("div");
      popup.className = "lg-menu-popup";
      popup.setAttribute("role", "listbox");

      const list = document.createElement("div");
      list.className = "lg-menu-list";

      const hl = document.createElement("div");
      hl.className = "lg-menu-hl";
      list.appendChild(hl);

      const moveHl = (btn) => {
        if (!btn) { hl.classList.remove("visible"); return; }
        hl.style.transform = `translateY(${btn.offsetTop}px)`;
        hl.style.height = `${btn.offsetHeight}px`;
        hl.classList.add("visible");
      };

      const opts = Array.from(sel.options);
      let focusIdx = Math.max(0, sel.selectedIndex);
      const optBtns = [];

      opts.forEach((o, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `lg-menu-opt${idx === sel.selectedIndex ? " selected" : ""}`;
        b.setAttribute("role", "option");
        b.setAttribute("aria-selected", idx === sel.selectedIndex ? "true" : "false");
        b.disabled = Boolean(o.disabled);

        const chk = document.createElement("span");
        chk.className = "lg-menu-check";
        chk.textContent = idx === sel.selectedIndex ? "✓" : "";

        const lbl = document.createElement("span");
        lbl.className = "lg-menu-opt-label";
        lbl.textContent = o.textContent;

        b.appendChild(chk);
        b.appendChild(lbl);
        b.addEventListener("pointerenter", () => { focusIdx = idx; moveHl(b); });
        b.onclick = () => {
          const changed = sel.value !== o.value;
          sel.value = o.value;
          syncTriggerLabel(sel);
          closeMenu(true);
          if (changed) {
            sel.dispatchEvent(new Event("input", { bubbles: true }));
            sel.dispatchEvent(new Event("change", { bubbles: true }));
          }
        };
        list.appendChild(b);
        optBtns.push(b);
      });

      list.addEventListener("pointerleave", () => {
        const selBtn = optBtns[sel.selectedIndex];
        if (selBtn) moveHl(selBtn);
        else hl.classList.remove("visible");
      });

      popup.appendChild(list);
      document.body.appendChild(popup);

      // Position smartly inside viewport using unscaled offsetWidth/offsetHeight (flip upward if near bottom)
      const tr = rec.trigger.getBoundingClientRect();
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vh = document.documentElement.clientHeight || window.innerHeight;
      const minW = Math.min(Math.max(tr.width, 196), vw - 24);
      popup.style.minWidth = `${Math.round(minW)}px`;
      popup.style.maxWidth = `${Math.min(540, vw - 24)}px`;

      const spaceBelow = vh - tr.bottom - 12;
      const spaceAbove = tr.top - 12;
      const popH = popup.offsetHeight;
      const openUp = spaceBelow < Math.min(popH, 260) && spaceAbove > spaceBelow;
      const availH = Math.max(120, Math.min(320, (openUp ? spaceAbove : spaceBelow) - 14));
      list.style.maxHeight = `${Math.round(availH)}px`;

      const finalW = popup.offsetWidth;
      const finalH = popup.offsetHeight;
      let left = tr.left;
      if (left + finalW > vw - 12) left = Math.max(12, vw - finalW - 12);
      const top = openUp
        ? Math.max(12, tr.top - finalH - 6)
        : Math.min(vh - finalH - 12, tr.bottom + 6);

      popup.style.left = `${Math.round(left)}px`;
      popup.style.top = `${Math.round(top)}px`;
      if (openUp) popup.classList.add("open-up");

      rec.trigger.setAttribute("aria-expanded", "true");
      openPopup = popup;
      openTrigger = rec.trigger;

      requestAnimationFrame(() => {
        const activeBtn = optBtns[focusIdx];
        if (activeBtn) {
          activeBtn.scrollIntoView({ block: "nearest" });
          moveHl(activeBtn);
        }
      });

      const onDocDown = (ev) => {
        if (popup.contains(ev.target) || rec.trigger.contains(ev.target)) return;
        closeMenu(false);
      };
      const onKey = (ev) => {
        if (ev.key === "Escape") { ev.preventDefault(); closeMenu(true); return; }
        if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
          ev.preventDefault();
          const dir = ev.key === "ArrowDown" ? 1 : -1;
          focusIdx = (focusIdx + dir + optBtns.length) % optBtns.length;
          const b = optBtns[focusIdx];
          if (b) { b.scrollIntoView({ block: "nearest" }); moveHl(b); }
        } else if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          const b = optBtns[focusIdx];
          if (b) b.click();
        }
      };
      const onScrollOrResize = (ev) => {
        if (ev.type === "scroll" && popup.contains(ev.target)) return;
        closeMenu(false);
      };

      document.addEventListener("pointerdown", onDocDown, true);
      document.addEventListener("keydown", onKey, true);
      window.addEventListener("resize", onScrollOrResize);
      window.addEventListener("scroll", onScrollOrResize, true);
      openCleanup = () => {
        document.removeEventListener("pointerdown", onDocDown, true);
        document.removeEventListener("keydown", onKey, true);
        window.removeEventListener("resize", onScrollOrResize);
        window.removeEventListener("scroll", onScrollOrResize, true);
      };
    }

    function enhanceOne(sel) {
      if (!sel || sel.tagName !== "SELECT" || enhanced.has(sel) || sel.dataset.nativeSelect === "1") return;
      if (!sel.parentNode) return;

      const wrap = document.createElement("span");
      wrap.className = "lg-select-wrap";
      if (sel.classList.contains("unit-select")) wrap.classList.add("lg-select-block");
      if (sel.classList.contains("ai-model-select")) wrap.classList.add("lg-select-compact");

      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "lg-select-trigger";
      trigger.setAttribute("aria-haspopup", "listbox");
      trigger.setAttribute("aria-expanded", "false");

      const textEl = document.createElement("span");
      textEl.className = "lg-select-text";
      const chev = document.createElement("span");
      chev.className = "lg-select-chevron";
      chev.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;
      trigger.appendChild(textEl);
      trigger.appendChild(chev);

      sel.parentNode.insertBefore(wrap, sel);
      wrap.appendChild(sel);
      wrap.appendChild(trigger);
      sel.classList.add("lg-native-select");
      sel.tabIndex = -1;

      enhanced.set(sel, { wrap, trigger, textEl });

      if (nativeValueDesc && nativeValueDesc.set && nativeValueDesc.get) {
        try {
          Object.defineProperty(sel, "value", {
            configurable: true,
            get() { return nativeValueDesc.get.call(this); },
            set(v) {
              nativeValueDesc.set.call(this, v);
              syncTriggerLabel(this);
            }
          });
        } catch {}
      }

      sel.addEventListener("change", () => syncTriggerLabel(sel));
      trigger.onclick = (e) => { e.preventDefault(); openMenuFor(sel); };

      if (typeof MutationObserver !== "undefined") {
        const optObs = new MutationObserver(() => syncTriggerLabel(sel));
        optObs.observe(sel, { childList: true, subtree: true, characterData: true, attributes: true });
      }
      syncTriggerLabel(sel);
    }

    function enhanceAll(root = document) {
      if (!root || !root.querySelectorAll) return;
      if (root.tagName === "SELECT") enhanceOne(root);
      root.querySelectorAll("select").forEach(enhanceOne);
    }

    function init() {
      enhanceAll(document);
      if (typeof MutationObserver !== "undefined") {
        const obs = new MutationObserver((muts) => {
          for (const m of muts) {
            for (const n of m.addedNodes) {
              if (n && n.nodeType === 1) enhanceAll(n);
            }
          }
        });
        obs.observe(document.body, { childList: true, subtree: true });
      }
    }

    return { init, enhanceAll, closeMenu };
  })();

  window.AppSettings = {
    open: openSettingsModal,
    refreshSidebarBadge: updateSettingsButtonState
  };

  async function init() {
    initRippleEngine();
    LiquidSelect.init();
    const hadStoredAppearance = loadAppearanceFromStorage();
    document.querySelectorAll(".nav-btn").forEach((b) => { b.onclick = () => switchView(b.dataset.view); });
    const brandHomeBtn = document.getElementById("brandHomeBtn");
    if (brandHomeBtn) {
      brandHomeBtn.onclick = () => switchView("path");
    }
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
    window.addEventListener("resize", () => moveNavIndicator(true));
    document.getElementById("themeToggleBtn").onclick = () => { applyTheme(progress.theme === "dark" ? "light" : "dark"); persist(); };
    const settingsBtn = document.getElementById("settingsBtn");
    if (settingsBtn) settingsBtn.onclick = () => openSettingsModal(appUpdateState && appUpdateState.hasUpdate ? "sync" : "appearance");
    const legacyBackupBtn = document.getElementById("backupBtn");
    if (legacyBackupBtn) legacyBackupBtn.onclick = () => openSettingsModal("sync");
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
    if (hadStoredAppearance) applyAppearance(false);
    else applyTheme(progress.theme);
    updateHud();
    requestAnimationFrame(() => moveNavIndicator(true));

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
    updateSettingsButtonState();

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
        updateSettingsButtonState();
        if (st.hasUpdate) {
          toast(`🚀 發現新版主程式 ${st.latestVersion}，可至左下角「⚙️ 設定 → 同步與更新」一鍵更新並重啟！`);
        }
      }
    }).catch(() => {});
  }

  document.addEventListener("DOMContentLoaded", init);
})();
