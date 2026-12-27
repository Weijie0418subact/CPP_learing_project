// Duolingo-style Interactive Lesson Player (concept, quiz, fill_blank, parsons, trace, mini_code).
window.Exercises = (() => {
  let activeViz = null;
  let activeMiniState = null;

  function destroyViz() {
    if (activeViz && typeof activeViz.destroy === "function") activeViz.destroy();
    activeViz = null;
  }

  function clearMiniContext() {
    activeMiniState = null;
  }

  function getAiContext() {
    if (!activeMiniState) return null;
    return {
      mode: "mini_code",
      lessonTitle: activeMiniState.lessonTitle,
      title: activeMiniState.title,
      statement: activeMiniState.prompt,
      samples: activeMiniState.testcases || [],
      compiler: window.Bridge.defaultLanguage || "cpp_gpp",
      code: activeMiniState.editor ? activeMiniState.editor.getValue() : "",
      lastResult: activeMiniState.lastResult || null,
      lastRun: null
    };
  }

  function renderRichText(text) {
    const escaped = window.CodeEditor.escHtml(text || "");
    return escaped
      .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\n/g, "<br/>");
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    if (a.length > 1 && a.every((v, i) => v === arr[i])) {
      [a[0], a[1]] = [a[1], a[0]];
    }
    return a;
  }

  function startLesson(container, node, { onExit, onComplete, onMistake, onXp }) {
    destroyViz();
    let stepIdx = 0;
    let checked = false;
    let lastCorrect = false;
    let selectedOption = -1;
    let blankAnswers = [];
    let activeSlot = 0;
    let parsonsOrder = [];
    let miniEditor = null;
    let miniPassed = false;
    let combo = 0;

    function render() {
      destroyViz();
      checked = false;
      lastCorrect = false;
      selectedOption = -1;
      miniPassed = false;
      miniEditor = null;

      const step = node.steps[stepIdx];
      const total = node.steps.length;
      const pct = Math.round(((stepIdx) / total) * 100);

      container.innerHTML = `
        <div class="lesson-topbar">
          <button class="btn btn-ghost btn-sm" id="lesExitBtn">✕ 離開</button>
          <div class="lesson-progress-track">
            <div class="lesson-progress-fill" style="width:${pct}%"></div>
          </div>
          <span class="lesson-step-label">${node.title} · ${stepIdx + 1} / ${total}</span>
        </div>
        <div class="lesson-body">
          <div class="lesson-inner" id="lesInner"></div>
        </div>
        <div class="lesson-footer" id="lesFooter">
          <div class="feedback-text" id="lesFeedback"></div>
          <div class="toolbar-group">
            <button class="btn btn-ghost btn-sm hidden" id="lesRefBtn">查看解答</button>
            <button class="btn btn-primary" id="lesActionBtn">${step.type === "concept" ? "理解了，繼續 →" : "檢查答案"}</button>
          </div>
        </div>`;

      container.querySelector("#lesExitBtn").onclick = () => {
        destroyViz();
        clearMiniContext();
        onExit();
      };

      const inner = container.querySelector("#lesInner");
      const footer = container.querySelector("#lesFooter");
      const feedback = container.querySelector("#lesFeedback");
      const actionBtn = container.querySelector("#lesActionBtn");
      const refBtn = container.querySelector("#lesRefBtn");

      if (step.type !== "mini_code") {
        clearMiniContext();
        if (window.AiAssistant) {
          window.AiAssistant.setActiveContext(`lesson:${node.id}`, node.title);
        }
      }

      if (step.type === "concept") {
        inner.innerHTML = `
          <div class="step-kicker">核心觀念與原理</div>
          <h2 class="step-title">${window.CodeEditor.escHtml(step.title)}</h2>
          <div class="step-prose">${renderRichText(step.body)}</div>
          <div id="lesVizHost"></div>
          ${step.code_example ? `<pre class="code-block">${window.CodeEditor.highlightCpp(step.code_example)}</pre>` : ""}
          ${step.key_points && step.key_points.length ? `
            <div class="key-points">
              <strong>重點提醒</strong>
              <ul>${step.key_points.map((k) => `<li>${renderRichText(k)}</li>`).join("")}</ul>
            </div>` : ""}`;
        if (step.visualizer) {
          activeViz = window.Visualizers.mount(step.visualizer, inner.querySelector("#lesVizHost"));
        }
        actionBtn.onclick = nextStep;
        return;
      }

      if (step.type === "quiz" || step.type === "trace") {
        inner.innerHTML = `
          <div class="step-kicker">${step.type === "trace" ? "程式追蹤與防坑" : "觀念快問快答"}</div>
          <h2 class="step-title">${renderRichText(step.prompt)}</h2>
          ${step.code ? `<pre class="code-block">${window.CodeEditor.highlightCpp(step.code)}</pre>` : ""}
          <div class="quiz-options" id="lesQuizOpts"></div>`;
        const optsWrap = inner.querySelector("#lesQuizOpts");
        const labels = ["A", "B", "C", "D"];
        step.options.forEach((opt, i) => {
          const btn = document.createElement("button");
          btn.className = "quiz-opt";
          btn.innerHTML = `<span class="quiz-key">${labels[i] || i + 1}</span><span>${window.CodeEditor.escHtml(opt)}</span>`;
          btn.onclick = () => {
            if (checked) return;
            selectedOption = i;
            optsWrap.querySelectorAll(".quiz-opt").forEach((b, j) => b.classList.toggle("selected", j === i));
          };
          optsWrap.appendChild(btn);
        });
        actionBtn.onclick = () => {
          if (checked) return nextStep();
          if (selectedOption === -1) {
            feedback.innerHTML = "請先選擇一個選項！";
            return;
          }
          checked = true;
          lastCorrect = selectedOption === step.answer;
          optsWrap.querySelectorAll(".quiz-opt").forEach((b, j) => {
            if (j === step.answer) b.classList.add("correct");
            else if (j === selectedOption) b.classList.add("wrong");
          });
          showFeedback(lastCorrect, step.explanation, step);
        };
        return;
      }

      if (step.type === "fill_blank") {
        blankAnswers = step.blanks.map(() => null);
        activeSlot = 0;
        const usedChoiceIdx = new Set();

        inner.innerHTML = `
          <div class="step-kicker">語法填空積木</div>
          <h2 class="step-title">${renderRichText(step.prompt)}</h2>
          <div class="code-block" id="lesBlankCode" style="white-space:pre-wrap;line-height:2.1"></div>
          <div class="word-bank" id="lesWordBank"></div>
          <div class="mt-sm">
            <button class="btn btn-ghost btn-sm" id="lesBlankReset">清空重填</button>
          </div>`;

        const codeEl = inner.querySelector("#lesBlankCode");
        const bankEl = inner.querySelector("#lesWordBank");

        function drawBlank() {
          const html = window.CodeEditor.escHtml(step.template).replace(/\{\{(\d+)\}\}/g, (_, nStr) => {
            const idx = Number(nStr);
            const ans = blankAnswers[idx];
            const cls = `blank-slot${ans !== null ? " filled" : ""}${activeSlot === idx ? " active-slot" : ""}`;
            const label = ans !== null ? window.CodeEditor.escHtml(ans.text) : `空位 ${idx + 1}`;
            return `<span class="${cls}" data-slot="${idx}">${label}</span>`;
          });
          codeEl.innerHTML = html;
          codeEl.querySelectorAll("[data-slot]").forEach((s) => {
            s.onclick = () => {
              if (checked) return;
              const idx = Number(s.dataset.slot);
              if (blankAnswers[idx] !== null) {
                usedChoiceIdx.delete(blankAnswers[idx].choiceIdx);
                blankAnswers[idx] = null;
              }
              activeSlot = idx;
              drawBlank();
            };
          });

          bankEl.innerHTML = "";
          step.choices.forEach((ch, ci) => {
            const tile = document.createElement("button");
            tile.className = "word-tile";
            tile.textContent = ch;
            tile.disabled = usedChoiceIdx.has(ci) || checked;
            tile.onclick = () => {
              if (checked) return;
              let target = activeSlot;
              if (blankAnswers[target] !== null) {
                const empty = blankAnswers.findIndex((x) => x === null);
                if (empty === -1) return;
                target = empty;
              }
              blankAnswers[target] = { text: ch, choiceIdx: ci };
              usedChoiceIdx.add(ci);
              const nextEmpty = blankAnswers.findIndex((x) => x === null);
              activeSlot = nextEmpty === -1 ? target : nextEmpty;
              drawBlank();
            };
            bankEl.appendChild(tile);
          });
        }

        inner.querySelector("#lesBlankReset").onclick = () => {
          if (checked) return;
          blankAnswers = step.blanks.map(() => null);
          usedChoiceIdx.clear();
          activeSlot = 0;
          drawBlank();
        };

        drawBlank();
        actionBtn.onclick = () => {
          if (checked) return nextStep();
          if (blankAnswers.some((x) => x === null)) {
            feedback.innerHTML = "請先填滿所有空位！";
            return;
          }
          checked = true;
          lastCorrect = step.blanks.every((exp, i) => blankAnswers[i].text === exp);
          drawBlank();
          const expStr = `正確填空依序為：${step.blanks.map((b) => `「${b}」`).join("、")}`;
          showFeedback(lastCorrect, expStr, step);
        };
        return;
      }

      if (step.type === "parsons") {
        parsonsOrder = shuffle(step.lines.map((txt, origIdx) => ({ txt, origIdx })));
        inner.innerHTML = `
          <div class="step-kicker">程式邏輯重排（Parsons Problem）</div>
          <h2 class="step-title">${renderRichText(step.prompt)}</h2>
          <p class="topbar-sub">拖曳或使用上下按鈕調整程式碼行的順序，再按下檢查答案。</p>
          <div class="parsons-list" id="lesParsons"></div>`;
        const listEl = inner.querySelector("#lesParsons");
        let dragIdx = -1;

        function drawParsons() {
          listEl.innerHTML = "";
          parsonsOrder.forEach((item, i) => {
            const row = document.createElement("div");
            row.className = "parsons-item";
            row.draggable = !checked;
            row.innerHTML = `
              <span class="quiz-key">${i + 1}</span>
              <div class="parsons-code">${window.CodeEditor.highlightCpp(item.txt)}</div>
              <div class="parsons-btns">
                <button class="btn btn-sm btn-ghost" data-up="${i}" ${i === 0 || checked ? "disabled" : ""}>▲</button>
                <button class="btn btn-sm btn-ghost" data-dn="${i}" ${i === parsonsOrder.length - 1 || checked ? "disabled" : ""}>▼</button>
              </div>`;
            row.addEventListener("dragstart", () => { dragIdx = i; row.classList.add("dragging"); });
            row.addEventListener("dragend", () => row.classList.remove("dragging"));
            row.addEventListener("dragover", (e) => e.preventDefault());
            row.addEventListener("drop", (e) => {
              e.preventDefault();
              if (dragIdx < 0 || dragIdx === i || checked) return;
              const [moved] = parsonsOrder.splice(dragIdx, 1);
              parsonsOrder.splice(i, 0, moved);
              dragIdx = -1;
              drawParsons();
            });
            row.querySelector("[data-up]").onclick = () => {
              [parsonsOrder[i - 1], parsonsOrder[i]] = [parsonsOrder[i], parsonsOrder[i - 1]];
              drawParsons();
            };
            row.querySelector("[data-dn]").onclick = () => {
              [parsonsOrder[i], parsonsOrder[i + 1]] = [parsonsOrder[i + 1], parsonsOrder[i]];
              drawParsons();
            };
            listEl.appendChild(row);
          });
        }
        drawParsons();
        actionBtn.onclick = () => {
          if (checked) return nextStep();
          checked = true;
          lastCorrect = parsonsOrder.every((item, i) => item.origIdx === i);
          drawParsons();
          const expStr = lastCorrect
            ? "邏輯順序完全正確！"
            : `正確順序：\n${step.lines.join("\n")}`;
          showFeedback(lastCorrect, expStr, step);
        };
        return;
      }

      if (step.type === "mini_code") {
        inner.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
            <div class="step-kicker" style="margin-bottom:0">實戰微編程實驗</div>
            <button class="btn btn-sm btn-ai-trigger" id="lesAiChatBtn" title="開啟 AI 助教協助除錯">💬 AI 助教</button>
          </div>
          <h2 class="step-title">${window.CodeEditor.escHtml(step.title)}</h2>
          <div class="step-prose">${renderRichText(step.prompt)}</div>
          <div class="sample-grid mb-sm">
            ${step.testcases.slice(0, 2).map((tc, i) => `
              <div>
                <div class="tiny" style="color:var(--fg-dim)">範例輸入 #${i + 1}</div>
                <pre class="sample-pre">${window.CodeEditor.escHtml(tc.input)}</pre>
              </div>
              <div>
                <div class="tiny" style="color:var(--fg-dim)">範例輸出 #${i + 1}</div>
                <pre class="sample-pre">${window.CodeEditor.escHtml(tc.output)}</pre>
              </div>`).join("")}
          </div>
          <div id="lesMiniEditorHost" style="height:260px"></div>
          <div id="lesMiniResult" class="mt-sm"></div>`;

        inner.querySelector("#lesAiChatBtn").onclick = () => {
          if (window.AiAssistant) window.AiAssistant.toggleDrawer();
        };

        refBtn.classList.remove("hidden");
        refBtn.onclick = () => {
          if (miniEditor) miniEditor.setValue(step.reference_code);
        };

        const runMini = async () => {
          const code = miniEditor.getValue();
          miniEditor.clearErrorLines();
          actionBtn.disabled = true;
          actionBtn.textContent = "編譯評測中…";
          const resEl = inner.querySelector("#lesMiniResult");
          resEl.innerHTML = `<span class="pill">正在使用本機 C++ 編譯器編譯並執行 ${step.testcases.length} 筆測資…</span>`;
          try {
            const res = await window.Bridge.judgeMini(window.Bridge.defaultLanguage || "cpp_gpp", code, step.testcases);
            if (activeMiniState) activeMiniState.lastResult = res;
            if (res.verdict === "AC") {
              miniPassed = true;
              checked = true;
              lastCorrect = true;
              resEl.innerHTML = `<div class="verdict-banner AC"><span>AC — 全部通過！</span><span>${res.passed} / ${res.total} 測資</span></div>`;
              showFeedback(true, "太棒了！微實作編譯零錯誤並通過全部測資！", step);
            } else {
              const isCe = res.verdict === "CE" || Boolean(res.compile_error);
              const errLines = isCe ? window.CodeEditor.parseCompileErrorLines(res.compile_error || "") : [];
              if (isCe) miniEditor.setErrorLines(errLines);
              resEl.innerHTML = `<div class="verdict-banner ${res.verdict}"><span>${res.verdict} — ${res.passed}/${res.total} 通過</span><span>${res.total_time_ms} ms</span></div>
                ${isCe ? `
                  <div class="ce-box-head">
                    <span class="ce-err-lines-tag">${errLines.length ? `🔴 已標記編譯錯誤行號：第 ${errLines.join("、")} 行` : "🔴 編譯錯誤輸出"}</span>
                    <button class="btn-ai-ce" id="lesAskAiCeBtn">✨ 詢問 AI 編譯錯誤原因</button>
                  </div>
                  ${res.compile_error ? `<pre class="sample-pre">${window.CodeEditor.escHtml(res.compile_error)}</pre>` : ""}
                ` : ""}
                ${(res.cases || []).filter((c) => c.status !== "AC").slice(0, 2).map((c) => `
                  <div class="case-row">
                    <div class="case-header"><span>測資 #${c.index}</span><span class="pill ${c.status === "PE" ? "warning" : "error"}">${c.status}</span></div>
                    <div class="case-detail">
                      ${c.message ? `<div class="mb-sm" style="color:var(--warning)">${window.CodeEditor.escHtml(c.message)}</div>` : ""}
                      <div class="sample-grid">
                        <div><div class="tiny">預期輸出</div><pre class="sample-pre">${window.CodeEditor.escHtml(c.expected)}</pre></div>
                        <div><div class="tiny">實際輸出</div><pre class="sample-pre">${window.CodeEditor.escHtml(c.actual || c.stderr)}</pre></div>
                      </div>
                    </div>
                  </div>`).join("")}`;
              const ceBtn = resEl.querySelector("#lesAskAiCeBtn");
              if (ceBtn) ceBtn.onclick = () => { if (window.AiAssistant) window.AiAssistant.askCompileError(); };
              footer.className = "lesson-footer state-err";
              feedback.innerHTML = `<strong>尚未通過（${res.verdict}）</strong>請檢查錯誤訊息、問 AI 助教或點「查看解答」比對後再試一次。`;
              actionBtn.disabled = false;
              actionBtn.textContent = "重新提交評測";
            }
          } catch (err) {
            if (activeMiniState) activeMiniState.lastResult = { verdict: "CE", compile_error: err.message, passed: 0, total: step.testcases.length, cases: [] };
            const errLines = window.CodeEditor.parseCompileErrorLines(err.message || "");
            miniEditor.setErrorLines(errLines);
            resEl.innerHTML = `<div class="verdict-banner CE"><span>評測錯誤</span><span>${window.CodeEditor.escHtml(err.message)}</span></div>
              <div class="ce-box-head"><span class="ce-err-lines-tag">🔴 編譯錯誤</span><button class="btn-ai-ce" id="lesAskAiCeBtn">✨ 詢問 AI 編譯錯誤原因</button></div>`;
            const ceBtn = resEl.querySelector("#lesAskAiCeBtn");
            if (ceBtn) ceBtn.onclick = () => { if (window.AiAssistant) window.AiAssistant.askCompileError(); };
            actionBtn.disabled = false;
            actionBtn.textContent = "重新提交評測";
          }
        };

        miniEditor = window.CodeEditor.create(inner.querySelector("#lesMiniEditorHost"), {
          initialCode: step.starter_code,
          minHeight: "250px",
          onRun: runMini
        });

        activeMiniState = {
          lessonTitle: node.title,
          title: step.title,
          prompt: step.prompt,
          testcases: step.testcases || [],
          editor: miniEditor,
          lastResult: null
        };
        if (window.AiAssistant) {
          window.AiAssistant.setActiveContext(`mini:${node.id}:${stepIdx}`, `${node.title} · ${step.title}`);
        }

        actionBtn.textContent = "編譯並提交 (Ctrl+Enter)";
        actionBtn.onclick = () => {
          if (miniPassed) return nextStep();
          runMini();
        };
      }

      function showFeedback(ok, explanation, st) {
        actionBtn.disabled = false;
        if (ok) {
          combo++;
          footer.className = "lesson-footer state-ok";
          feedback.innerHTML = `<strong>✔ 回答正確！${combo >= 2 ? `（連擊 ×${combo}）` : ""}</strong>${window.CodeEditor.escHtml(explanation)}`;
          actionBtn.className = "btn btn-success";
          actionBtn.textContent = stepIdx + 1 === total ? "完成單元並領取 XP →" : "繼續下一步 →";
          if (onXp) onXp(10);
        } else {
          combo = 0;
          footer.className = "lesson-footer state-err";
          feedback.innerHTML = `<strong>✘ 再看一眼！</strong><span style="white-space:pre-wrap">${window.CodeEditor.escHtml(explanation)}</span>`;
          actionBtn.className = "btn btn-primary";
          actionBtn.textContent = stepIdx + 1 === total ? "完成單元（已收錄錯題本）" : "記住了，下一步 →";
          if (onMistake) {
            onMistake({
              nodeId: node.id,
              nodeTitle: node.title,
              prompt: st.prompt || st.title || "練習題",
              explanation: explanation
            });
          }
        }
      }
    }

    function nextStep() {
      if (stepIdx + 1 >= node.steps.length) {
        destroyViz();
        clearMiniContext();
        onComplete(node);
        return;
      }
      stepIdx++;
      render();
    }

    render();
  }

  return { startLesson, destroyViz, renderRichText, getAiContext, clearMiniContext };
})();
