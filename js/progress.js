(function () {
  "use strict";

  const CIRCUITS_STORAGE_KEY = "circuitlab_studio_v5";

  const LEARNING_PATHS = [
    {
      id: "beginner",
      level: "Beginner",
      badgeClass: "green",
      title: "Foundations & Digital I/O",
      desc: "Start with MCU fundamentals, Ohm's Law, resistor bands, digital I/O, and your first automated lamp.",
      steps: [
        {
          stage: "MCU Concepts",
          category: "concepts",
          itemIds: ["gpio", "signals", "memory"],
          title: "GPIO, Signals & Memory Map",
          desc: "Learn how push-pull pins, voltage logic levels, and Flash/SRAM work.",
          href: "concepts.html"
        },
        {
          stage: "Fundamentals",
          category: "fundamentals",
          itemIds: ["ohms", "series_parallel", "color_code"],
          title: "Ohm's Law, Dividers & Resistors",
          desc: "Calculate safe current-limiting resistors and clean reference dividers.",
          href: "fundamentals.html"
        },
        {
          stage: "Coding Lab",
          category: "experiments",
          itemIds: ["exp-1", "exp-2", "exp-3"],
          title: "Blink, Button Pull-Up & Traffic FSM",
          desc: "Write non-blocking digitalWrite, INPUT_PULLUP, and state machines.",
          href: "codelab.html"
        },
        {
          stage: "Industry Project",
          category: "projects",
          itemIds: ["led_controller", "night_lamp"],
          title: "Multi-Mode LED & Night Lamp",
          desc: "Combine LDR sensors, relay drivers, and PWM indicators in 3D.",
          href: "projects.html"
        }
      ]
    },
    {
      id: "intermediate",
      level: "Intermediate",
      badgeClass: "amber",
      title: "Sensors, Timers & Environmental Alarms",
      desc: "Master ADC sampling, PWM waveforms, external interrupts, and live thermal/smoke/soil sensor nodes.",
      steps: [
        {
          stage: "MCU Concepts",
          category: "concepts",
          itemIds: ["adc", "pwm", "interrupts", "protocols"],
          title: "ADC, PWM, Interrupts & I2C/SPI",
          desc: "Understand SAR quantization, ISR latency, and shared bus pull-ups.",
          href: "concepts.html"
        },
        {
          stage: "Fundamentals",
          category: "fundamentals",
          itemIds: ["kirchhoff", "rc", "diodes_transistors", "digital"],
          title: "Kirchhoff, RC Filters & Transistor Drivers",
          desc: "Condition noisy analog signals and protect pins from inductive spikes.",
          href: "fundamentals.html"
        },
        {
          stage: "Coding Lab",
          category: "experiments",
          itemIds: ["exp-4", "exp-5", "exp-6", "exp-11"],
          title: "PWM Dimming, ADC Pot, DHT22 & Agarbatti",
          desc: "Read analog/digital sensors, light virtual Agarbatti, and sound alarms.",
          href: "codelab.html"
        },
        {
          stage: "Industry Project",
          category: "projects",
          itemIds: ["digital_thermometer", "plant_watering_node", "agarbatti_smoke_alarm"],
          title: "Thermometer, Plant Jar & Agarbatti Monitor",
          desc: "Simulate Water Jar soil absorption, Agarbatti smoke alerts, and hysteresis.",
          href: "projects.html"
        }
      ]
    },
    {
      id: "advanced",
      level: "Advanced",
      badgeClass: "red",
      title: "Real-Time Architecture & Precision Systems",
      desc: "Tackle hardware timers, pin multiplexing, switch debouncing, FreeRTOS tasks, and comms.",
      steps: [
        {
          stage: "MCU Concepts",
          category: "concepts",
          itemIds: ["timers", "pinconfig", "pullup", "debounce"],
          title: "Timers, Pin MUX, Pull-Ups & Debounce",
          desc: "Configure deterministic tick timers, open-drain lines, and clean transitions.",
          href: "concepts.html"
        },
        {
          stage: "Fundamentals",
          category: "fundamentals",
          itemIds: ["vi", "logic_gates", "boolean", "opamp"],
          title: "I-V Curves, Logic Gates, Boolean & Op-Amps",
          desc: "Design analog comparators, combinational logic, and safe pin loading.",
          href: "fundamentals.html"
        },
        {
          stage: "Coding Lab",
          category: "experiments",
          itemIds: ["exp-7", "exp-8", "exp-9", "exp-10"],
          title: "Ultrasonic, Servo Kinematics, OLED & UART",
          desc: "Drive servos, decode time-of-flight pulses, and parse host frames.",
          href: "codelab.html"
        },
        {
          stage: "Industry Project",
          category: "projects",
          itemIds: ["smart_home", "sensor_dashboard", "energy_meter", "rtos_scheduler"],
          title: "Smart Room, Energy Meter & FreeRTOS Node",
          desc: "Deploy multitasking firmware with structured telemetry and interlocks.",
          href: "projects.html"
        }
      ]
    }
  ];

  const CATEGORY_META = {
    basic: { label: "Basic I/O", chipClass: "teal" },
    sensor: { label: "Sensor", chipClass: "green" },
    display: { label: "Display", chipClass: "amber" },
    motor: { label: "Motor", chipClass: "red" }
  };

  let activePathFilter = "all";
  let activeCompCategory = "all";
  let compSearchQuery = "";

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatProps(props) {
    if (!props || typeof props !== "object") return "None";
    return Object.entries(props)
      .map(([k, v]) => {
        const val = Array.isArray(v)
          ? `[${v.length} items]`
          : typeof v === "string"
            ? `"${v}"`
            : String(v);
        return `${k}: ${val}`;
      })
      .join(" · ");
  }

  function renderHeroAndDashboard() {
    const stats = CircuitPlatform.getStats();
    const progress = CircuitPlatform.getProgress();

    const ringEl = document.getElementById("mastery-ring");
    const pctEl = document.getElementById("mastery-pct");
    const summaryEl = document.getElementById("mastery-summary");
    const subEl = document.getElementById("mastery-sub");
    const updatedEl = document.getElementById("last-updated-chip");

    if (ringEl) ringEl.style.setProperty("--pct", String(stats.percent));
    if (pctEl) pctEl.textContent = stats.percent + "%";
    if (summaryEl) {
      summaryEl.textContent = `${stats.completedItems} / ${stats.totalItems} Modules`;
    }
    if (subEl) {
      let quizDone = 0;
      try {
        const kc = JSON.parse(localStorage.getItem("circuitlab_knowledge_checks_v1") || "{}");
        if (kc.moderate !== undefined) quizDone++;
        if (kc.advanced !== undefined) quizDone++;
      } catch (_) {}
      subEl.textContent = `${stats.badges.length} / ${CircuitPlatform.BADGES.length} Badges · ${quizDone} / 2 Coding Quizzes`;
    }
    const heroPartEl = document.getElementById("hero-part-count");
    if (heroPartEl && window.CIRCUIT_COMPONENTS) {
      heroPartEl.textContent = String(Object.keys(window.CIRCUIT_COMPONENTS).length);
    }
    if (updatedEl) {
      updatedEl.textContent = progress.updatedAt
        ? "Updated " + new Date(progress.updatedAt).toLocaleDateString()
        : "Not started yet";
    }

    const tracks = [
      {
        icon: "📚",
        title: "Electronics & MCU Learning",
        done: stats.concepts.done + stats.fundamentals.done,
        total: stats.concepts.total + stats.fundamentals.total,
        sub: "Circuits, components, GPIO, buses, and timers",
        href: "learning.html",
        cta: "Open Learning Path"
      },
      {
        icon: "💻",
        title: "Coding Lab Experiments",
        done: stats.experiments.done,
        total: stats.experiments.total,
        sub: "Hands-on Arduino/C++ firmware labs",
        href: "codelab.html",
        cta: "Open Coding Lab"
      },
      {
        icon: "🏭",
        title: "Industry Projects",
        done: stats.projects.done,
        total: stats.projects.total,
        sub: "End-to-end 3D hardware builds",
        href: "projects.html",
        cta: "Open Projects"
      },
    ];

    const grid = document.getElementById("dashboard-grid");
    if (!grid) return;

    grid.innerHTML = tracks
      .map((t) => {
        const pct = t.total > 0 ? Math.round((t.done / t.total) * 100) : 0;
        return `
          <article class="card stat-card">
            <div class="stat-card-top">
              <div class="stat-card-title">${t.icon} ${escapeHtml(t.title)}</div>
              <span class="stat-count">${t.done}/${t.total}</span>
            </div>
            <div class="progress-bar-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-bar-fill" style="width: ${pct}%"></div>
            </div>
            <div class="stat-sub">${escapeHtml(t.sub)} (${pct}%)</div>
            <div>
              <a class="btn btn-secondary btn-sm" href="${t.href}">${escapeHtml(t.cta)} →</a>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function isStepComplete(step, progress) {
    const completedList = Array.isArray(progress[step.category]) ? progress[step.category] : [];
    const matchedIds = step.itemIds.filter((id) => completedList.includes(id));
    if (matchedIds.length > 0) {
      return {
        done: matchedIds.length === step.itemIds.length,
        partial: matchedIds.length,
        total: step.itemIds.length
      };
    }
    // Fallback check against category progress count so progress reflects even if IDs differ
    return {
      done: false,
      partial: 0,
      total: step.itemIds.length,
      categoryDone: completedList.length
    };
  }

  function renderLearningPaths() {
    const grid = document.getElementById("paths-grid");
    if (!grid) return;

    const progress = CircuitPlatform.getProgress();
    const visiblePaths =
      activePathFilter === "all"
        ? LEARNING_PATHS
        : LEARNING_PATHS.filter((p) => p.id === activePathFilter);

    grid.innerHTML = visiblePaths
      .map((path) => {
        const stepStates = path.steps.map((s) => isStepComplete(s, progress));
        const completedSteps = stepStates.filter((st) => st.done).length;
        const pathPct = Math.round((completedSteps / path.steps.length) * 100);

        const stepsHtml = path.steps
          .map((step, idx) => {
            const st = stepStates[idx];
            const statusText = st.done
              ? "Completed"
              : st.partial > 0
                ? `${st.partial}/${st.total} done`
                : st.categoryDone > 0
                  ? `${st.categoryDone} in ${step.stage}`
                  : "Not started";
            return `
              <div class="path-step ${st.done ? "done" : ""}">
                <div class="path-step-info">
                  <span class="path-step-num">${st.done ? "✓" : idx + 1}</span>
                  <div>
                    <div class="path-step-title">${escapeHtml(step.stage)}: ${escapeHtml(step.title)}</div>
                    <div class="path-step-meta">${escapeHtml(step.desc)} · <strong>${escapeHtml(statusText)}</strong></div>
                  </div>
                </div>
                <a class="btn btn-secondary btn-sm" href="${step.href}">Go →</a>
              </div>
            `;
          })
          .join("");

        return `
          <article class="card path-card">
            <div class="path-header">
              <div>
                <span class="badge-chip ${path.badgeClass}" style="margin-bottom: 6px;">${escapeHtml(path.level)} Track</span>
                <h3>${escapeHtml(path.title)}</h3>
                <p class="path-desc">${escapeHtml(path.desc)}</p>
              </div>
              <span class="badge-chip teal">${completedSteps}/${path.steps.length}</span>
            </div>
            <div class="progress-bar-track">
              <div class="progress-bar-fill" style="width: ${pathPct}%"></div>
            </div>
            <div class="path-steps">${stepsHtml}</div>
          </article>
        `;
      })
      .join("");
  }

  function renderBadges() {
    const grid = document.getElementById("badges-grid");
    const countChip = document.getElementById("badges-count-chip");
    if (!grid) return;

    const progress = CircuitPlatform.getProgress();
    const earnedSet = new Set(progress.badges || []);
    const allBadges = CircuitPlatform.BADGES || [];
    const unlockedCount = allBadges.filter((b) => earnedSet.has(b.id)).length;

    if (countChip) {
      countChip.textContent = `${unlockedCount} / ${allBadges.length} Unlocked`;
    }

    grid.innerHTML = allBadges
      .map((badge) => {
        const unlocked = earnedSet.has(badge.id);
        return `
          <article class="card badge-card ${unlocked ? "unlocked" : "locked"}">
            <div class="badge-top">
              <span class="badge-icon" aria-hidden="true">${badge.icon}</span>
              <span class="badge-chip ${unlocked ? "green" : ""}">
                ${unlocked ? "✓ Unlocked" : "🔒 Locked"}
              </span>
            </div>
            <h3 class="badge-title">${escapeHtml(badge.title)}</h3>
            <p class="badge-desc">${escapeHtml(badge.desc)}</p>
          </article>
        `;
      })
      .join("");
  }

  function renderComponents() {
    const grid = document.getElementById("comp-grid");
    const countChip = document.getElementById("comp-count-chip");
    if (!grid) return;

    const allComponents = Object.values(window.CIRCUIT_COMPONENTS || {});
    const query = compSearchQuery.trim().toLowerCase();

    const filtered = allComponents.filter((comp) => {
      if (activeCompCategory !== "all" && comp.category !== activeCompCategory) {
        return false;
      }
      if (!query) return true;
      const pinText = (comp.pins || []).map((p) => `${p.id} ${p.label}`).join(" ");
      const propText = Object.keys(comp.defaultProps || {}).join(" ");
      const haystack = `${comp.name} ${comp.type} ${comp.category} ${comp.sub} ${pinText} ${propText}`.toLowerCase();
      return haystack.includes(query);
    });

    if (countChip) {
      countChip.textContent = `${filtered.length} of ${allComponents.length} Components`;
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          No components matched "<strong>${escapeHtml(compSearchQuery)}</strong>". Try clearing the search or switching category.
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered
      .map((comp) => {
        const meta = CATEGORY_META[comp.category] || { label: comp.category, chipClass: "" };
        const pinsHtml = (comp.pins || [])
          .map((p) => `<span class="pin-chip">${escapeHtml(p.label)}</span>`)
          .join("");
        const propsText = formatProps(comp.defaultProps);

        return `
          <article class="card comp-card">
            <div class="comp-card-head">
              <div class="comp-ident">
                <div class="comp-icon" aria-hidden="true">${comp.icon}</div>
                <div>
                  <h3 class="comp-name">${escapeHtml(comp.name)}</h3>
                  <div class="comp-sub">${escapeHtml(comp.sub)} · <code>${escapeHtml(comp.type)}</code></div>
                </div>
              </div>
              <span class="badge-chip ${meta.chipClass}">${escapeHtml(meta.label)}</span>
            </div>
            <div>
              <div class="comp-block-label">Pins (${(comp.pins || []).length})</div>
              <div class="pin-list">${pinsHtml}</div>
            </div>
            <div>
              <div class="comp-block-label">Default Properties</div>
              <div class="prop-list">${escapeHtml(propsText)}</div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function updateCircuitsCount() {
    const chip = document.getElementById("circuits-count-chip");
    if (!chip) return;
    try {
      const raw = localStorage.getItem(CIRCUITS_STORAGE_KEY);
      if (!raw) {
        chip.textContent = "0 Saved 3D Circuits";
        return;
      }
      const parsed = JSON.parse(raw);
      const count = Array.isArray(parsed)
        ? parsed.length
        : parsed && typeof parsed === "object"
          ? Object.keys(parsed).length
          : 0;
      chip.textContent = `${count} Saved 3D Circuit${count === 1 ? "" : "s"}`;
    } catch (_) {
      chip.textContent = "0 Saved 3D Circuits";
    }
  }

  function downloadJson(filename, contentStr) {
    const blob = new Blob([contentStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function bindEvents() {
    const pathTabs = document.getElementById("path-filter-tabs");
    if (pathTabs) {
      pathTabs.addEventListener("click", (e) => {
        const btn = e.target.closest(".pill-tab");
        if (!btn) return;
        activePathFilter = btn.dataset.path || "all";
        pathTabs.querySelectorAll(".pill-tab").forEach((t) => t.classList.remove("active"));
        btn.classList.add("active");
        renderLearningPaths();
      });
    }

    const compTabs = document.getElementById("comp-category-tabs");
    if (compTabs) {
      compTabs.addEventListener("click", (e) => {
        const btn = e.target.closest(".pill-tab");
        if (!btn) return;
        activeCompCategory = btn.dataset.cat || "all";
        compTabs.querySelectorAll(".pill-tab").forEach((t) => t.classList.remove("active"));
        btn.classList.add("active");
        renderComponents();
      });
    }

    const searchInput = document.getElementById("comp-search");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        compSearchQuery = e.target.value || "";
        renderComponents();
      });
    }

    const exportProgressBtn = document.getElementById("btn-export-progress");
    if (exportProgressBtn) {
      exportProgressBtn.addEventListener("click", () => {
        const dateTag = new Date().toISOString().slice(0, 10);
        downloadJson(`circuitlab-progress-${dateTag}.json`, CircuitPlatform.exportProgress());
        CircuitPlatform.showToast("Progress JSON exported!");
      });
    }

    const importBtn = document.getElementById("btn-import-progress");
    const importInput = document.getElementById("input-import-progress");
    if (importBtn && importInput) {
      importBtn.addEventListener("click", () => importInput.click());
      importInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || "{}"));
            const payload = parsed && parsed.progress ? parsed.progress : parsed;
            if (!payload || typeof payload !== "object") {
              throw new Error("Invalid progress format");
            }
            CircuitPlatform.saveProgress(payload);
            renderAll();
            CircuitPlatform.showToast("Progress restored successfully!");
          } catch (_) {
            CircuitPlatform.showToast("Invalid JSON file. Could not restore progress.");
          } finally {
            importInput.value = "";
          }
        };
        reader.readAsText(file);
      });
    }

    const exportCircuitsBtn = document.getElementById("btn-export-circuits");
    if (exportCircuitsBtn) {
      exportCircuitsBtn.addEventListener("click", () => {
        let raw = null;
        try {
          raw = localStorage.getItem(CIRCUITS_STORAGE_KEY);
        } catch (_) {
          raw = null;
        }
        if (!raw) {
          CircuitPlatform.showToast("No saved 3D circuits found in circuitlab_studio_v5.");
          return;
        }
        let parsed = null;
        try {
          parsed = JSON.parse(raw);
        } catch (_) {
          parsed = raw;
        }
        const dateTag = new Date().toISOString().slice(0, 10);
        const out = JSON.stringify(
          {
            storageKey: CIRCUITS_STORAGE_KEY,
            exportedAt: new Date().toISOString(),
            circuits: parsed
          },
          null,
          2
        );
        downloadJson(`circuitlab-circuits-${dateTag}.json`, out);
        CircuitPlatform.showToast("Saved 3D circuits exported!");
      });
    }

    const resetBtn = document.getElementById("btn-reset-progress");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        const ok = window.confirm(
          "Reset all learning progress, quiz scores, and unlocked badges? Saved 3D circuits will not be deleted."
        );
        if (!ok) return;
        CircuitPlatform.resetProgress();
        renderAll();
        CircuitPlatform.showToast("Learning progress has been reset.");
      });
    }
  }

  function renderAll() {
    renderHeroAndDashboard();
    renderLearningPaths();
    renderBadges();
    renderComponents();
    updateCircuitsCount();
  }

  document.addEventListener("DOMContentLoaded", () => {
    CircuitPlatform.renderNav("progress");
    const totalComps = Object.keys(window.CIRCUIT_COMPONENTS || {}).length;
    const allBtn = document.querySelector('#comp-category-tabs [data-cat="all"]');
    if (allBtn && totalComps > 0) allBtn.textContent = `All (${totalComps})`;
    bindEvents();
    renderAll();
  });
})();
