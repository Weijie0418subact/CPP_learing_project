// Lightweight C++ syntax-highlighted editor with line numbers, auto-closing pairs,
// smart Enter indentation, smart Backspace pair-delete, Tab/Shift+Tab, and Ctrl+Enter run.
window.CodeEditor = (() => {
  const KEYWORDS = new Set([
    "if", "else", "for", "while", "do", "switch", "case", "default", "break", "continue",
    "return", "struct", "class", "const", "using", "namespace", "typedef", "auto",
    "true", "false", "NULL", "nullptr", "sizeof", "new", "delete", "public", "private"
  ]);
  const TYPES = new Set([
    "int", "long", "double", "float", "char", "bool", "void", "size_t", "string",
    "vector", "queue", "priority_queue", "map", "set", "pair", "greater", "less", "unsigned"
  ]);
  const BUILTINS = new Set([
    "cin", "cout", "cerr", "endl", "ios", "sync_with_stdio", "tie", "getline",
    "sort", "reverse", "lower_bound", "upper_bound", "min", "max", "memset",
    "make_pair", "push_back", "push", "pop", "front", "back", "top", "size",
    "empty", "begin", "end", "resize", "reserve", "fixed", "setprecision",
    "hex", "dec", "uppercase", "setw", "setfill", "std"
  ]);

  function escHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function highlightCpp(code) {
    const tokens = [];
    const regex = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|^[ \t]*#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?(?:LL|ll|UL|ul|f)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b|[{}()[\];,.]|<<|>>|<=|>=|==|!=|&&|\|\||[+\-*/%=<>!&|?:]+)/gm;
    let last = 0;
    let m;
    while ((m = regex.exec(code)) !== null) {
      if (m.index > last) tokens.push(escHtml(code.slice(last, m.index)));
      const t = m[0];
      if (t.startsWith("//") || t.startsWith("/*")) {
        tokens.push(`<span class="tok-comment">${escHtml(t)}</span>`);
      } else if (t.trimStart().startsWith("#")) {
        tokens.push(`<span class="tok-preproc">${escHtml(t)}</span>`);
      } else if (t.startsWith('"') || t.startsWith("'")) {
        tokens.push(`<span class="tok-string">${escHtml(t)}</span>`);
      } else if (/^\d/.test(t)) {
        tokens.push(`<span class="tok-number">${escHtml(t)}</span>`);
      } else if (KEYWORDS.has(t)) {
        tokens.push(`<span class="tok-keyword">${escHtml(t)}</span>`);
      } else if (TYPES.has(t)) {
        tokens.push(`<span class="tok-type">${escHtml(t)}</span>`);
      } else if (BUILTINS.has(t)) {
        tokens.push(`<span class="tok-builtin">${escHtml(t)}</span>`);
      } else if (/^[A-Za-z_]/.test(t)) {
        const nextChar = code[regex.lastIndex] || "";
        if (nextChar === "(") {
          tokens.push(`<span class="tok-func">${escHtml(t)}</span>`);
        } else {
          tokens.push(escHtml(t));
        }
      } else if (/^[{}()[\];,.]$/.test(t)) {
        tokens.push(`<span class="tok-punct">${escHtml(t)}</span>`);
      } else {
        tokens.push(`<span class="tok-op">${escHtml(t)}</span>`);
      }
      last = regex.lastIndex;
    }
    if (last < code.length) tokens.push(escHtml(code.slice(last)));
    return tokens.join("") + (code.endsWith("\n") ? " " : "");
  }

  function parseCompileErrorLines(errText) {
    if (!errText || typeof errText !== "string") return [];
    const lines = new Set();
    const rawLines = errText.replace(/\r\n/g, "\n").split("\n");
    for (const line of rawLines) {
      // GCC / Clang: main.cpp:12:5: error: ... or fatal error: ...
      let m = line.match(/\.(?:cpp|cc|cxx|c|h|hpp):(\d+)(?::\d+)?:\s*(?:fatal\s+)?error:/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > 0) lines.add(n);
        continue;
      }
      // MSVC cl.exe: main.cpp(12): error C2146: ... or main.cpp(12,5): error ...
      m = line.match(/\.(?:cpp|cc|cxx|c|h|hpp)\((\d+)(?:,\d+)?\)\s*:\s*(?:fatal\s+)?error\b/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > 0) lines.add(n);
        continue;
      }
    }
    // Fallback if compiler emitted line numbers with "error" in another format
    if (lines.size === 0) {
      for (const line of rawLines) {
        if (!/error/i.test(line)) continue;
        const m = line.match(/(?:\.(?:cpp|cc|cxx|c|h|hpp)|<stdin>)(?::|\()(\d+)/i);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > 0) lines.add(n);
        }
      }
    }
    return [...lines].sort((a, b) => a - b);
  }

  function create(container, { initialCode = "", onRun = null, onChange = null, minHeight = "220px" } = {}) {
    container.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "editor-wrap";
    wrap.style.minHeight = minHeight;

    const gutter = document.createElement("div");
    gutter.className = "editor-gutter";

    const stage = document.createElement("div");
    stage.className = "editor-stage";

    const errorLayer = document.createElement("div");
    errorLayer.className = "editor-error-layer";
    errorLayer.setAttribute("aria-hidden", "true");

    const pre = document.createElement("pre");
    pre.className = "editor-highlight";
    pre.setAttribute("aria-hidden", "true");

    const ta = document.createElement("textarea");
    ta.className = "editor-textarea";
    ta.spellcheck = false;
    ta.autocapitalize = "off";
    ta.autocomplete = "off";
    ta.setAttribute("autocorrect", "off");
    ta.value = initialCode;

    stage.appendChild(errorLayer);
    stage.appendChild(pre);
    stage.appendChild(ta);
    wrap.appendChild(gutter);
    wrap.appendChild(stage);
    container.appendChild(wrap);

    const LINE_HEIGHT = 22;
    const PAD_TOP = 12;
    let errorLines = new Set();

    function renderErrorOverlay() {
      errorLayer.innerHTML = "";
      if (errorLines.size === 0) return;
      const maxLine = ta.value.split("\n").length;
      const scrollTop = ta.scrollTop;
      errorLines.forEach((ln) => {
        if (ln < 1 || ln > maxLine) return;
        const bar = document.createElement("div");
        bar.className = "editor-err-bar";
        bar.style.top = `${PAD_TOP + (ln - 1) * LINE_HEIGHT - scrollTop}px`;
        errorLayer.appendChild(bar);
      });
    }

    function renderGutter(count) {
      if (errorLines.size === 0) {
        const lines = [];
        for (let i = 1; i <= count; i++) lines.push(i);
        gutter.textContent = lines.join("\n") + "\n";
        return;
      }
      const parts = [];
      for (let i = 1; i <= count; i++) {
        parts.push(errorLines.has(i) ? `<span class="gutter-err">${i}</span>` : String(i));
      }
      gutter.innerHTML = parts.join("\n") + "\n";
    }

    function sync() {
      const val = ta.value;
      pre.innerHTML = highlightCpp(val);
      const count = val.split("\n").length;
      renderGutter(count);
      pre.scrollTop = ta.scrollTop;
      pre.scrollLeft = ta.scrollLeft;
      gutter.scrollTop = ta.scrollTop;
      renderErrorOverlay();
    }

    const PAIRS = { "{": "}", "(": ")", "[": "]", '"': '"', "'": "'" };
    const CLOSERS = new Set(Object.values(PAIRS));

    ta.addEventListener("input", () => {
      if (errorLines.size > 0) errorLines.clear();
      sync();
      if (onChange) onChange(ta.value);
    });

    ta.addEventListener("scroll", () => {
      pre.scrollTop = ta.scrollTop;
      pre.scrollLeft = ta.scrollLeft;
      gutter.scrollTop = ta.scrollTop;
      renderErrorOverlay();
    });

    ta.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (onRun) onRun();
        return;
      }

      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const val = ta.value;

      if (e.key === "Tab") {
        e.preventDefault();
        if (e.shiftKey) {
          const lineStart = val.lastIndexOf("\n", start - 1) + 1;
          if (val.slice(lineStart, lineStart + 4) === "    ") {
            ta.setRangeText("", lineStart, lineStart + 4, "preserve");
          }
        } else {
          ta.setRangeText("    ", start, end, "end");
        }
        sync();
        if (onChange) onChange(ta.value);
        return;
      }

      if (PAIRS[e.key]) {
        const close = PAIRS[e.key];
        if (start !== end) {
          e.preventDefault();
          const sel = val.slice(start, end);
          ta.setRangeText(e.key + sel + close, start, end, "select");
          ta.selectionStart = start + 1;
          ta.selectionEnd = end + 1;
          sync();
          if (onChange) onChange(ta.value);
          return;
        }
        if ((e.key === '"' || e.key === "'") && val[start] === close) {
          e.preventDefault();
          ta.selectionStart = ta.selectionEnd = start + 1;
          return;
        }
        e.preventDefault();
        ta.setRangeText(e.key + close, start, end, "end");
        ta.selectionStart = ta.selectionEnd = start + 1;
        sync();
        if (onChange) onChange(ta.value);
        return;
      }

      if (CLOSERS.has(e.key) && start === end && val[start] === e.key) {
        e.preventDefault();
        ta.selectionStart = ta.selectionEnd = start + 1;
        return;
      }

      if (e.key === "Backspace" && start === end && start > 0) {
        const prev = val[start - 1];
        const next = val[start];
        if (PAIRS[prev] === next) {
          e.preventDefault();
          ta.setRangeText("", start - 1, start + 1, "end");
          sync();
          if (onChange) onChange(ta.value);
          return;
        }
      }

      if (e.key === "Enter" && start === end) {
        const lineStart = val.lastIndexOf("\n", start - 1) + 1;
        const line = val.slice(lineStart, start);
        const indent = (line.match(/^[ \t]*/) || [""])[0];
        if (val[start - 1] === "{" && val[start] === "}") {
          e.preventDefault();
          const insert = `\n${indent}    \n${indent}`;
          ta.setRangeText(insert, start, end, "end");
          ta.selectionStart = ta.selectionEnd = start + 1 + indent.length + 4;
          sync();
          if (onChange) onChange(ta.value);
          return;
        }
        const extra = line.trimEnd().endsWith("{") ? "    " : "";
        e.preventDefault();
        ta.setRangeText("\n" + indent + extra, start, end, "end");
        sync();
        if (onChange) onChange(ta.value);
      }
    });

    sync();

    return {
      getValue: () => ta.value,
      setValue: (code) => {
        errorLines.clear();
        ta.value = code || "";
        sync();
      },
      setErrorLines: (lineNums) => {
        errorLines = new Set((Array.isArray(lineNums) ? lineNums : []).map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0));
        sync();
        if (errorLines.size > 0) {
          const first = Math.min(...errorLines);
          const targetTop = Math.max(0, PAD_TOP + (first - 3) * LINE_HEIGHT);
          if (targetTop < ta.scrollTop || targetTop > ta.scrollTop + ta.clientHeight - LINE_HEIGHT * 2) {
            ta.scrollTop = targetTop;
            pre.scrollTop = ta.scrollTop;
            gutter.scrollTop = ta.scrollTop;
            renderErrorOverlay();
          }
        }
      },
      clearErrorLines: () => {
        if (errorLines.size === 0) return;
        errorLines.clear();
        sync();
      },
      focus: () => ta.focus(),
      highlightCpp
    };
  }

  return { create, highlightCpp, escHtml, parseCompileErrorLines };
})();
