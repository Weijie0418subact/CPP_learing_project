// 10 Interactive Step-by-Step Visualizers tailored for the 72 C++ Learning Problems.
window.Visualizers = (() => {
  const META = [
    { key: "cppTypesViz", title: "型別溢位與歐幾里得商餘", tag: "Unit 0" },
    { key: "loopFactorViz", title: "除盡因數 while (n%d==0)", tag: "Unit 1" },
    { key: "formatPreviewViz", title: "<iomanip> 格式化預覽", tag: "Unit 2" },
    { key: "bitsetViz", title: "8-bit 二進位 bitset", tag: "Unit 2" },
    { key: "arrayIndexViz", title: "0-based 字串與 ASCII", tag: "Unit 3" },
    { key: "stringOpsViz", title: "HTML 標籤過濾 / 回文", tag: "Unit 3" },
    { key: "passByRefViz", title: "傳值 vs 傳參考 & vs 指標 *", tag: "Unit 5" },
    { key: "vectorOpsViz", title: "vector 增刪改查操作", tag: "Unit 6" },
    { key: "vectorCapViz", title: "size vs capacity (2×/1.5×)", tag: "Unit 7" },
    { key: "ptrTraverseViz", title: "指標走訪與雙指標反轉", tag: "Unit 8" },
    { key: "bigIntAddViz", title: "高精度字串直式進位加法", tag: "Unit 10" },
    { key: "cantorPermViz", title: "Cantor 展開階乘進位排列", tag: "Unit 11" }
  ];

  function el(tag, cls = "", text = "") {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== "") e.textContent = text;
    return e;
  }

  function makePlayer(container, { controlsHtml = "", buildSteps, renderStep }) {
    container.innerHTML = "";
    const box = el("div", "viz-box");
    const ctrl = el("div", "viz-controls");
    ctrl.innerHTML = controlsHtml;
    const btnReset = el("button", "btn btn-sm btn-ghost", "⟲ 重置");
    const btnPrev = el("button", "btn btn-sm btn-ghost", "◀ 上一步");
    const btnPlay = el("button", "btn btn-sm btn-primary", "▶ 播放");
    const btnNext = el("button", "btn btn-sm btn-ghost", "下一步 ▶");
    const info = el("span", "pill muted", "0 / 0");
    ctrl.append(btnReset, btnPrev, btnPlay, btnNext, info);
    const stage = el("div", "viz-stage");
    const caption = el("div", "viz-caption");
    box.append(ctrl, stage, caption);
    container.appendChild(box);

    let steps = [], idx = 0, timer = null;
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } btnPlay.textContent = "▶ 播放"; };
    const draw = () => {
      if (!steps.length) return;
      idx = Math.max(0, Math.min(idx, steps.length - 1));
      info.textContent = `${idx + 1} / ${steps.length}`;
      renderStep(steps[idx], stage, caption);
      btnPrev.disabled = idx === 0;
      btnNext.disabled = idx === steps.length - 1;
    };
    const rebuild = () => { stop(); steps = buildSteps(ctrl) || []; idx = 0; draw(); };
    btnReset.onclick = () => { stop(); idx = 0; draw(); };
    btnPrev.onclick = () => { stop(); idx--; draw(); };
    btnNext.onclick = () => { stop(); idx++; draw(); };
    btnPlay.onclick = () => {
      if (timer) return stop();
      if (idx >= steps.length - 1) idx = 0;
      btnPlay.textContent = "⏸ 暫停";
      timer = setInterval(() => { if (idx >= steps.length - 1) return stop(); idx++; draw(); }, 850);
    };
    ctrl.querySelectorAll("[data-rebuild]").forEach((i) => i.addEventListener("change", rebuild));
    rebuild();
    return { destroy: stop };
  }

  // 1. int vs long long + C++ truncated vs Euclidean modulo
  function cppTypesViz(container) {
    container.innerHTML = "";
    const box = el("div", "viz-box");
    const ctrl = el("div", "viz-controls");
    ctrl.innerHTML = `
      <label class="mono">a=<input id="tvA" type="number" class="text-input" value="-7" style="width:95px"/></label>
      <label class="mono">b=<input id="tvB" type="number" class="text-input" value="3" style="width:85px"/></label>
      <button class="btn btn-sm btn-ghost" id="tvOv">溢位範例</button>
      <button class="btn btn-sm btn-ghost" id="tvMod">負餘數範例 (-7,3)</button>`;
    const stage = el("div", "viz-stage");
    const caption = el("div", "viz-caption");
    box.append(ctrl, stage, caption);
    container.appendChild(box);

    function update() {
      const a = parseInt(ctrl.querySelector("#tvA").value || "0", 10);
      const b = parseInt(ctrl.querySelector("#tvB").value || "1", 10);
      const ab = BigInt(a) * BigInt(b);
      const i32 = Number(BigInt.asIntN(32, ab));
      const ov = ab !== BigInt(i32);

      let cq = "ERR", cr = "ERR", eq = "ERR", er = "ERR";
      if (b !== 0) {
        const q = Math.trunc(a / b);
        const r = a - q * b;
        cq = q; cr = r;
        let q2 = q, r2 = r;
        if (r2 < 0) { if (b > 0) { r2 += b; q2--; } else { r2 -= b; q2++; } }
        eq = q2; er = r2;
      }

      stage.innerHTML = `
        <div class="mem-grid">
          <div class="mem-panel">
            <div class="mem-panel-title">乘法溢位：int vs long long</div>
            <div class="mem-slot" style="border-color:${ov ? "var(--error)" : "var(--success)"};background:${ov ? "var(--error-soft)" : "var(--success-soft)"}">
              <span>int (32-bit)</span><span>${i32}${ov ? " 溢位!" : ""}</span>
            </div>
            <div class="mem-slot changed"><span>long long</span><span>${ab.toString()}</span></div>
          </div>
          <div class="mem-panel">
            <div class="mem-panel-title">除法：C++ 截斷 vs 歐幾里得</div>
            <div class="mem-slot"><span>1312-B02A (C++)</span><span>q=${cq}, r=${cr}</span></div>
            <div class="mem-slot alias"><span>1312-B02B (數學)</span><span>q=${eq}, r=${er}</span></div>
          </div>
        </div>`;
      caption.textContent = ov
        ? `警告！${a} × ${b} 超過 int 上限，請改用 long long！`
        : `驗證：C++ 與歐幾里得除法皆滿足 q × b + r = ${a}，但數學定義要求 r ≥ 0！`;
    }
    ctrl.querySelector("#tvOv").onclick = () => { ctrl.querySelector("#tvA").value = "100000"; ctrl.querySelector("#tvB").value = "100000"; update(); };
    ctrl.querySelector("#tvMod").onclick = () => { ctrl.querySelector("#tvA").value = "-7"; ctrl.querySelector("#tvB").value = "3"; update(); };
    ctrl.querySelector("#tvA").addEventListener("input", update);
    ctrl.querySelector("#tvB").addEventListener("input", update);
    update();
    return { destroy: () => {} };
  }

  // 2. Factor stripping while (n % d == 0) n /= d
  function loopFactorViz(container) {
    return makePlayer(container, {
      controlsHtml: `
        <label class="mono">n=<input data-rebuild id="lfN" type="number" class="text-input" value="72" min="1" max="100000" style="width:85px"/></label>
        <label class="mono">除數 d=<select data-rebuild id="lfD" class="select-input"><option value="2">2 (最大奇因數)</option><option value="9">9 (蒸九而盡)</option><option value="3">3</option></select></label>`,
      buildSteps: (ctrl) => {
        let n = Math.max(1, parseInt(ctrl.querySelector("#lfN").value || "72", 10));
        const d = parseInt(ctrl.querySelector("#lfD").value || "2", 10);
        const hist = [n];
        const steps = [{ hist: [...hist], rem: n % d, done: false, msg: `初始 n = ${n}，檢查 ${n} % ${d} == ${n % d}` }];
        while (n % d === 0 && steps.length < 25) {
          const prev = n;
          n = Math.floor(n / d);
          hist.push(n);
          steps.push({ hist: [...hist], rem: n % d, done: false, msg: `${prev} 可被 ${d} 整除 → n /= ${d} → 變成 ${n}` });
        }
        steps.push({ hist: [...hist], rem: n % d, done: true, msg: `結束！${n} % ${d} = ${n % d} ≠ 0，共除 ${hist.length - 1} 次，最終剩下 ${n}。` });
        return steps;
      },
      renderStep: (st, stage, caption) => {
        stage.innerHTML = "";
        const row = el("div", "viz-chip-row");
        st.hist.forEach((v, i) => {
          row.appendChild(el("div", "viz-cell" + (i === st.hist.length - 1 ? (st.done ? " ok" : " active") : ""), String(v)));
          if (i + 1 < st.hist.length) row.appendChild(el("span", "mono", "→"));
        });
        stage.appendChild(row);
        caption.textContent = st.msg;
      }
    });
  }

  // 3. <iomanip> Formatter preview
  function formatPreviewViz(container) {
    container.innerHTML = "";
    const box = el("div", "viz-box");
    const ctrl = el("div", "viz-controls");
    ctrl.innerHTML = `
      <label class="mono">值=<input id="fpVal" type="number" step="any" class="text-input" value="12.3" style="width:90px"/></label>
      <label class="mono">小數位=<input id="fpPrec" type="number" min="0" max="6" class="text-input" value="2" style="width:60px"/></label>
      <label class="mono">寬度=<input id="fpW" type="number" min="0" max="12" class="text-input" value="8" style="width:60px"/></label>
      <label class="mono">填補=<select id="fpFill" class="select-input"><option value=" ">空白</option><option value="0">'0'</option><option value="*">'*'</option></select></label>`;
    const stage = el("div", "viz-stage");
    const caption = el("div", "viz-caption");
    box.append(ctrl, stage, caption);
    container.appendChild(box);

    function update() {
      const val = Number(ctrl.querySelector("#fpVal").value || "0");
      const prec = Math.max(0, Math.min(6, parseInt(ctrl.querySelector("#fpPrec").value || "2", 10)));
      const w = Math.max(0, Math.min(12, parseInt(ctrl.querySelector("#fpW").value || "0", 10)));
      const fill = ctrl.querySelector("#fpFill").value;
      const fixedStr = val.toFixed(prec);
      const padded = fixedStr.padStart(w, fill);
      const hexStr = Math.max(0, Math.trunc(val)).toString(16).toUpperCase().padStart(2, "0");

      stage.innerHTML = `
        <div class="mem-grid">
          <div class="mem-panel">
            <div class="mem-panel-title">fixed + setprecision + setw</div>
            <div class="mem-slot changed"><span>輸出結果</span><span>"${padded.replace(/ /g, "·")}"</span></div>
            <div class="mem-slot"><span>長度</span><span>${padded.length} 字元</span></div>
          </div>
          <div class="mem-panel">
            <div class="mem-panel-title">整數十六進位 (hex + uppercase)</div>
            <div class="mem-slot alias"><span>0x${hexStr}</span><span>(${Math.max(0, Math.trunc(val))})</span></div>
          </div>
        </div>`;
      caption.textContent = `C++ 寫法：cout << fixed << setprecision(${prec}) << setfill('${fill}') << setw(${w}) << ${val};（點號 · 代表半形空白）`;
    }
    ctrl.querySelectorAll("input,select").forEach((x) => x.addEventListener("input", update));
    update();
    return { destroy: () => {} };
  }

  // 4. 8-bit bitset visualizer
  function bitsetViz(container) {
    container.innerHTML = "";
    const box = el("div", "viz-box");
    const ctrl = el("div", "viz-controls");
    ctrl.innerHTML = `<label class="mono">整數 (0~255)=<input id="bsVal" type="number" min="0" max="255" class="text-input" value="42" style="width:80px"/></label><span class="pill">點擊任一位元切換 0 / 1</span>`;
    const stage = el("div", "viz-stage");
    const caption = el("div", "viz-caption");
    box.append(ctrl, stage, caption);
    container.appendChild(box);

    function render() {
      let n = Math.max(0, Math.min(255, parseInt(ctrl.querySelector("#bsVal").value || "0", 10)));
      stage.innerHTML = "";
      const row = el("div", "viz-chip-row");
      const weights = [];
      for (let b = 7; b >= 0; b--) {
        const bit = (n >> b) & 1;
        if (bit) weights.push(1 << b);
        const cell = el("div", "viz-cell" + (bit ? " active" : ""));
        cell.style.cursor = "pointer";
        cell.innerHTML = `<div style="font-size:10px;opacity:.65">2^${b}=${1 << b}</div><div><strong>${bit}</strong></div>`;
        cell.onclick = () => { ctrl.querySelector("#bsVal").value = String(n ^ (1 << b)); render(); };
        row.appendChild(cell);
      }
      stage.appendChild(row);
      const bin = n.toString(2).padStart(8, "0");
      caption.textContent = `bitset<8>(${n}) = "${bin}"` + (weights.length ? `（${weights.join(" + ")} = ${n}）` : "");
    }
    ctrl.querySelector("#bsVal").addEventListener("input", render);
    render();
    return { destroy: () => {} };
  }

  // 5. 0-based string / ASCII explorer
  function arrayIndexViz(container) {
    container.innerHTML = "";
    const box = el("div", "viz-box");
    const ctrl = el("div", "viz-controls");
    ctrl.innerHTML = `<label class="mono">字串 s=<input id="aiStr" class="text-input" value="Hello7" maxlength="14" style="width:150px"/></label><span class="pill">點擊字元看 ASCII / isalpha / isdigit</span>`;
    const stage = el("div", "viz-stage");
    const caption = el("div", "viz-caption");
    box.append(ctrl, stage, caption);
    container.appendChild(box);
    let sel = 0;
    function render() {
      const s = (ctrl.querySelector("#aiStr").value || "Hello7").slice(0, 14);
      if (sel >= s.length) sel = Math.max(0, s.length - 1);
      stage.innerHTML = "";
      const row = el("div", "viz-chip-row");
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        const cell = el("div", "viz-cell" + (i === sel ? " active" : ""));
        cell.style.cursor = "pointer";
        cell.innerHTML = `<div style="font-size:10px;opacity:.65">[${i}]</div><div><strong>'${ch}'</strong></div><div style="font-size:10px;opacity:.65">${ch.charCodeAt(0)}</div>`;
        cell.onclick = () => { sel = i; render(); };
        row.appendChild(cell);
      }
      stage.appendChild(row);
      const ch = s[sel];
      const code = ch.charCodeAt(0);
      const kind = /[A-Z]/.test(ch) ? `大寫字母 (tolower='${ch.toLowerCase()}', ch-'A'=${code - 65})`
        : /[a-z]/.test(ch) ? `小寫字母 (toupper='${ch.toUpperCase()}', ch-'a'=${code - 97})`
        : /[0-9]/.test(ch) ? `數字字元 (isdigit=true, ch-'0'=${code - 48})`
        : `其他符號 (isalpha=false, isdigit=false)`;
      caption.textContent = `s[${sel}] = '${ch}'｜ASCII = ${code}｜${kind}`;
    }
    ctrl.querySelector("#aiStr").addEventListener("input", render);
    render();
    return { destroy: () => {} };
  }

  // 6. String state machine (HTML tag stripper) & palindrome preview
  function stringOpsViz(container) {
    return makePlayer(container, {
      controlsHtml: `<label class="mono">文字=<input data-rebuild id="soStr" class="text-input" value="hi<b>ok</b>!" style="width:170px"/></label>`,
      buildSteps: (ctrl) => {
        const s = (ctrl.querySelector("#soStr").value || "hi<b>ok</b>!").slice(0, 22);
        let inTag = false, out = "";
        const steps = [{ s, i: -1, inTag, out, msg: "狀態旗標 inTag = false；遇 '<' 進入標籤忽略，遇 '>' 關閉標籤。" }];
        for (let i = 0; i < s.length; i++) {
          const ch = s[i];
          let msg = "";
          if (ch === "<") { inTag = true; msg = `讀到 '<' → inTag = true（開始忽略）`; }
          else if (ch === ">") { inTag = false; msg = `讀到 '>' → inTag = false（結束忽略）`; }
          else if (!inTag) { out += ch; msg = `不在標籤內，保留 '${ch}' → 輸出變成 "${out}"`; }
          else { msg = `在標籤內，跳過 '${ch}'`; }
          steps.push({ s, i, inTag, out, msg });
        }
        return steps;
      },
      renderStep: (st, stage, caption) => {
        stage.innerHTML = "";
        const row = el("div", "viz-chip-row mb-sm");
        for (let i = 0; i < st.s.length; i++) {
          row.appendChild(el("div", "viz-cell" + (i === st.i ? " active" : ""), st.s[i]));
        }
        stage.appendChild(row);
        stage.appendChild(el("div", "mono", `inTag = ${st.inTag} ｜ 結果輸出 = "${st.out}"`));
        caption.textContent = st.msg;
      }
    });
  }

  // 7. Pass-by-value vs Pass-by-reference (&) vs Pointer (*)
  function passByRefViz(container) {
    return makePlayer(container, {
      controlsHtml: `<span class="pill">比較 int x / int&amp; r / int* p</span>`,
      buildSteps: () => [
        { a: 10, b: 10, c: 10, x: null, linked: false, msg: "main() 中宣告 a = 10, b = 10, c = 10。" },
        { a: 10, b: 10, c: 10, x: 10, linked: true, msg: "同時呼叫：傳值複製影本 x；傳參考 r 綁定 b 本體；傳址 p 指向 &c。" },
        { a: 10, b: 20, c: 20, x: 20, linked: true, msg: "函式內乘以 2：影本 x=20 但 a 仍是 10；r*=2 直接改 b=20；*p*=2 直接改 c=20！" },
        { a: 10, b: 20, c: 20, x: null, linked: false, msg: "函式返回後：只有「傳參考」與「指標」真正修改了呼叫端的變數！" }
      ],
      renderStep: (st, stage, caption) => {
        stage.innerHTML = `
          <div class="mem-grid">
            <div class="mem-panel">
              <div class="mem-panel-title">傳值 (int x)</div>
              <div class="mem-slot"><span>main::a</span><span>${st.a}</span></div>
              <div class="mem-slot" style="opacity:${st.x === null ? 0.35 : 1}"><span>影本 x</span><span>${st.x ?? "不存在"}</span></div>
            </div>
            <div class="mem-panel">
              <div class="mem-panel-title">傳參考 (int&amp; r)</div>
              <div class="mem-slot ${st.b === 20 ? "changed" : st.linked ? "alias" : ""}"><span>main::b</span><span>${st.b}</span></div>
            </div>
            <div class="mem-panel">
              <div class="mem-panel-title">指標 (int* p = &amp;c)</div>
              <div class="mem-slot ${st.c === 20 ? "changed" : st.linked ? "alias" : ""}"><span>main::c</span><span>${st.c}</span></div>
            </div>
          </div>`;
        caption.textContent = st.msg;
      }
    });
  }

  // 8. Interactive vector<int> operations playground
  function vectorOpsViz(container) {
    container.innerHTML = "";
    const box = el("div", "viz-box");
    const ctrl = el("div", "viz-controls");
    ctrl.innerHTML = `
      <input id="voVal" type="number" class="text-input" value="42" style="width:72px"/>
      <button class="btn btn-sm btn-primary" id="voPush">push_back</button>
      <button class="btn btn-sm btn-ghost" id="voPop">pop_back</button>
      <button class="btn btn-sm btn-ghost" id="voIns">insert @1</button>
      <button class="btn btn-sm btn-ghost" id="voEra">erase @1</button>
      <button class="btn btn-sm btn-ghost" id="voSort">sort</button>
      <button class="btn btn-sm btn-ghost" id="voRev">reverse</button>`;
    const stage = el("div", "viz-stage");
    const caption = el("div", "viz-caption");
    box.append(ctrl, stage, caption);
    container.appendChild(box);
    let v = [10, 30, 20];
    function render(msg) {
      stage.innerHTML = "";
      const row = el("div", "viz-chip-row");
      if (!v.length) row.appendChild(el("span", "pill muted", "vector 為空 (size = 0)"));
      v.forEach((x, i) => {
        const c = el("div", "viz-cell");
        c.innerHTML = `<div style="font-size:10px;opacity:.65">v[${i}]</div><div><strong>${x}</strong></div>`;
        row.appendChild(c);
      });
      stage.appendChild(row);
      caption.textContent = `${msg}｜size() = ${v.length}`;
    }
    const getVal = () => parseInt(ctrl.querySelector("#voVal").value || "0", 10);
    ctrl.querySelector("#voPush").onclick = () => { const x = getVal(); if (v.length < 12) v.push(x); render(`v.push_back(${x})`); };
    ctrl.querySelector("#voPop").onclick = () => { if (v.length) v.pop(); render("v.pop_back()"); };
    ctrl.querySelector("#voIns").onclick = () => { const x = getVal(); if (v.length < 12) v.splice(Math.min(1, v.length), 0, x); render(`v.insert(v.begin() + 1, ${x})`); };
    ctrl.querySelector("#voEra").onclick = () => { if (v.length > 1) v.splice(1, 1); else if (v.length) v.splice(0, 1); render("v.erase(v.begin() + 1)"); };
    ctrl.querySelector("#voSort").onclick = () => { v.sort((a, b) => a - b); render("sort(v.begin(), v.end())"); };
    ctrl.querySelector("#voRev").onclick = () => { v.reverse(); render("reverse(v.begin(), v.end())"); };
    render("初始 vector<int> v = {10, 30, 20}");
    return { destroy: () => {} };
  }

  // 9. vector size() vs capacity() growth (g++ 2x vs MSVC 1.5x)
  function vectorCapViz(container) {
    return makePlayer(container, {
      controlsHtml: `<label class="mono">push_back 次數=<input data-rebuild id="vcN" type="number" min="1" max="20" class="text-input" value="10" style="width:65px"/></label>`,
      buildSteps: (ctrl) => {
        const n = Math.max(1, Math.min(20, parseInt(ctrl.querySelector("#vcN").value || "10", 10)));
        let capG = 0, capM = 0;
        const steps = [{ sz: 0, capG, capM, msg: "空 vector：size=0，capacity=0。" }];
        for (let i = 1; i <= n; i++) {
          if (i > capG) capG = capG === 0 ? 1 : capG * 2;
          if (i > capM) capM = capM === 0 ? 1 : Math.max(capM + 1, capM + Math.floor(capM / 2));
          steps.push({ sz: i, capG, capM, msg: `第 ${i} 次 push_back：g++ capacity=${capG} (2×)｜MSVC capacity=${capM} (1.5×)` });
        }
        return steps;
      },
      renderStep: (st, stage, caption) => {
        const pctG = Math.min(100, Math.round((st.sz / Math.max(1, st.capG)) * 100));
        const pctM = Math.min(100, Math.round((st.sz / Math.max(1, st.capM)) * 100));
        stage.innerHTML = `
          <div class="mem-grid">
            <div class="mem-panel">
              <div class="mem-panel-title">GCC / g++ (2× 倍增)</div>
              <div class="mem-slot"><span>size / capacity</span><span>${st.sz} / ${st.capG}</span></div>
              <div class="level-bar"><div class="level-fill" style="width:${pctG}%"></div></div>
            </div>
            <div class="mem-panel">
              <div class="mem-panel-title">MSVC cl.exe (1.5× 成長｜140401A 基準)</div>
              <div class="mem-slot alias"><span>size / capacity</span><span>${st.sz} / ${st.capM}</span></div>
              <div class="level-bar"><div class="level-fill" style="width:${pctM}%"></div></div>
            </div>
          </div>`;
        caption.textContent = st.msg;
      }
    });
  }

  // 10. Pointer traversal & two-pointer reversal
  function ptrTraverseViz(container) {
    return makePlayer(container, {
      controlsHtml: `<span class="pill">雙指標原地反轉：while (l &lt; r) swap(*l++, *r--);</span>`,
      buildSteps: () => {
        const a = [10, 20, 30, 40, 50, 60];
        let l = 0, r = a.length - 1;
        const steps = [{ a: [...a], l, r, msg: "初始：l 指向 a[0]，r 指向 a[5]。" }];
        while (l < r) {
          steps.push({ a: [...a], l, r, msg: `交換 *l (${a[l]}) 與 *r (${a[r]})` });
          [a[l], a[r]] = [a[r], a[l]];
          l++; r--;
          steps.push({ a: [...a], l, r, msg: `l++ 與 r-- 往中間靠攏（目前 l=${l}, r=${r}）` });
        }
        steps.push({ a: [...a], l, r, msg: `l >= r，反轉完成！陣列變為 [${a.join(", ")}]` });
        return steps;
      },
      renderStep: (st, stage, caption) => {
        stage.innerHTML = "";
        const row = el("div", "viz-chip-row");
        st.a.forEach((v, i) => {
          const isL = i === st.l, isR = i === st.r;
          const cls = isL ? " active" : isR ? " mine" : "";
          const c = el("div", "viz-cell" + cls);
          c.innerHTML = `<div style="font-size:10px;opacity:.7">${isL ? "l →" : isR ? "← r" : `a[${i}]`}</div><div><strong>${v}</strong></div>`;
          row.appendChild(c);
        });
        stage.appendChild(row);
        caption.textContent = st.msg;
      }
    });
  }

  // 11. Big Integer String Addition (Unit 10)
  function bigIntAddViz(container) {
    return makePlayer(container, {
      controlsHtml: `
        <label class="mono">a=<input id="biA" type="text" class="text-input" value="9876" style="width:90px" data-rebuild/></label>
        <label class="mono">b=<input id="biB" type="text" class="text-input" value="549" style="width:90px" data-rebuild/></label>`,
      buildSteps: (ctrl) => {
        const a = (ctrl.querySelector("#biA").value || "9876").replace(/\D/g, "") || "0";
        const b = (ctrl.querySelector("#biB").value || "549").replace(/\D/g, "") || "0";
        let i = a.length - 1, j = b.length - 1, carry = 0;
        const res = [];
        const steps = [];
        steps.push({ a, b, i, j, carry, res: [], msg: "從最右端（個位數）開始相加，起始進位 carry = 0。" });
        while (i >= 0 || j >= 0 || carry > 0) {
          const da = i >= 0 ? Number(a[i]) : 0;
          const db = j >= 0 ? Number(b[j]) : 0;
          const s = da + db + carry;
          const d = s % 10;
          const nextCarry = Math.floor(s / 10);
          res.push(String(d));
          steps.push({ a, b, i, j, carry: nextCarry, res: [...res], msg: `${da} + ${db} + 進位(${carry}) = ${s} → 寫下 ${d}，新進位 carry = ${nextCarry}` });
          i--; j--; carry = nextCarry;
        }
        steps.push({ a, b, i: -1, j: -1, carry: 0, res: [...res], done: true, msg: `反轉結果字串得到最終和：${[...res].reverse().join("")}` });
        return steps;
      },
      renderStep: (st, stage, caption) => {
        const rev = [...st.res].reverse().join("") || "（尚未計算）";
        stage.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:8px;align-items:center" class="mono">
            <div>a = <strong>${st.a}</strong>（指標 i=${st.i}）</div>
            <div>b = <strong>${st.b}</strong>（指標 j=${st.j}）</div>
            <div class="pill ${st.carry ? "amber" : "muted"}">carry = ${st.carry}</div>
            <div style="font-size:16px;padding:8px 14px;border-radius:10px;border:1px solid ${st.done ? "var(--success)" : "var(--border)"};background:var(--bg-deep)">
              目前累加（反轉後）：<strong>${rev}</strong>
            </div>
          </div>`;
        caption.textContent = st.msg;
      }
    });
  }

  // 12. Cantor Expansion K-th Permutation (Unit 11)
  function cantorPermViz(container) {
    return makePlayer(container, {
      controlsHtml: `
        <label class="mono">N=<input id="cpN" type="number" class="text-input" value="4" min="1" max="6" style="width:60px" data-rebuild/></label>
        <label class="mono">K=<input id="cpK" type="number" class="text-input" value="14" min="1" style="width:76px" data-rebuild/></label>`,
      buildSteps: (ctrl) => {
        const N = Math.max(1, Math.min(6, parseInt(ctrl.querySelector("#cpN").value || "4", 10)));
        const fact = [1];
        for (let i = 1; i <= N; i++) fact.push(fact[i - 1] * i);
        let K = Math.max(1, Math.min(fact[N], parseInt(ctrl.querySelector("#cpK").value || "1", 10)));
        let k = K - 1;
        const pool = Array.from({ length: N }, (_, i) => i + 1);
        const out = [];
        const steps = [{ pool: [...pool], out: [], k, msg: `轉成 0-based 編號：k = K - 1 = ${K} - 1 = ${k}。` }];
        for (let i = N; i >= 1; i--) {
          const f = fact[i - 1];
          const idx = Math.floor(k / f);
          const nextK = k % f;
          const pick = pool[idx];
          out.push(pick);
          steps.push({ pool: [...pool], idx, pick, out: [...out], k: nextK, msg: `第 ${N - i + 1} 位：${k} / ${i - 1}! (${f}) = 索引 ${idx} → 取出 ${pick}，餘數 k = ${nextK}` });
          pool.splice(idx, 1);
          k = nextK;
        }
        return steps;
      },
      renderStep: (st, stage, caption) => {
        const poolHtml = st.pool.map((v, i) => `<span class="pill ${i === st.idx ? "amber" : "muted"}">[${i}] ${v}</span>`).join(" ");
        stage.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:12px;align-items:center">
            <div><span class="tiny" style="color:var(--fg-dim)">候選池 pool：</span>${poolHtml || "（空）"}</div>
            <div class="mono" style="font-size:16px">結果：<strong>${st.out.join(" ") || "—"}</strong>｜剩餘 k = <strong>${st.k}</strong></div>
          </div>`;
        caption.textContent = st.msg;
      }
    });
  }

  const MAP = {
    cppTypesViz, loopFactorViz, formatPreviewViz, bitsetViz, arrayIndexViz,
    stringOpsViz, passByRefViz, vectorOpsViz, vectorCapViz, ptrTraverseViz,
    bigIntAddViz, cantorPermViz
  };

  function mount(key, container) {
    const fn = MAP[key];
    if (!fn) { container.innerHTML = ""; return null; }
    return fn(container);
  }

  return { META, mount };
})();
