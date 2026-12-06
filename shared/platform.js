(function (global) {
  "use strict";

  const PROGRESS_KEY = "circuitlab_progress_v1";
  const THEME_KEY = "circuitlab_theme";
  const PENDING_CIRCUIT_KEY = "circuitlab_pending_import";

  const TOTALS = {
    concepts: 11,
    fundamentals: 11,
    experiments: 11,
    projects: 11,
    quizzes: 2
  };

  const BADGES = [
    {
      id: "first_step",
      title: "First Spark",
      desc: "Complete your first lesson, experiment, or project.",
      icon: "⚡"
    },
    {
      id: "fundamentals_pro",
      title: "Fundamentals Pro",
      desc: "Complete all 11 electronics fundamentals modules.",
      icon: "📐"
    },
    {
      id: "mcu_architect",
      title: "MCU Architect",
      desc: "Master all 11 microcontroller architecture concepts.",
      icon: "🧠"
    },
    {
      id: "coder_5",
      title: "Firmware Apprentice",
      desc: "Complete 5 coding lab experiments.",
      icon: "💻"
    },
    {
      id: "coder_10",
      title: "Firmware Master",
      desc: "Complete all 11 coding lab experiments.",
      icon: "🛠️"
    },
    {
      id: "project_builder",
      title: "Systems Builder",
      desc: "Build and complete at least 5 industry projects.",
      icon: "🏭"
    },
    {
      id: "embedded_engineer",
      title: "Embedded Engineer",
      desc: "Reach 90% overall mastery across CircuitLab Studio.",
      icon: "🏆"
    }
  ];

  const NAV_ITEMS = [
    { href: "index.html", label: "⌂ Home", key: "home" },
    { href: "lab.html", label: "⚡ Circuit Lab", key: "lab" },
    { href: "learning.html", label: "📚 Learning Path", key: "learning" },
    { href: "codelab.html", label: "💻 Coding Lab", key: "codelab" },
    { href: "projects.html", label: "🏭 Projects", key: "projects" },
    { href: "progress.html", label: "🏆 Progress", key: "progress" }
  ];

  function defaultProgress() {
    return {
      concepts: [],
      fundamentals: [],
      experiments: [],
      projects: [],
      quizzes: {},
      badges: [],
      updatedAt: null
    };
  }

  function normalizeProgress(raw) {
    const base = defaultProgress();
    if (!raw || typeof raw !== "object") return base;
    for (const key of ["concepts", "fundamentals", "experiments", "projects", "badges"]) {
      if (Array.isArray(raw[key])) {
        base[key] = Array.from(new Set(raw[key].map(String)));
      }
    }
    if (raw.quizzes && typeof raw.quizzes === "object" && !Array.isArray(raw.quizzes)) {
      base.quizzes = Object.assign({}, raw.quizzes);
    }
    if (raw.updatedAt) base.updatedAt = raw.updatedAt;
    return base;
  }

  function getProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (!raw) return defaultProgress();
      return normalizeProgress(JSON.parse(raw));
    } catch (_) {
      return defaultProgress();
    }
  }

  function checkBadges(p) {
    const progress = normalizeProgress(p);
    const totalDone =
      progress.concepts.length +
      progress.fundamentals.length +
      progress.experiments.length +
      progress.projects.length;

    const totalPossible =
      TOTALS.concepts + TOTALS.fundamentals + TOTALS.experiments + TOTALS.projects;
    const overallPct = totalPossible > 0 ? (totalDone / totalPossible) * 100 : 0;

    const earned = new Set(progress.badges);
    earned.delete("interview_ready");

    if (totalDone >= 1) earned.add("first_step");
    if (progress.fundamentals.length >= TOTALS.fundamentals) earned.add("fundamentals_pro");
    if (progress.concepts.length >= TOTALS.concepts) earned.add("mcu_architect");
    if (progress.experiments.length >= 5) earned.add("coder_5");
    if (progress.experiments.length >= TOTALS.experiments) earned.add("coder_10");
    if (progress.projects.length >= 5) earned.add("project_builder");
    if (overallPct >= 90) earned.add("embedded_engineer");

    progress.badges = Array.from(earned);
    return progress.badges;
  }

  function isLocalBackend() {
    return location.hostname === "127.0.0.1" || location.hostname === "localhost";
  }

  function syncProgressToBackend(progress) {
    try {
      if (typeof fetch !== "function" || location.protocol === "file:" || !isLocalBackend()) return;
      fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(progress)
      }).catch(() => {});
    } catch (_) {}
  }

  function hydrateProgressFromBackend() {
    try {
      if (typeof fetch !== "function" || location.protocol === "file:" || !isLocalBackend()) return;
      fetch("/api/progress", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((remote) => {
          if (!remote || typeof remote !== "object" || !remote.updatedAt) return;
          const local = getProgress();
          const localTs = local.updatedAt ? Date.parse(local.updatedAt) || 0 : 0;
          const remoteTs = Date.parse(remote.updatedAt) || 0;
          if (remoteTs > localTs) {
            const merged = normalizeProgress(remote);
            merged.badges = checkBadges(merged);
            merged.updatedAt = remote.updatedAt;
            try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(merged)); } catch (_) {}
            updateNavProgressPill(merged);
            window.dispatchEvent(new CustomEvent("circuitlab:progress-updated", { detail: merged }));
          }
        })
        .catch(() => {});
    } catch (_) {}
  }

  function saveProgress(p) {
    const progress = normalizeProgress(p);
    progress.badges = checkBadges(progress);
    progress.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch (_) {
      // Ignore storage quota errors
    }
    updateNavProgressPill(progress);
    syncProgressToBackend(progress);
    return progress;
  }

  function markComplete(category, id) {
    const progress = getProgress();
    if (!Array.isArray(progress[category])) {
      progress[category] = [];
    }
    const key = String(id);
    if (!progress[category].includes(key)) {
      progress[category].push(key);
    }
    return saveProgress(progress);
  }

  function isComplete(category, id) {
    const progress = getProgress();
    return Array.isArray(progress[category]) && progress[category].includes(String(id));
  }

  function saveQuizScore(quizId, score, total) {
    const progress = getProgress();
    const prev = progress.quizzes[quizId];
    const bestScore = prev && typeof prev.score === "number" ? Math.max(prev.score, score) : score;
    progress.quizzes[quizId] = {
      score: bestScore,
      lastScore: score,
      total: total,
      updatedAt: new Date().toISOString()
    };
    return saveProgress(progress);
  }

  function getStats() {
    const p = getProgress();
    const completedItems =
      p.concepts.length +
      p.fundamentals.length +
      p.experiments.length +
      p.projects.length;
    const totalItems =
      TOTALS.concepts + TOTALS.fundamentals + TOTALS.experiments + TOTALS.projects;
    const percent = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

    const quizKeys = Object.keys(p.quizzes);
    const quizzesPassed = quizKeys.filter((k) => {
      const q = p.quizzes[k];
      return q && q.total > 0 && q.score / q.total >= 0.8;
    }).length;

    return {
      concepts: { done: p.concepts.length, total: TOTALS.concepts },
      fundamentals: { done: p.fundamentals.length, total: TOTALS.fundamentals },
      experiments: { done: p.experiments.length, total: TOTALS.experiments },
      projects: { done: p.projects.length, total: TOTALS.projects },
      quizzes: { attempted: quizKeys.length, passed: quizzesPassed, total: TOTALS.quizzes },
      badges: p.badges.slice(),
      completedItems,
      totalItems,
      percent
    };
  }

  function resetProgress() {
    const fresh = defaultProgress();
    try {
      localStorage.removeItem(PROGRESS_KEY);
    } catch (_) {
      // Ignore
    }
    updateNavProgressPill(fresh);
    return fresh;
  }

  function exportProgress() {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        progress: getProgress(),
        stats: getStats()
      },
      null,
      2
    );
  }

  function updateThemeButtonIcon() {
    const btn = document.querySelector(".pnav-theme-btn");
    if (!btn) return;
    const isDark = document.documentElement.classList.contains("dark");
    btn.textContent = isDark ? "☀️" : "🌙";
    btn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    btn.title = isDark ? "Switch to light mode" : "Switch to dark mode";
  }

  function initTheme() {
    let saved = "light";
    try {
      saved = localStorage.getItem(THEME_KEY) || "light";
    } catch (_) {
      saved = "light";
    }
    if (saved === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    updateThemeButtonIcon();
    return saved;
  }

  function toggleTheme() {
    const isDark = document.documentElement.classList.toggle("dark");
    const theme = isDark ? "dark" : "light";
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (_) {
      // Ignore
    }
    updateThemeButtonIcon();
    return theme;
  }

  function updateNavProgressPill(progressOverride) {
    const pill = document.querySelector(".pnav-progress");
    if (!pill) return;
    const p = progressOverride || getProgress();
    const done =
      p.concepts.length +
      p.fundamentals.length +
      p.experiments.length +
      p.projects.length;
    const total =
      TOTALS.concepts + TOTALS.fundamentals + TOTALS.experiments + TOTALS.projects;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const pctEl = pill.querySelector(".pnav-progress-pct");
    const fillEl = pill.querySelector(".pnav-progress-fill");
    if (pctEl) pctEl.textContent = pct + "%";
    if (fillEl) fillEl.style.width = pct + "%";
  }

  function renderNav(activePage) {
    initTheme();

    const mount = document.getElementById("platform-nav-mount");
    const existing = document.querySelector("header.platform-nav");
    if (existing) existing.remove();

    const header = document.createElement("header");
    header.className = "platform-nav";

    const linksHtml = NAV_ITEMS.map((item) => {
      const isActive =
        activePage === item.key ||
        activePage === item.href ||
        (item.key === "learning" && ["concepts", "fundamentals"].includes(activePage)) ||
        (activePage && item.href.startsWith(activePage + "."));
      return `<a class="pnav-link${isActive ? " active" : ""}" href="${item.href}">${item.label}</a>`;
    }).join("");

    header.innerHTML = `
      <div class="pnav-left">
        <a class="pnav-brand" href="index.html" aria-label="CircuitLab Studio home">
          <span class="pnav-brand-dot"></span>
          <span>CircuitLab Studio</span>
        </a>
        <nav class="pnav-links" aria-label="Platform navigation">
          ${linksHtml}
        </nav>
      </div>
      <div class="pnav-right">
        <a class="pnav-progress" href="progress.html" title="View learning progress">
          <span>Mastery</span>
          <span class="pnav-progress-bar"><span class="pnav-progress-fill" style="width:0%"></span></span>
          <span class="pnav-progress-pct">0%</span>
        </a>
        <button type="button" class="pnav-theme-btn" aria-label="Toggle theme">🌙</button>
      </div>
    `;

    const themeBtn = header.querySelector(".pnav-theme-btn");
    if (themeBtn) {
      themeBtn.addEventListener("click", toggleTheme);
    }

    if (mount) {
      mount.innerHTML = "";
      mount.appendChild(header);
    } else if (document.body) {
      document.body.insertBefore(header, document.body.firstChild);
    }

    updateThemeButtonIcon();
    updateNavProgressPill();
    hydrateProgressFromBackend();
    return header;
  }

  function openInCircuitLab(config) {
    try {
      localStorage.setItem(PENDING_CIRCUIT_KEY, JSON.stringify(config));
    } catch (_) {
      // Ignore storage errors
    }
    window.location.href = "lab.html";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  const CPP_KEYWORDS = new Set([
    "if", "else", "for", "while", "do", "switch", "case", "default", "break",
    "continue", "return", "struct", "class", "enum", "typedef", "const",
    "static", "volatile", "extern", "inline", "sizeof", "true", "false",
    "nullptr", "NULL", "public", "private", "protected", "namespace", "using"
  ]);

  const CPP_TYPES = new Set([
    "void", "int", "long", "short", "char", "float", "double", "bool",
    "byte", "word", "String", "size_t", "uint8_t", "int8_t", "uint16_t",
    "int16_t", "uint32_t", "int32_t", "unsigned", "signed"
  ]);

  const CPP_FUNCTIONS = new Set([
    "setup", "loop", "pinMode", "digitalWrite", "digitalRead", "analogRead",
    "analogWrite", "delay", "delayMicroseconds", "millis", "micros",
    "attachInterrupt", "detachInterrupt", "digitalPinToInterrupt", "tone",
    "noTone", "map", "constrain", "pulseIn", "shiftOut", "Serial",
    "begin", "print", "println", "available", "read", "write", "Wire", "SPI"
  ]);

  function highlightCpp(code) {
    const src = String(code || "");
    const tokenRe =
      /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|^\s*#\s*[a-zA-Z_]\w*[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b0[xX][0-9a-fA-F]+\b|\b0[bB][01]+\b|\b\d+(?:\.\d+)?(?:[uUlLfF]+)?\b|\b[A-Za-z_]\w*\b)/gm;

    let out = "";
    let lastIndex = 0;
    let match;

    while ((match = tokenRe.exec(src)) !== null) {
      if (match.index > lastIndex) {
        out += escapeHtml(src.slice(lastIndex, match.index));
      }
      const tok = match[0];
      const escaped = escapeHtml(tok);

      if (tok.startsWith("//") || tok.startsWith("/*")) {
        out += `<span class="hl-com">${escaped}</span>`;
      } else if (/^\s*#/.test(tok)) {
        out += `<span class="hl-prep">${escaped}</span>`;
      } else if (tok.startsWith('"') || tok.startsWith("'")) {
        out += `<span class="hl-str">${escaped}</span>`;
      } else if (/^(?:0[xX]|0[bB]|\d)/.test(tok)) {
        out += `<span class="hl-num">${escaped}</span>`;
      } else if (CPP_KEYWORDS.has(tok)) {
        out += `<span class="hl-kw">${escaped}</span>`;
      } else if (CPP_TYPES.has(tok)) {
        out += `<span class="hl-type">${escaped}</span>`;
      } else if (CPP_FUNCTIONS.has(tok)) {
        out += `<span class="hl-fn">${escaped}</span>`;
      } else {
        out += escaped;
      }

      lastIndex = tokenRe.lastIndex;
    }

    if (lastIndex < src.length) {
      out += escapeHtml(src.slice(lastIndex));
    }

    return out;
  }

  let toastTimer = null;
  function showToast(msg) {
    if (!document.body) return;
    let el = document.querySelector(".platform-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "platform-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = String(msg || "");
    el.classList.add("visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("visible");
    }, 2600);
  }

  function initScrollReveals() {
    const targets = document.querySelectorAll(".reveal");
    if (!targets.length) return;
    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.05, rootMargin: "0px 0px -12px 0px" });
    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) el.classList.add("is-visible");
      else io.observe(el);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initScrollReveals);
  else initScrollReveals();

  const MINIMIZED_KEY = "circuitlab_minimized_v1";

  function readMinimizedMap() {
    try {
      const parsed = JSON.parse(localStorage.getItem(MINIMIZED_KEY) || "{}");
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeMinimizedMap(map) {
    try {
      localStorage.setItem(MINIMIZED_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function applySectionMinState(sec, btn, key, minimized, map) {
    sec.classList.toggle("is-minimized", minimized);
    btn.setAttribute("aria-expanded", String(!minimized));
    btn.textContent = minimized ? "+ Expand" : "− Minimize";
    btn.title = minimized ? "Expand this feature" : "Minimize this feature";
    if (key) {
      if (minimized) map[key] = true;
      else delete map[key];
      writeMinimizedMap(map);
    }
  }

  function initMinimizableSections(root = document) {
    const map = readMinimizedMap();
    const sections = root.querySelectorAll("[data-min-section]");
    sections.forEach((sec) => {
      if (sec.dataset.minReady === "1") return;
      sec.dataset.minReady = "1";
      const key = sec.dataset.minSection || "";
      const head =
        sec.querySelector(":scope > .min-head") ||
        sec.querySelector(":scope > header") ||
        sec.querySelector(":scope > .section-header") ||
        sec.querySelector(":scope > .blueprints-heading") ||
        sec.querySelector(":scope > .knowledge-heading") ||
        sec.querySelector(":scope > .fc-header") ||
        sec.querySelector(":scope > .tq-header") ||
        sec.querySelector(":scope > .code-toolbar") ||
        sec.querySelector(":scope > h2, :scope > h3, :scope > div:first-child");
      if (!head) return;

      let wrap = head;
      if (head.tagName === "H2" || head.tagName === "H3") {
        wrap = document.createElement("div");
        wrap.className = "min-section-header min-keep";
        sec.insertBefore(wrap, head);
        wrap.appendChild(head);
      } else {
        head.classList.add("min-keep");
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "min-toggle-btn";
      wrap.appendChild(btn);

      const startMin = Boolean(map[key]);
      applySectionMinState(sec, btn, key, startMin, map);

      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const cur = sec.classList.contains("is-minimized");
        const nextMap = readMinimizedMap();
        applySectionMinState(sec, btn, key, !cur, nextMap);
      });
    });

    root.querySelectorAll("[data-min-all-btn]").forEach((ctrl) => {
      if (ctrl.dataset.minBound === "1") return;
      ctrl.dataset.minBound = "1";
      ctrl.addEventListener("click", () => {
        const targetScope = document.querySelector(ctrl.dataset.minScope || "main") || document;
        const secs = Array.from(targetScope.querySelectorAll("[data-min-section]"));
        if (!secs.length) return;
        const allMin = secs.every((s) => s.classList.contains("is-minimized"));
        const targetState = !allMin;
        const nextMap = readMinimizedMap();
        secs.forEach((sec) => {
          const btn = sec.querySelector(".min-toggle-btn");
          if (btn) applySectionMinState(sec, btn, sec.dataset.minSection || "", targetState, nextMap);
        });
        ctrl.textContent = targetState ? "+ Expand All Sections" : "− Minimize Extra Sections";
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => initMinimizableSections());
  else initMinimizableSections();

  global.CircuitPlatform = {
    PROGRESS_KEY,
    THEME_KEY,
    PENDING_CIRCUIT_KEY,
    BADGES,
    TOTALS,
    getProgress,
    saveProgress,
    markComplete,
    isComplete,
    saveQuizScore,
    getStats,
    checkBadges,
    resetProgress,
    exportProgress,
    initTheme,
    toggleTheme,
    renderNav,
    openInCircuitLab,
    highlightCpp,
    showToast,
    initMinimizableSections
  };
})(window);
