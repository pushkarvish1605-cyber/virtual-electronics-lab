(function () {
  "use strict";

  const LESSONS = [
    {
      id: "ohms",
      num: "01",
      title: "Ohm's Law",
      short: "V = I · R",
      badge: "Core Law",
      desc: "Ohm's Law defines the linear relationship between voltage (V), current (I), and resistance (R) in a conductor. Power dissipated as heat is P = V · I.",
      formula: "V = I × R   |   I = V / R   |   R = V / I   |   P = V × I = I²R"
    },
    {
      id: "kirchhoff",
      num: "02",
      title: "Kirchhoff's Laws",
      short: "KVL & KCL",
      badge: "Circuit Analysis",
      desc: "Kirchhoff's Voltage Law (KVL) states the sum of voltages around any closed loop equals zero. Kirchhoff's Current Law (KCL) states total current entering a node equals total current leaving.",
      formula: "KVL: Σ V_loop = 0   |   KCL: Σ I_in = Σ I_out"
    },
    {
      id: "vi",
      num: "03",
      title: "Voltage, Current & Power",
      short: "MCU Safety",
      badge: "Power & Safety",
      desc: "Voltage is electrical pressure (like water height), current is charge flow rate, and power is energy transfer per second. Always verify load current stays within microcontroller GPIO pin limits.",
      formula: "P = V × I   |   I_load = V_pin / R_load"
    },
    {
      id: "series_parallel",
      num: "04",
      title: "Series & Parallel Circuits",
      short: "R_eq Network",
      badge: "Networks",
      desc: "Resistors in series share the same current and their resistances add directly. Resistors in parallel share the same voltage and their conductances add, lowering total equivalent resistance.",
      formula: "Series: R_eq = R₁ + R₂ + R₃   |   Parallel: 1/R_eq = 1/R₁ + 1/R₂ + 1/R₃"
    },
    {
      id: "color_code",
      num: "05",
      title: "Resistor Color Code Decoder",
      short: "4 & 5 Band",
      badge: "Components",
      desc: "Axial resistors use colored bands to encode significant digits, a decimal multiplier, and tolerance. Click bands below to decode 4-band or 5-band resistors instantly.",
      formula: "4-Band: (D₁D₂) × 10^M ± Tol   |   5-Band: (D₁D₂D₃) × 10^M ± Tol"
    },
    {
      id: "rc",
      num: "06",
      title: "RC Circuits & Time Constant",
      short: "τ = R · C",
      badge: "Transient",
      desc: "A resistor-capacitor (RC) pair charges and discharges exponentially. One time constant τ = R·C is the time to reach 63.2% of the final voltage; after 5τ the capacitor is 99.3% settled.",
      formula: "τ = R × C   |   Charge: Vc(t) = Vs(1 - e^(-t/τ))   |   Discharge: Vc(t) = Vs·e^(-t/τ)"
    },
    {
      id: "diodes_transistors",
      num: "07",
      title: "Diodes, LEDs & Transistors",
      short: "LED / BJT",
      badge: "Semiconductors",
      desc: "Diodes conduct primarily in one direction after exceeding forward voltage Vf. LEDs require a series current-limiting resistor, while NPN BJTs act as current-controlled low-side switches.",
      formula: "R_led = (Vs - Vf) / If   |   Ib = (Vin - 0.7V) / Rb   |   Ic = min(β·Ib, Ic_sat)"
    },
    {
      id: "logic_gates",
      num: "08",
      title: "Logic Gates Simulator",
      short: "7 Gates",
      badge: "Digital Logic",
      desc: "Logic gates implement Boolean functions on binary voltage levels (LOW = 0, HIGH = 1). Toggle inputs A and B to inspect live gate behavior and truth tables.",
      formula: "AND: A·B | OR: A+B | NOT: A̅ | NAND: (A·B)̅ | NOR: (A+B)̅ | XOR: A⊕B | XNOR: (A⊕B)̅"
    },
    {
      id: "boolean",
      num: "09",
      title: "Boolean Algebra & De Morgan's",
      short: "Truth Tables",
      badge: "Boolean Math",
      desc: "Boolean algebra simplifies digital logic circuits. De Morgan's Laws show how negation distributes across AND/OR by flipping the operator.",
      formula: "!(A && B) ≡ !A || !B   |   !(A || B) ≡ !A && !B"
    },
    {
      id: "digital",
      num: "10",
      title: "Digital Electronics",
      short: "Bin / Hex / FF",
      badge: "Number Systems",
      desc: "Microcontrollers store data in binary bits grouped into nibbles and bytes (hexadecimal). Sequential elements like SR latches and D flip-flops store 1 bit of state across clock cycles.",
      formula: "Byte = 8 bits (0..255 / 0x00..0xFF)   |   D Flip-Flop: Q_next = D on ↑CLK"
    },
    {
      id: "opamp",
      num: "11",
      title: "Basic Op-Amp Circuits",
      short: "Gain & Clip",
      badge: "Analog ICs",
      desc: "Operational amplifiers use negative feedback to set precise voltage gain Av. If the amplified output tries to exceed the supply rails ±Vcc, the waveform clips (saturates).",
      formula: "Inverting: Av = -Rf / Rin   |   Non-Inverting: Av = 1 + Rf / Rin"
    }
  ];

  let activeLessonId = "ohms";

  // Persistent interactive state per lesson
  const state = {
    ohms: { solveFor: "I", V: 5, R: 220, I: 5 / 220 },
    kirchhoff: { mode: "kvl", Vs: 12, R1: 100, R2: 220, R3: 330, Iin: 120 },
    vi: { mcu: "arduino", Rload: 330, pipeV: 5, pipeR: 250 },
    series_parallel: { topo: "series", count3: true, Vs: 12, R1: 100, R2: 220, R3: 470 },
    color_code: { bands: 4, b1: 4, b2: 7, b3: 0, mult: 2, tol: 5 },
    rc: { mode: "charge", Vs: 5, R: 10000, C_uF: 100, probeTau: 1.0 },
    diodes_transistors: {
      tab: "led",
      ledVs: 5,
      ledPreset: "red",
      ledVf: 1.8,
      ledIf: 15,
      diodeType: "si",
      diodeV: 0.72,
      bjtVcc: 12,
      bjtVin: 5,
      bjtRc: 100,
      bjtRb: 1000,
      bjtBeta: 100
    },
    logic_gates: { gate: "AND", A: 1, B: 0 },
    boolean: {
      vars: 2,
      expr: "!(A && B)",
      demorgan: true
    },
    digital: {
      val: 42,
      opB: 15,
      bitwiseOp: "AND",
      ffMode: "dff",
      srS: 0,
      srR: 0,
      srQ: 1,
      dffD: 1,
      dffQ: 0
    },
    opamp: {
      mode: "noninv",
      Rin: 10,
      Rf: 47,
      Vin: 1.0,
      Vcc: 5.0
    }
  };

  // --- Formatting Helpers ---
  function fmtResistance(ohms) {
    if (!isFinite(ohms)) return "∞ Ω";
    if (ohms >= 1e6) return (ohms / 1e6).toFixed(2).replace(/\.00$/, "") + " MΩ";
    if (ohms >= 1e3) return (ohms / 1e3).toFixed(2).replace(/\.00$/, "") + " kΩ";
    return ohms.toFixed(ohms < 10 ? 2 : 1).replace(/\.00$/, "") + " Ω";
  }

  function fmtCurrent(amps) {
    if (!isFinite(amps)) return "∞ A";
    const abs = Math.abs(amps);
    if (abs < 0.001) return (amps * 1e6).toFixed(1) + " µA";
    if (abs < 1) return (amps * 1e3).toFixed(2) + " mA";
    return amps.toFixed(3) + " A";
  }

  function fmtPower(watts) {
    if (!isFinite(watts)) return "∞ W";
    if (watts < 1) return (watts * 1e3).toFixed(1) + " mW";
    return watts.toFixed(3) + " W";
  }

  function fmtTime(sec) {
    if (sec < 1e-3) return (sec * 1e6).toFixed(1) + " µs";
    if (sec < 1) return (sec * 1e3).toFixed(1) + " ms";
    return sec.toFixed(2) + " s";
  }

  function fmtFreq(hz) {
    if (hz >= 1e6) return (hz / 1e6).toFixed(2) + " MHz";
    if (hz >= 1e3) return (hz / 1e3).toFixed(2) + " kHz";
    return hz.toFixed(2) + " Hz";
  }

  function getThemeColors() {
    const cs = getComputedStyle(document.documentElement);
    const dark = document.documentElement.classList.contains("dark");
    return {
      dark,
      bg: cs.getPropertyValue("--bg-panel").trim() || (dark ? "#182026" : "#fffdf8"),
      subtle: cs.getPropertyValue("--bg-subtle").trim() || (dark ? "#1e2933" : "#f9f6ee"),
      border: cs.getPropertyValue("--border").trim() || (dark ? "#2c3844" : "#e2dac8"),
      text: cs.getPropertyValue("--text-main").trim() || (dark ? "#f1f5f9" : "#1c1917"),
      muted: cs.getPropertyValue("--text-muted").trim() || (dark ? "#94a3b8" : "#57534e"),
      teal: cs.getPropertyValue("--accent-teal").trim() || (dark ? "#2dd4bf" : "#00878f"),
      blue: cs.getPropertyValue("--accent-blue").trim() || (dark ? "#38bdf8" : "#0284c7"),
      amber: cs.getPropertyValue("--accent-amber").trim() || (dark ? "#fbbf24" : "#d97706"),
      red: cs.getPropertyValue("--accent-red").trim() || (dark ? "#fb7185" : "#e11d48"),
      green: cs.getPropertyValue("--accent-green").trim() || (dark ? "#4ade80" : "#16a34a")
    };
  }

  function setupHiDPICanvas(canvas) {
    if (!canvas) return null;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(260, Math.floor(rect.width));
    const h = Math.max(180, Math.floor(rect.height));
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  // --- Progress & Sidebar ---
  function updateProgressUI() {
    const stats = window.CircuitPlatform ? CircuitPlatform.getStats() : { fundamentals: { done: 0, total: 11 } };
    const done = stats.fundamentals.done;
    const total = stats.fundamentals.total || LESSONS.length;
    const pct = Math.round((done / total) * 100);

    const textEl = document.getElementById("fund-progress-text");
    const fillEl = document.getElementById("fund-progress-fill");
    const sideCount = document.getElementById("sidebar-done-count");
    if (textEl) textEl.textContent = `${done} / ${total}`;
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (sideCount) sideCount.textContent = `${done}/${total}`;
  }

  function renderSidebar() {
    const list = document.getElementById("lesson-nav-list");
    if (!list) return;
    list.innerHTML = LESSONS.map((l) => {
      const done = window.CircuitPlatform ? CircuitPlatform.isComplete("fundamentals", l.id) : false;
      const active = l.id === activeLessonId;
      return `
        <button type="button" class="lesson-nav-item${active ? " active" : ""}" data-lesson="${l.id}">
          <span class="lesson-nav-num">${l.num}</span>
          <span class="lesson-nav-meta">
            <span class="lesson-nav-title">${l.title}</span>
            <span class="lesson-nav-sub">${l.short}</span>
          </span>
          <span class="lesson-done-dot" aria-label="${done ? "Completed" : ""}">${done ? "✓" : ""}</span>
        </button>
      `;
    }).join("");

    list.querySelectorAll(".lesson-nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeLessonId = btn.dataset.lesson;
        if (history.replaceState) {
          history.replaceState(null, "", "#" + activeLessonId);
        }
        renderSidebar();
        renderActiveLesson();
      });
    });
    updateProgressUI();
  }

  // --- Lesson Renderers ---
  function renderActiveLesson() {
    const main = document.getElementById("lesson-main");
    if (!main) return;
    const idx = LESSONS.findIndex((l) => l.id === activeLessonId);
    const lesson = LESSONS[idx >= 0 ? idx : 0];
    const done = window.CircuitPlatform ? CircuitPlatform.isComplete("fundamentals", lesson.id) : false;

    const prevLesson = idx > 0 ? LESSONS[idx - 1] : null;
    const nextLesson = idx < LESSONS.length - 1 ? LESSONS[idx + 1] : null;

    main.innerHTML = `
      <article class="card">
        <div class="lesson-header-top">
          <div class="lesson-title-wrap">
            <span class="badge-chip teal">Module ${lesson.num} • ${lesson.badge}</span>
            <h2>${lesson.title}</h2>
          </div>
          <button type="button" id="mark-complete-btn" class="btn ${done ? "complete-btn completed" : "btn-primary complete-btn"}">
            ${done ? "✓ Completed" : "✓ Mark Lesson Completed"}
          </button>
        </div>
        <p class="lesson-desc">${lesson.desc}</p>
        <div class="formula-box">${lesson.formula}</div>
      </article>

      <article class="card" id="lesson-lab-card"></article>

      <article class="card">
        <h3 style="margin:0 0 8px;font-size:15px;">📚 Recommended Datasheets &amp; Guides for ${lesson.title}</h3>
        <div class="course-resource-grid" style="margin-top:8px;">
          ${(
            ({
              ohms: [
                ["SparkFun: Voltage, Current & Ohm's Law", "https://learn.sparkfun.com/tutorials/voltage-current-resistance-and-ohms-law", "Interactive voltage, current & resistance intuition"],
                ["Khan Academy: Electrical Circuit Analysis", "https://www.khanacademy.org/science/electrical-engineering/ee-circuit-analysis-topic", "Worked DC voltage and current problems"]
              ],
              kirchhoff: [
                ["Khan Academy Circuit Node & Loop Analysis", "https://www.khanacademy.org/science/electrical-engineering/ee-circuit-analysis-topic", "Free step-by-step KVL & KCL practice sets"],
                ["SparkFun: Voltage Dividers", "https://learn.sparkfun.com/tutorials/voltage-dividers", "Kirchhoff voltage drop applications"]
              ],
              vi: [
                ["ESP32 GPIO Current & Electrical Specs", "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html", "Preventing pin over-current burnout"],
                ["Arduino Pin Current Guidelines", "https://docs.arduino.cc/learn/microcontrollers/digital-pins/", "Sink vs source limits (20 mA recommended)"]
              ],
              series_parallel: [
                ["Khan Academy: Resistor Networks", "https://www.khanacademy.org/science/electrical-engineering/ee-circuit-analysis-topic", "Equivalent resistance derivations"],
                ["SparkFun Voltage Divider Guide", "https://learn.sparkfun.com/tutorials/voltage-dividers", "Dropping 5V sensors to 3.3V safely"]
              ],
              color_code: [
                ["SparkFun: Resistor & Ohm's Law Basics", "https://learn.sparkfun.com/tutorials/voltage-current-resistance-and-ohms-law", "Resistor selection & power limits"],
                ["Arduino Built-In Examples (Button Pull-Up)", "https://docs.arduino.cc/built-in-examples/", "Common 220Ω & 10kΩ lab resistor values"]
              ],
              rc: [
                ["Texas Instruments Low-Pass Filter App Note (PDF)", "https://www.ti.com/lit/an/sloa024b/sloa024b.pdf", "Analog anti-aliasing & PWM DAC stages"],
                ["Arduino Analog Output & PWM Filter Notes", "https://docs.arduino.cc/learn/microcontrollers/analog-output/", "Duty cycle averaging with RC circuits"]
              ],
              diodes_transistors: [
                ["Using 2N2222 / MOSFET Drivers with MCUs", "https://learn.sparkfun.com/tutorials/transistors", "Driving relays, buzzers & high-load LEDs"],
                ["Arduino Learn: Hardware & Component Guides", "https://docs.arduino.cc/learn/", "Inductive load safety and driver stages"]
              ]
            })[lesson.id] || [
              ["SparkFun: Voltage, Current & Ohm's Law", "https://learn.sparkfun.com/tutorials/voltage-current-resistance-and-ohms-law", "Interactive core electronics foundations"],
              ["Arduino Official Learning Guides", "https://docs.arduino.cc/learn/", "Hands-on circuit building blocks"],
              ["TI Op-Amp & Analog Design Handbook (PDF)", "https://www.ti.com/lit/an/sloa024b/sloa024b.pdf", "Deep dives on analog stages & comparators"]
            ]
          ).map(([title, href, note]) => `<a href="${href}" target="_blank" rel="noopener noreferrer" style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--bg-subtle);text-decoration:none;color:var(--text-main);"><span><strong style="display:block;font-size:13px;color:var(--accent-teal-dark);">${title}</strong><small style="color:var(--text-muted);">${note}</small></span><span aria-hidden="true">↗</span></a>`).join("")}
        </div>
      </article>

      <div class="lesson-footer-nav">
        ${prevLesson ? `<button type="button" class="btn btn-secondary" data-nav="${prevLesson.id}">← ${prevLesson.num}. ${prevLesson.title}</button>` : `<span></span>`}
        ${nextLesson ? `<button type="button" class="btn btn-primary" data-nav="${nextLesson.id}">${nextLesson.num}. ${nextLesson.title} →</button>` : `<span></span>`}
      </div>
    `;

    const completeBtn = document.getElementById("mark-complete-btn");
    if (completeBtn) {
      completeBtn.addEventListener("click", () => {
        if (window.CircuitPlatform) {
          CircuitPlatform.markComplete("fundamentals", lesson.id);
          CircuitPlatform.showToast(`Marked "${lesson.title}" completed!`);
        }
        renderSidebar();
        completeBtn.className = "btn complete-btn completed";
        completeBtn.textContent = "✓ Completed";
      });
    }

    main.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeLessonId = btn.dataset.nav;
        if (history.replaceState) {
          history.replaceState(null, "", "#" + activeLessonId);
        }
        renderSidebar();
        renderActiveLesson();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    const lab = document.getElementById("lesson-lab-card");
    const renderers = {
      ohms: renderOhms,
      kirchhoff: renderKirchhoff,
      vi: renderVI,
      series_parallel: renderSeriesParallel,
      color_code: renderColorCode,
      rc: renderRC,
      diodes_transistors: renderDiodesTransistors,
      logic_gates: renderLogicGates,
      boolean: renderBoolean,
      digital: renderDigital,
      opamp: renderOpAmp
    };
    if (renderers[lesson.id]) {
      renderers[lesson.id](lab);
    }
  }

  // =========================================================================
  // 1. OHM'S LAW
  // =========================================================================
  function renderOhms(container) {
    const s = state.ohms;
    container.innerHTML = `
      <div class="pill-tabs" id="ohms-tabs">
        <button type="button" class="pill-tab${s.solveFor === "I" ? " active" : ""}" data-solve="I">Solve for Current (I = V / R)</button>
        <button type="button" class="pill-tab${s.solveFor === "V" ? " active" : ""}" data-solve="V">Solve for Voltage (V = I · R)</button>
        <button type="button" class="pill-tab${s.solveFor === "R" ? " active" : ""}" data-solve="R">Solve for Resistance (R = V / I)</button>
      </div>
      <div class="lab-split">
        <div class="control-group">
          ${s.solveFor !== "V" ? `
          <div class="slider-field">
            <div class="slider-label-row"><span>Supply Voltage (V)</span><span class="slider-val" id="ohms-v-lbl"></span></div>
            <input type="range" id="ohms-v" min="1" max="24" step="0.5" value="${s.V}" />
          </div>` : ""}
          ${s.solveFor !== "I" ? `
          <div class="slider-field">
            <div class="slider-label-row"><span>Current (I)</span><span class="slider-val" id="ohms-i-lbl"></span></div>
            <input type="range" id="ohms-i" min="0.005" max="0.5" step="0.005" value="${Math.min(0.5, Math.max(0.005, s.I))}" />
          </div>` : ""}
          ${s.solveFor !== "R" ? `
          <div class="slider-field">
            <div class="slider-label-row"><span>Resistance (R)</span><span class="slider-val" id="ohms-r-lbl"></span></div>
            <input type="range" id="ohms-r" min="10" max="2200" step="10" value="${s.R}" />
          </div>` : ""}
          <div class="metric-grid" id="ohms-metrics"></div>
          <div id="ohms-warn"></div>
        </div>
        <div class="visual-stage">
          <div id="ohms-svg"></div>
          <div class="canvas-wrap"><canvas id="ohms-canvas"></canvas></div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-solve]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.solveFor = btn.dataset.solve;
        renderOhms(container);
      });
    });

    const vEl = container.querySelector("#ohms-v");
    const iEl = container.querySelector("#ohms-i");
    const rEl = container.querySelector("#ohms-r");

    function update() {
      if (vEl) s.V = parseFloat(vEl.value);
      if (iEl) s.I = parseFloat(iEl.value);
      if (rEl) s.R = parseFloat(rEl.value);

      if (s.solveFor === "I") s.I = s.V / s.R;
      else if (s.solveFor === "V") s.V = s.I * s.R;
      else if (s.solveFor === "R") s.R = s.V / s.I;

      const P = s.V * s.I;
      const vLbl = container.querySelector("#ohms-v-lbl");
      const iLbl = container.querySelector("#ohms-i-lbl");
      const rLbl = container.querySelector("#ohms-r-lbl");
      if (vLbl) vLbl.textContent = s.V.toFixed(2) + " V";
      if (iLbl) iLbl.textContent = fmtCurrent(s.I);
      if (rLbl) rLbl.textContent = fmtResistance(s.R);

      container.querySelector("#ohms-metrics").innerHTML = `
        <div class="metric-card"><div class="metric-label">Voltage (V)</div><div class="metric-value">${s.V.toFixed(2)} V</div></div>
        <div class="metric-card"><div class="metric-label">Current (I)</div><div class="metric-value">${fmtCurrent(s.I)}</div></div>
        <div class="metric-card"><div class="metric-label">Resistance (R)</div><div class="metric-value">${fmtResistance(s.R)}</div></div>
        <div class="metric-card"><div class="metric-label">Power (P)</div><div class="metric-value">${fmtPower(P)}</div></div>
      `;

      const warnEl = container.querySelector("#ohms-warn");
      if (P > 0.25) {
        warnEl.innerHTML = `<div class="sim-banner"><span>⚠️</span><div><strong>Power Warning:</strong> ${fmtPower(P)} exceeds a standard 1/4W (250 mW) resistor rating. Use a 1/2W or 1W resistor.</div></div>`;
      } else {
        warnEl.innerHTML = `<div class="sim-banner info"><span>✓</span><div><strong>Safe Dissipation:</strong> ${fmtPower(P)} fits comfortably within a standard 1/4W (250 mW) resistor.</div></div>`;
      }

      // Live SVG circuit
      const c = getThemeColors();
      container.querySelector("#ohms-svg").innerHTML = `
        <svg viewBox="0 0 380 150" aria-label="Ohm's Law Circuit">
          <rect x="4" y="4" width="372" height="142" rx="10" fill="${c.subtle}" stroke="${c.border}" />
          <!-- Loop wires -->
          <path d="M 70 45 L 70 30 L 300 30 L 300 120 L 70 120 L 70 95" fill="none" stroke="${c.teal}" stroke-width="3" />
          <!-- Battery -->
          <line x1="54" y1="62" x2="86" y2="62" stroke="${c.text}" stroke-width="3" />
          <line x1="61" y1="72" x2="79" y2="72" stroke="${c.text}" stroke-width="2" />
          <line x1="54" y1="82" x2="86" y2="82" stroke="${c.text}" stroke-width="3" />
          <line x1="61" y1="92" x2="79" y2="92" stroke="${c.text}" stroke-width="2" />
          <text x="20" y="79" font-size="12" font-weight="700" fill="${c.text}">${s.V.toFixed(1)}V</text>
          <!-- Current Arrow -->
          <polygon points="185,24 197,30 185,36" fill="${c.amber}" />
          <text x="165" y="20" font-size="11" font-weight="700" fill="${c.amber}">I = ${fmtCurrent(s.I)}</text>
          <!-- Resistor zigzag on right -->
          <rect x="285" y="48" width="30" height="54" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2.5" />
          <text x="322" y="72" font-size="12" font-weight="700" fill="${c.blue}">${fmtResistance(s.R)}</text>
          <text x="322" y="88" font-size="11" fill="${c.muted}">P=${fmtPower(P)}</text>
          <text x="145" y="138" font-size="11" fill="${c.muted}">GND (0V Reference)</text>
        </svg>
      `;

      // I-V Line Graph on Canvas
      const info = setupHiDPICanvas(container.querySelector("#ohms-canvas"));
      if (!info) return;
      const { ctx, w, h } = info;
      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, w, h);

      const pad = { l: 68, r: 18, t: 20, b: 32 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;
      const maxV = Math.max(24, s.V * 1.15);
      const maxI = Math.max(0.05, (maxV / s.R) * 1.15, s.I * 1.2);

      // Grid
      ctx.strokeStyle = c.border;
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const y = pad.t + (ph * g) / 4;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
        const x = pad.l + (pw * g) / 4;
        ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
      }

      // Line I = V / R
      ctx.strokeStyle = c.teal;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pad.l, pad.t + ph);
      const endI = maxV / s.R;
      const endY = pad.t + ph - Math.min(1, endI / maxI) * ph;
      const endX = pad.l + (Math.min(maxV, maxI * s.R) / maxV) * pw;
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Operating point
      const px = pad.l + (s.V / maxV) * pw;
      const py = pad.t + ph - (s.I / maxI) * ph;
      ctx.fillStyle = c.amber;
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Labels
      ctx.fillStyle = c.muted;
      ctx.font = "11px sans-serif";
      ctx.fillText("I-V Characteristic (Slope = 1/R)", pad.l + 10, pad.t + 13);
      ctx.fillText("Voltage (V)", pad.l + pw / 2 - 26, h - 8);
      ctx.fillText("0", pad.l - 12, pad.t + ph + 4);
      ctx.fillText(maxV.toFixed(0) + "V", pad.l + pw - 20, pad.t + ph + 14);
      ctx.textAlign = "right";
      ctx.fillText(fmtCurrent(maxI), pad.l - 6, pad.t + 10);
      ctx.textAlign = "left";
    }

    if (vEl) vEl.addEventListener("input", update);
    if (iEl) iEl.addEventListener("input", update);
    if (rEl) rEl.addEventListener("input", update);
    update();
  }

  // =========================================================================
  // 2. KIRCHHOFF'S LAWS
  // =========================================================================
  function renderKirchhoff(container) {
    const s = state.kirchhoff;
    container.innerHTML = `
      <div class="pill-tabs">
        <button type="button" class="pill-tab${s.mode === "kvl" ? " active" : ""}" data-kmode="kvl">KVL: Loop Voltage Sum (ΣV = 0)</button>
        <button type="button" class="pill-tab${s.mode === "kcl" ? " active" : ""}" data-kmode="kcl">KCL: Node Current Split (ΣI_in = ΣI_out)</button>
      </div>
      <div class="lab-split">
        <div class="control-group">
          ${s.mode === "kvl" ? `
          <div class="slider-field">
            <div class="slider-label-row"><span>Source Voltage (Vs)</span><span class="slider-val" id="k-vs-lbl"></span></div>
            <input type="range" id="k-vs" min="3" max="24" step="0.5" value="${s.Vs}" />
          </div>` : `
          <div class="slider-field">
            <div class="slider-label-row"><span>Total Input Current (I_in)</span><span class="slider-val" id="k-iin-lbl"></span></div>
            <input type="range" id="k-iin" min="10" max="500" step="10" value="${s.Iin}" />
          </div>`}
          <div class="slider-field">
            <div class="slider-label-row"><span>R₁</span><span class="slider-val" id="k-r1-lbl"></span></div>
            <input type="range" id="k-r1" min="50" max="1000" step="10" value="${s.R1}" />
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>R₂</span><span class="slider-val" id="k-r2-lbl"></span></div>
            <input type="range" id="k-r2" min="50" max="1000" step="10" value="${s.R2}" />
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>R₃</span><span class="slider-val" id="k-r3-lbl"></span></div>
            <input type="range" id="k-r3" min="50" max="1000" step="10" value="${s.R3}" />
          </div>
        </div>
        <div class="visual-stage">
          <div id="k-svg"></div>
          <div class="metric-grid" id="k-metrics"></div>
          <div class="formula-box" id="k-equation"></div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-kmode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.mode = btn.dataset.kmode;
        renderKirchhoff(container);
      });
    });

    function update() {
      const vsEl = container.querySelector("#k-vs");
      const iinEl = container.querySelector("#k-iin");
      s.R1 = parseFloat(container.querySelector("#k-r1").value);
      s.R2 = parseFloat(container.querySelector("#k-r2").value);
      s.R3 = parseFloat(container.querySelector("#k-r3").value);
      if (vsEl) s.Vs = parseFloat(vsEl.value);
      if (iinEl) s.Iin = parseFloat(iinEl.value);

      container.querySelector("#k-r1-lbl").textContent = fmtResistance(s.R1);
      container.querySelector("#k-r2-lbl").textContent = fmtResistance(s.R2);
      container.querySelector("#k-r3-lbl").textContent = fmtResistance(s.R3);

      const c = getThemeColors();
      if (s.mode === "kvl") {
        container.querySelector("#k-vs-lbl").textContent = s.Vs.toFixed(1) + " V";
        const Rtot = s.R1 + s.R2 + s.R3;
        const I = s.Vs / Rtot;
        const V1 = I * s.R1, V2 = I * s.R2, V3 = I * s.R3;
        const sum = s.Vs - V1 - V2 - V3;

        container.querySelector("#k-metrics").innerHTML = `
          <div class="metric-card"><div class="metric-label">Loop Current</div><div class="metric-value">${fmtCurrent(I)}</div></div>
          <div class="metric-card"><div class="metric-label">V₁ Drop</div><div class="metric-value">${V1.toFixed(2)} V</div></div>
          <div class="metric-card"><div class="metric-label">V₂ Drop</div><div class="metric-value">${V2.toFixed(2)} V</div></div>
          <div class="metric-card"><div class="metric-label">V₃ Drop</div><div class="metric-value">${V3.toFixed(2)} V</div></div>
        `;
        container.querySelector("#k-equation").textContent =
          `+Vs (${s.Vs.toFixed(2)}V) - V₁ (${V1.toFixed(2)}V) - V₂ (${V2.toFixed(2)}V) - V₃ (${V3.toFixed(2)}V) = ${Math.abs(sum).toFixed(4)} V ✓`;

        container.querySelector("#k-svg").innerHTML = `
          <svg viewBox="0 0 380 175" aria-label="KVL Loop">
            <rect x="4" y="4" width="372" height="167" rx="10" fill="${c.subtle}" stroke="${c.border}" />
            <rect x="48" y="34" width="284" height="106" rx="8" fill="none" stroke="${c.teal}" stroke-width="2.5" />
            <circle cx="48" cy="87" r="16" fill="${c.bg}" stroke="${c.amber}" stroke-width="2.5" />
            <text x="48" y="91" text-anchor="middle" font-size="11" font-weight="700" fill="${c.text}">${s.Vs.toFixed(1)}V</text>
            <rect x="112" y="22" width="60" height="24" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
            <text x="142" y="38" text-anchor="middle" font-size="11" font-weight="700" fill="${c.text}">R₁ ${V1.toFixed(2)}V</text>
            <rect x="210" y="22" width="60" height="24" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
            <text x="240" y="38" text-anchor="middle" font-size="11" font-weight="700" fill="${c.text}">R₂ ${V2.toFixed(2)}V</text>
            <rect x="302" y="60" width="60" height="54" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
            <text x="332" y="84" text-anchor="middle" font-size="11" font-weight="700" fill="${c.text}">R₃</text>
            <text x="332" y="99" text-anchor="middle" font-size="11" font-weight="700" fill="${c.blue}">${V3.toFixed(2)}V</text>
            <text x="190" y="92" text-anchor="middle" font-size="12" font-weight="700" fill="${c.teal}">↻ Loop I = ${fmtCurrent(I)}</text>
          </svg>
        `;
      } else {
        container.querySelector("#k-iin-lbl").textContent = s.Iin.toFixed(0) + " mA";
        const IinA = s.Iin / 1000;
        const Req = 1 / (1 / s.R1 + 1 / s.R2 + 1 / s.R3);
        const Vnode = IinA * Req;
        const I1 = Vnode / s.R1, I2 = Vnode / s.R2, I3 = Vnode / s.R3;

        container.querySelector("#k-metrics").innerHTML = `
          <div class="metric-card"><div class="metric-label">Node Voltage</div><div class="metric-value">${Vnode.toFixed(2)} V</div></div>
          <div class="metric-card"><div class="metric-label">I₁ (R₁)</div><div class="metric-value">${fmtCurrent(I1)}</div></div>
          <div class="metric-card"><div class="metric-label">I₂ (R₂)</div><div class="metric-value">${fmtCurrent(I2)}</div></div>
          <div class="metric-card"><div class="metric-label">I₃ (R₃)</div><div class="metric-value">${fmtCurrent(I3)}</div></div>
        `;
        container.querySelector("#k-equation").textContent =
          `I_in (${s.Iin.toFixed(1)} mA) = I₁ (${(I1 * 1000).toFixed(1)}) + I₂ (${(I2 * 1000).toFixed(1)}) + I₃ (${(I3 * 1000).toFixed(1)}) = ${((I1 + I2 + I3) * 1000).toFixed(1)} mA ✓`;

        container.querySelector("#k-svg").innerHTML = `
          <svg viewBox="0 0 380 175" aria-label="KCL Node">
            <rect x="4" y="4" width="372" height="167" rx="10" fill="${c.subtle}" stroke="${c.border}" />
            <line x1="30" y1="88" x2="120" y2="88" stroke="${c.amber}" stroke-width="3" />
            <circle cx="120" cy="88" r="6" fill="${c.teal}" />
            <text x="68" y="76" text-anchor="middle" font-size="11" font-weight="700" fill="${c.amber}">I_in = ${s.Iin}mA →</text>
            <path d="M 120 88 L 180 40 L 330 40" fill="none" stroke="${c.teal}" stroke-width="2.5" />
            <path d="M 120 88 L 330 88" fill="none" stroke="${c.teal}" stroke-width="2.5" />
            <path d="M 120 88 L 180 136 L 330 136" fill="none" stroke="${c.teal}" stroke-width="2.5" />
            <text x="255" y="32" text-anchor="middle" font-size="11" font-weight="700" fill="${c.blue}">I₁ = ${fmtCurrent(I1)} (R₁=${s.R1}Ω)</text>
            <text x="255" y="80" text-anchor="middle" font-size="11" font-weight="700" fill="${c.blue}">I₂ = ${fmtCurrent(I2)} (R₂=${s.R2}Ω)</text>
            <text x="255" y="128" text-anchor="middle" font-size="11" font-weight="700" fill="${c.blue}">I₃ = ${fmtCurrent(I3)} (R₃=${s.R3}Ω)</text>
          </svg>
        `;
      }
    }

    container.querySelectorAll("input[type='range']").forEach((el) => el.addEventListener("input", update));
    update();
  }

  // =========================================================================
  // 3. VOLTAGE, CURRENT & POWER (Water Analogy + MCU Safety)
  // =========================================================================
  function renderVI(container) {
    const s = state.vi;
    const MCUS = {
      arduino: { name: "Arduino Uno (ATmega328P)", v: 5.0, recMa: 20, maxMa: 40 },
      esp32: { name: "ESP32 GPIO", v: 3.3, recMa: 12, maxMa: 40 },
      pico: { name: "Raspberry Pi Pico (RP2040)", v: 3.3, recMa: 8, maxMa: 12 },
      stm32: { name: "STM32F103", v: 3.3, recMa: 8, maxMa: 20 }
    };

    container.innerHTML = `
      <div class="lab-split">
        <div class="control-group">
          <h3 style="margin:0;font-size:15px;">💧 Water Analogy Visualizer</h3>
          <div class="slider-field">
            <div class="slider-label-row"><span>Pressure = Voltage (V)</span><span class="slider-val" id="vi-pv-lbl"></span></div>
            <input type="range" id="vi-pv" min="1" max="12" step="0.5" value="${s.pipeV}" />
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>Pipe Restriction = Resistance (R)</span><span class="slider-val" id="vi-pr-lbl"></span></div>
            <input type="range" id="vi-pr" min="50" max="1000" step="10" value="${s.pipeR}" />
          </div>
          <div id="vi-water-svg"></div>
        </div>

        <div class="control-group">
          <h3 style="margin:0;font-size:15px;">🛡️ MCU GPIO Pin Load & Safety Checker</h3>
          <div class="slider-field">
            <div class="slider-label-row"><span>Target Microcontroller</span></div>
            <select id="vi-mcu" class="select-input" style="width:100%">
              ${Object.entries(MCUS).map(([k, m]) => `<option value="${k}"${s.mcu === k ? " selected" : ""}>${m.name} (${m.v}V, max ${m.maxMa} mA)</option>`).join("")}
            </select>
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>Connected Load Resistance</span><span class="slider-val" id="vi-rl-lbl"></span></div>
            <input type="range" id="vi-rl" min="47" max="2000" step="10" value="${s.Rload}" />
          </div>
          <div class="metric-grid" id="vi-metrics"></div>
          <div id="vi-safety-banner"></div>
        </div>
      </div>
    `;

    function update() {
      s.pipeV = parseFloat(container.querySelector("#vi-pv").value);
      s.pipeR = parseFloat(container.querySelector("#vi-pr").value);
      s.mcu = container.querySelector("#vi-mcu").value;
      s.Rload = parseFloat(container.querySelector("#vi-rl").value);

      container.querySelector("#vi-pv-lbl").textContent = s.pipeV.toFixed(1) + " V";
      container.querySelector("#vi-pr-lbl").textContent = fmtResistance(s.pipeR);
      container.querySelector("#vi-rl-lbl").textContent = fmtResistance(s.Rload);

      const flowI = s.pipeV / s.pipeR;
      const pipePower = s.pipeV * flowI;
      const c = getThemeColors();
      const waterH = Math.round((s.pipeV / 12) * 76);
      const pipeGap = Math.max(6, Math.round(28 - (s.pipeR / 1000) * 20));

      container.querySelector("#vi-water-svg").innerHTML = `
        <svg viewBox="0 0 360 150" aria-label="Water Analogy">
          <rect x="4" y="4" width="352" height="142" rx="10" fill="${c.subtle}" stroke="${c.border}" />
          <!-- Tank -->
          <rect x="26" y="24" width="70" height="90" rx="4" fill="${c.bg}" stroke="${c.border}" stroke-width="2" />
          <rect x="28" y="${112 - waterH}" width="66" height="${waterH}" fill="${c.blue}" opacity="0.45" />
          <text x="61" y="132" text-anchor="middle" font-size="11" font-weight="700" fill="${c.text}">Tank = ${s.pipeV.toFixed(1)}V</text>
          <!-- Pipe -->
          <rect x="96" y="${96 - pipeGap / 2}" width="170" height="${pipeGap}" fill="${c.blue}" opacity="0.55" />
          <text x="180" y="68" text-anchor="middle" font-size="11" font-weight="700" fill="${c.text}">Flow (I) = ${fmtCurrent(flowI)}</text>
          <text x="180" y="132" text-anchor="middle" font-size="11" fill="${c.muted}">Pipe Narrowing (R) = ${s.pipeR}Ω</text>
          <!-- Waterwheel -->
          <circle cx="298" cy="96" r="24" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" />
          <text x="298" y="99" text-anchor="middle" font-size="10.5" font-weight="800" fill="${c.teal}">${fmtPower(pipePower)}</text>
          <text x="298" y="132" text-anchor="middle" font-size="11" fill="${c.muted}">Work (P)</text>
        </svg>
      `;

      const m = MCUS[s.mcu];
      const iLoadMa = (m.v / s.Rload) * 1000;
      const pLoad = m.v * (iLoadMa / 1000);

      container.querySelector("#vi-metrics").innerHTML = `
        <div class="metric-card"><div class="metric-label">Pin Voltage</div><div class="metric-value">${m.v.toFixed(1)} V</div></div>
        <div class="metric-card"><div class="metric-label">Pin Current</div><div class="metric-value">${iLoadMa.toFixed(1)} mA</div></div>
        <div class="metric-card"><div class="metric-label">Load Power</div><div class="metric-value">${fmtPower(pLoad)}</div></div>
      `;

      const banner = container.querySelector("#vi-safety-banner");
      if (iLoadMa > m.maxMa) {
        banner.innerHTML = `<div class="sim-banner" style="border-color:var(--accent-red);background:rgba(225,29,72,0.1)"><span>🛑</span><div><strong>DANGER (${iLoadMa.toFixed(1)} mA &gt; ${m.maxMa} mA max):</strong> Exceeds absolute GPIO limit! Drive this load through an NPN BJT or N-channel MOSFET instead.</div></div>`;
      } else if (iLoadMa > m.recMa) {
        banner.innerHTML = `<div class="sim-banner"><span>⚠️</span><div><strong>CAUTION (${iLoadMa.toFixed(1)} mA &gt; ${m.recMa} mA rec):</strong> Above recommended continuous current. Output voltage may droop; avoid driving multiple pins this hard.</div></div>`;
      } else {
        banner.innerHTML = `<div class="sim-banner info"><span>✓</span><div><strong>SAFE (${iLoadMa.toFixed(1)} mA ≤ ${m.recMa} mA rec):</strong> Well within safe GPIO drive limits for ${m.name}.</div></div>`;
      }
    }

    container.querySelector("#vi-pv").addEventListener("input", update);
    container.querySelector("#vi-pr").addEventListener("input", update);
    container.querySelector("#vi-mcu").addEventListener("change", update);
    container.querySelector("#vi-rl").addEventListener("input", update);
    update();
  }

  // =========================================================================
  // 4. SERIES & PARALLEL CIRCUITS
  // =========================================================================
  function renderSeriesParallel(container) {
    const s = state.series_parallel;
    container.innerHTML = `
      <div class="pill-tabs">
        <button type="button" class="pill-tab${s.topo === "series" ? " active" : ""}" data-topo="series">Series Network</button>
        <button type="button" class="pill-tab${s.topo === "parallel" ? " active" : ""}" data-topo="parallel">Parallel Network</button>
        <button type="button" class="pill-tab${s.topo === "mixed" ? " active" : ""}" data-topo="mixed">Mixed: R₁ + (R₂ || R₃)</button>
        <button type="button" class="pill-tab${s.count3 ? " active" : ""}" id="sp-toggle-r3" ${s.topo === "mixed" ? "disabled" : ""}>${s.count3 || s.topo === "mixed" ? "3 Resistors" : "2 Resistors"}</button>
      </div>
      <div class="lab-split">
        <div class="control-group">
          <div class="slider-field">
            <div class="slider-label-row"><span>Supply Voltage (Vs)</span><span class="slider-val" id="sp-vs-lbl"></span></div>
            <input type="range" id="sp-vs" min="1" max="24" step="0.5" value="${s.Vs}" />
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>R₁</span><span class="slider-val" id="sp-r1-lbl"></span></div>
            <input type="range" id="sp-r1" min="10" max="2000" step="10" value="${s.R1}" />
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>R₂</span><span class="slider-val" id="sp-r2-lbl"></span></div>
            <input type="range" id="sp-r2" min="10" max="2000" step="10" value="${s.R2}" />
          </div>
          ${s.count3 || s.topo === "mixed" ? `
          <div class="slider-field">
            <div class="slider-label-row"><span>R₃</span><span class="slider-val" id="sp-r3-lbl"></span></div>
            <input type="range" id="sp-r3" min="10" max="2000" step="10" value="${s.R3}" />
          </div>` : ""}
        </div>
        <div class="visual-stage">
          <div id="sp-svg"></div>
          <div class="metric-grid" id="sp-metrics"></div>
          <table class="data-table" id="sp-table"></table>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-topo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.topo = btn.dataset.topo;
        renderSeriesParallel(container);
      });
    });

    const r3Toggle = container.querySelector("#sp-toggle-r3");
    if (r3Toggle) {
      r3Toggle.addEventListener("click", () => {
        if (s.topo !== "mixed") {
          s.count3 = !s.count3;
          renderSeriesParallel(container);
        }
      });
    }

    function update() {
      s.Vs = parseFloat(container.querySelector("#sp-vs").value);
      s.R1 = parseFloat(container.querySelector("#sp-r1").value);
      s.R2 = parseFloat(container.querySelector("#sp-r2").value);
      const r3El = container.querySelector("#sp-r3");
      if (r3El) s.R3 = parseFloat(r3El.value);

      container.querySelector("#sp-vs-lbl").textContent = s.Vs.toFixed(1) + " V";
      container.querySelector("#sp-r1-lbl").textContent = fmtResistance(s.R1);
      container.querySelector("#sp-r2-lbl").textContent = fmtResistance(s.R2);
      const r3Lbl = container.querySelector("#sp-r3-lbl");
      if (r3Lbl) r3Lbl.textContent = fmtResistance(s.R3);

      const use3 = s.count3 || s.topo === "mixed";
      let Req = 0, Itot = 0;
      const rows = [];

      if (s.topo === "series") {
        Req = s.R1 + s.R2 + (use3 ? s.R3 : 0);
        Itot = s.Vs / Req;
        rows.push({ name: "R₁", R: s.R1, V: Itot * s.R1, I: Itot });
        rows.push({ name: "R₂", R: s.R2, V: Itot * s.R2, I: Itot });
        if (use3) rows.push({ name: "R₃", R: s.R3, V: Itot * s.R3, I: Itot });
      } else if (s.topo === "parallel") {
        const inv = 1 / s.R1 + 1 / s.R2 + (use3 ? 1 / s.R3 : 0);
        Req = 1 / inv;
        Itot = s.Vs / Req;
        rows.push({ name: "R₁", R: s.R1, V: s.Vs, I: s.Vs / s.R1 });
        rows.push({ name: "R₂", R: s.R2, V: s.Vs, I: s.Vs / s.R2 });
        if (use3) rows.push({ name: "R₃", R: s.R3, V: s.Vs, I: s.Vs / s.R3 });
      } else {
        const Rp = 1 / (1 / s.R2 + 1 / s.R3);
        Req = s.R1 + Rp;
        Itot = s.Vs / Req;
        const V1 = Itot * s.R1;
        const Vp = s.Vs - V1;
        rows.push({ name: "R₁", R: s.R1, V: V1, I: Itot });
        rows.push({ name: "R₂", R: s.R2, V: Vp, I: Vp / s.R2 });
        rows.push({ name: "R₃", R: s.R3, V: Vp, I: Vp / s.R3 });
      }

      container.querySelector("#sp-metrics").innerHTML = `
        <div class="metric-card"><div class="metric-label">Equivalent R_eq</div><div class="metric-value">${fmtResistance(Req)}</div></div>
        <div class="metric-card"><div class="metric-label">Total Current</div><div class="metric-value">${fmtCurrent(Itot)}</div></div>
        <div class="metric-card"><div class="metric-label">Total Power</div><div class="metric-value">${fmtPower(s.Vs * Itot)}</div></div>
      `;

      container.querySelector("#sp-table").innerHTML = `
        <thead><tr><th>Resistor</th><th>Value</th><th>Voltage Drop</th><th>Branch Current</th><th>Power</th></tr></thead>
        <tbody>
          ${rows.map((r) => `
            <tr>
              <td>${r.name}</td>
              <td>${fmtResistance(r.R)}</td>
              <td>${r.V.toFixed(2)} V</td>
              <td>${fmtCurrent(r.I)}</td>
              <td>${fmtPower(r.V * r.I)}</td>
            </tr>
          `).join("")}
        </tbody>
      `;

      const c = getThemeColors();
      let svgBody = "";
      if (s.topo === "series") {
        svgBody = `
          <path d="M 45 45 L 335 45 L 335 125 L 45 125 Z" fill="none" stroke="${c.teal}" stroke-width="2.5" />
          <circle cx="45" cy="85" r="15" fill="${c.bg}" stroke="${c.amber}" stroke-width="2" />
          <text x="45" y="89" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">${s.Vs}V</text>
          <rect x="95" y="34" width="58" height="22" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
          <text x="124" y="49" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">R₁ ${fmtResistance(s.R1)}</text>
          <rect x="175" y="34" width="58" height="22" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
          <text x="204" y="49" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">R₂ ${fmtResistance(s.R2)}</text>
          ${use3 ? `<rect x="255" y="34" width="58" height="22" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
          <text x="284" y="49" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">R₃ ${fmtResistance(s.R3)}</text>` : ""}
        `;
      } else if (s.topo === "parallel") {
        svgBody = `
          <path d="M 45 30 L 310 30 M 45 130 L 310 130 M 45 30 L 45 130" fill="none" stroke="${c.teal}" stroke-width="2.5" />
          <circle cx="45" cy="80" r="15" fill="${c.bg}" stroke="${c.amber}" stroke-width="2" />
          <text x="45" y="84" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">${s.Vs}V</text>
          <line x1="145" y1="30" x2="145" y2="130" stroke="${c.teal}" stroke-width="2" />
          <rect x="121" y="56" width="48" height="48" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
          <text x="145" y="83" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">R₁</text>
          <line x1="225" y1="30" x2="225" y2="130" stroke="${c.teal}" stroke-width="2" />
          <rect x="201" y="56" width="48" height="48" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
          <text x="225" y="83" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">R₂</text>
          ${use3 ? `<line x1="305" y1="30" x2="305" y2="130" stroke="${c.teal}" stroke-width="2" />
          <rect x="281" y="56" width="48" height="48" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
          <text x="305" y="83" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">R₃</text>` : ""}
        `;
      } else {
        svgBody = `
          <path d="M 45 35 L 220 35 M 45 130 L 320 130 M 45 35 L 45 130" fill="none" stroke="${c.teal}" stroke-width="2.5" />
          <circle cx="45" cy="82" r="15" fill="${c.bg}" stroke="${c.amber}" stroke-width="2" />
          <text x="45" y="86" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">${s.Vs}V</text>
          <rect x="95" y="23" width="60" height="24" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
          <text x="125" y="39" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">R₁</text>
          <path d="M 220 35 L 320 35 M 220 35 L 220 130 M 320 35 L 320 130" fill="none" stroke="${c.teal}" stroke-width="2" />
          <rect x="196" y="58" width="48" height="48" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
          <text x="220" y="85" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">R₂</text>
          <rect x="296" y="58" width="48" height="48" rx="4" fill="${c.bg}" stroke="${c.blue}" stroke-width="2" />
          <text x="320" y="85" text-anchor="middle" font-size="10.5" font-weight="700" fill="${c.text}">R₃</text>
        `;
      }

      container.querySelector("#sp-svg").innerHTML = `
        <svg viewBox="0 0 380 155" aria-label="Resistor Network">
          <rect x="4" y="4" width="372" height="147" rx="10" fill="${c.subtle}" stroke="${c.border}" />
          ${svgBody}
        </svg>
      `;
    }

    container.querySelectorAll("input[type='range']").forEach((el) => el.addEventListener("input", update));
    update();
  }

  // =========================================================================
  // 5. RESISTOR COLOR CODE DECODER
  // =========================================================================
  function renderColorCode(container) {
    const s = state.color_code;
    const COLORS = [
      { idx: 0, name: "Black", hex: "#111827", mult: 1, mLabel: "×1 Ω" },
      { idx: 1, name: "Brown", hex: "#78350f", mult: 10, mLabel: "×10 Ω", tol: 1 },
      { idx: 2, name: "Red", hex: "#dc2626", mult: 100, mLabel: "×100 Ω", tol: 2 },
      { idx: 3, name: "Orange", hex: "#f97316", mult: 1e3, mLabel: "×1 kΩ" },
      { idx: 4, name: "Yellow", hex: "#eab308", mult: 1e4, mLabel: "×10 kΩ" },
      { idx: 5, name: "Green", hex: "#16a34a", mult: 1e5, mLabel: "×100 kΩ", tol: 0.5 },
      { idx: 6, name: "Blue", hex: "#2563eb", mult: 1e6, mLabel: "×1 MΩ", tol: 0.25 },
      { idx: 7, name: "Violet", hex: "#9333ea", mult: 1e7, mLabel: "×10 MΩ", tol: 0.1 },
      { idx: 8, name: "Gray", hex: "#64748b", mult: 1e8, mLabel: "×100 MΩ", tol: 0.05 },
      { idx: 9, name: "White", hex: "#f8fafc", mult: 1e9, mLabel: "×1 GΩ" },
      { idx: -1, name: "Gold", hex: "#d4af37", mult: 0.1, mLabel: "×0.1 Ω", tol: 5 },
      { idx: -2, name: "Silver", hex: "#cbd5e1", mult: 0.01, mLabel: "×0.01 Ω", tol: 10 }
    ];

    const findByIdx = (idx) => COLORS.find((c) => c.idx === idx) || COLORS[0];
    const findByTol = (tol) => COLORS.find((c) => c.tol === tol) || COLORS[10];

    const sigDigits = s.bands === 4 ? s.b1 * 10 + s.b2 : s.b1 * 100 + s.b2 * 10 + s.b3;
    const multObj = findByIdx(s.mult);
    const tolObj = findByTol(s.tol);
    const val = sigDigits * multObj.mult;
    const minVal = val * (1 - s.tol / 100);
    const maxVal = val * (1 + s.tol / 100);
    const c = getThemeColors();

    const bandHexes = s.bands === 4
      ? [findByIdx(s.b1).hex, findByIdx(s.b2).hex, multObj.hex, tolObj.hex]
      : [findByIdx(s.b1).hex, findByIdx(s.b2).hex, findByIdx(s.b3).hex, multObj.hex, tolObj.hex];

    const bandX = s.bands === 4 ? [132, 165, 198, 252] : [126, 155, 184, 213, 256];

    container.innerHTML = `
      <div class="pill-tabs">
        <button type="button" class="pill-tab${s.bands === 4 ? " active" : ""}" data-bands="4">4-Band Resistor</button>
        <button type="button" class="pill-tab${s.bands === 5 ? " active" : ""}" data-bands="5">5-Band Precision Resistor</button>
      </div>
      <div class="visual-stage" style="margin-bottom:14px;">
        <svg viewBox="0 0 400 110" aria-label="Resistor Preview">
          <rect x="4" y="4" width="392" height="102" rx="10" fill="${c.subtle}" stroke="${c.border}" />
          <!-- Leads -->
          <line x1="25" y1="55" x2="375" y2="55" stroke="#94a3b8" stroke-width="6" stroke-linecap="round" />
          <!-- Resistor body -->
          <rect x="95" y="25" width="210" height="60" rx="18" fill="${s.bands === 4 ? "#e7cfa3" : "#7dd3fc"}" stroke="${c.border}" stroke-width="2" />
          ${bandHexes.map((hx, i) => `<rect x="${bandX[i]}" y="26" width="14" height="58" fill="${hx}" />`).join("")}
        </svg>
        <div class="metric-grid" style="margin-top:0;">
          <div class="metric-card"><div class="metric-label">Nominal Value</div><div class="metric-value">${fmtResistance(val)}</div></div>
          <div class="metric-card"><div class="metric-label">Tolerance</div><div class="metric-value">±${s.tol}%</div></div>
          <div class="metric-card"><div class="metric-label">Min Range</div><div class="metric-value">${fmtResistance(minVal)}</div></div>
          <div class="metric-card"><div class="metric-label">Max Range</div><div class="metric-value">${fmtResistance(maxVal)}</div></div>
        </div>
      </div>

      <div class="band-selectors">
        <div class="band-col">
          <div class="band-col-title">Band 1 (1st Digit)</div>
          <div class="swatch-list">
            ${COLORS.filter((x) => x.idx >= 1 && x.idx <= 9).map((x) => `
              <button type="button" class="swatch-btn${s.b1 === x.idx ? " selected" : ""}" data-set="b1" data-val="${x.idx}">
                <span class="swatch-dot" style="background:${x.hex}"></span>${x.name} (${x.idx})
              </button>
            `).join("")}
          </div>
        </div>
        <div class="band-col">
          <div class="band-col-title">Band 2 (2nd Digit)</div>
          <div class="swatch-list">
            ${COLORS.filter((x) => x.idx >= 0 && x.idx <= 9).map((x) => `
              <button type="button" class="swatch-btn${s.b2 === x.idx ? " selected" : ""}" data-set="b2" data-val="${x.idx}">
                <span class="swatch-dot" style="background:${x.hex}"></span>${x.name} (${x.idx})
              </button>
            `).join("")}
          </div>
        </div>
        ${s.bands === 5 ? `
        <div class="band-col">
          <div class="band-col-title">Band 3 (3rd Digit)</div>
          <div class="swatch-list">
            ${COLORS.filter((x) => x.idx >= 0 && x.idx <= 9).map((x) => `
              <button type="button" class="swatch-btn${s.b3 === x.idx ? " selected" : ""}" data-set="b3" data-val="${x.idx}">
                <span class="swatch-dot" style="background:${x.hex}"></span>${x.name} (${x.idx})
              </button>
            `).join("")}
          </div>
        </div>` : ""}
        <div class="band-col">
          <div class="band-col-title">Multiplier</div>
          <div class="swatch-list">
            ${COLORS.map((x) => `
              <button type="button" class="swatch-btn${s.mult === x.idx ? " selected" : ""}" data-set="mult" data-val="${x.idx}">
                <span class="swatch-dot" style="background:${x.hex}"></span>${x.name} (${x.mLabel})
              </button>
            `).join("")}
          </div>
        </div>
        <div class="band-col">
          <div class="band-col-title">Tolerance</div>
          <div class="swatch-list">
            ${COLORS.filter((x) => x.tol !== undefined).map((x) => `
              <button type="button" class="swatch-btn${s.tol === x.tol ? " selected" : ""}" data-set="tol" data-val="${x.tol}">
                <span class="swatch-dot" style="background:${x.hex}"></span>${x.name} (±${x.tol}%)
              </button>
            `).join("")}
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-bands]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.bands = parseInt(btn.dataset.bands, 10);
        renderColorCode(container);
      });
    });

    container.querySelectorAll("[data-set]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.set;
        const v = parseFloat(btn.dataset.val);
        s[key] = v;
        renderColorCode(container);
      });
    });
  }

  // =========================================================================
  // 6. RC CIRCUITS & TIME CONSTANT
  // =========================================================================
  function renderRC(container) {
    const s = state.rc;
    container.innerHTML = `
      <div class="pill-tabs">
        <button type="button" class="pill-tab${s.mode === "charge" ? " active" : ""}" data-rcmode="charge">Charging: Vc(t) = Vs(1 - e^(-t/τ))</button>
        <button type="button" class="pill-tab${s.mode === "discharge" ? " active" : ""}" data-rcmode="discharge">Discharging: Vc(t) = Vs·e^(-t/τ)</button>
      </div>
      <div class="lab-split">
        <div class="control-group">
          <div class="slider-field">
            <div class="slider-label-row"><span>Supply Voltage (Vs)</span><span class="slider-val" id="rc-vs-lbl"></span></div>
            <input type="range" id="rc-vs" min="1" max="12" step="0.5" value="${s.Vs}" />
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>Resistance (R)</span><span class="slider-val" id="rc-r-lbl"></span></div>
            <input type="range" id="rc-r" min="100" max="100000" step="100" value="${s.R}" />
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>Capacitance (C)</span><span class="slider-val" id="rc-c-lbl"></span></div>
            <input type="range" id="rc-c" min="1" max="1000" step="1" value="${s.C_uF}" />
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>Time Probe (t / τ)</span><span class="slider-val" id="rc-p-lbl"></span></div>
            <input type="range" id="rc-p" min="0" max="5" step="0.1" value="${s.probeTau}" />
          </div>
        </div>
        <div class="visual-stage">
          <div class="canvas-wrap"><canvas id="rc-canvas"></canvas></div>
          <div class="metric-grid" id="rc-metrics"></div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-rcmode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.mode = btn.dataset.rcmode;
        renderRC(container);
      });
    });

    function update() {
      s.Vs = parseFloat(container.querySelector("#rc-vs").value);
      s.R = parseFloat(container.querySelector("#rc-r").value);
      s.C_uF = parseFloat(container.querySelector("#rc-c").value);
      s.probeTau = parseFloat(container.querySelector("#rc-p").value);

      const C = s.C_uF * 1e-6;
      const tau = s.R * C;
      const fc = 1 / (2 * Math.PI * tau);
      const tProbe = s.probeTau * tau;
      const vcProbe = s.mode === "charge"
        ? s.Vs * (1 - Math.exp(-s.probeTau))
        : s.Vs * Math.exp(-s.probeTau);

      container.querySelector("#rc-vs-lbl").textContent = s.Vs.toFixed(1) + " V";
      container.querySelector("#rc-r-lbl").textContent = fmtResistance(s.R);
      container.querySelector("#rc-c-lbl").textContent = s.C_uF + " µF";
      container.querySelector("#rc-p-lbl").textContent = `${s.probeTau.toFixed(1)}τ (${fmtTime(tProbe)})`;

      container.querySelector("#rc-metrics").innerHTML = `
        <div class="metric-card"><div class="metric-label">Time Constant (τ)</div><div class="metric-value">${fmtTime(tau)}</div></div>
        <div class="metric-card"><div class="metric-label">Settling (5τ)</div><div class="metric-value">${fmtTime(5 * tau)}</div></div>
        <div class="metric-card"><div class="metric-label">Cutoff Freq (fc)</div><div class="metric-value">${fmtFreq(fc)}</div></div>
        <div class="metric-card"><div class="metric-label">Vc @ ${s.probeTau.toFixed(1)}τ</div><div class="metric-value">${vcProbe.toFixed(2)} V</div></div>
      `;

      const c = getThemeColors();
      const info = setupHiDPICanvas(container.querySelector("#rc-canvas"));
      if (!info) return;
      const { ctx, w, h } = info;
      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, w, h);

      const pad = { l: 44, r: 18, t: 22, b: 30 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;

      // Grid & 1τ..5τ markers
      ctx.strokeStyle = c.border;
      ctx.lineWidth = 1;
      for (let k = 0; k <= 5; k++) {
        const x = pad.l + (pw * k) / 5;
        ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
        ctx.fillStyle = c.muted;
        ctx.font = "11px sans-serif";
        ctx.fillText(`${k}τ`, x - 6, pad.t + ph + 16);
      }
      ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l + pw, pad.t); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pad.l, pad.t + ph); ctx.lineTo(pad.l + pw, pad.t + ph); ctx.stroke();

      // Exponential Curve
      ctx.strokeStyle = c.teal;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const steps = 120;
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * 5;
        const frac = s.mode === "charge" ? 1 - Math.exp(-u) : Math.exp(-u);
        const x = pad.l + (u / 5) * pw;
        const y = pad.t + ph - frac * ph;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Probe marker
      const px = pad.l + (s.probeTau / 5) * pw;
      const py = pad.t + ph - (vcProbe / s.Vs) * ph;
      ctx.strokeStyle = c.amber;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px, pad.t); ctx.lineTo(px, pad.t + ph); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = c.amber;
      ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = c.muted;
      ctx.fillText(s.Vs.toFixed(1) + "V", 6, pad.t + 10);
      ctx.fillText("0V", 14, pad.t + ph);
      ctx.fillStyle = c.text;
      ctx.fillText(`Vc = ${vcProbe.toFixed(2)}V`, Math.min(w - 86, px + 8), Math.max(pad.t + 14, py - 8));
    }

    container.querySelectorAll("input[type='range']").forEach((el) => el.addEventListener("input", update));
    update();
  }

  // =========================================================================
  // 7. DIODES, LEDs & TRANSISTORS
  // =========================================================================
  function renderDiodesTransistors(container) {
    const s = state.diodes_transistors;
    const LED_PRESETS = {
      red: { label: "Red (1.8V)", vf: 1.8 },
      amber: { label: "Amber (2.0V)", vf: 2.0 },
      green: { label: "Green (2.2V)", vf: 2.2 },
      blue: { label: "Blue (3.2V)", vf: 3.2 },
      white: { label: "White (3.3V)", vf: 3.3 }
    };
    const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82, 100, 120, 150, 180, 220, 270, 330, 390, 470, 560, 680, 820, 1000, 1200, 1500, 2200, 3300, 4700];

    container.innerHTML = `
      <div class="pill-tabs">
        <button type="button" class="pill-tab${s.tab === "led" ? " active" : ""}" data-dtab="led">LED Resistor Calculator</button>
        <button type="button" class="pill-tab${s.tab === "diode" ? " active" : ""}" data-dtab="diode">Diode I-V Curve</button>
        <button type="button" class="pill-tab${s.tab === "bjt" ? " active" : ""}" data-dtab="bjt">NPN BJT Switch</button>
      </div>
      <div id="dt-body"></div>
    `;

    container.querySelectorAll("[data-dtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.tab = btn.dataset.dtab;
        renderDiodesTransistors(container);
      });
    });

    const body = container.querySelector("#dt-body");

    if (s.tab === "led") {
      body.innerHTML = `
        <div class="lab-split">
          <div class="control-group">
            <div class="slider-field">
              <div class="slider-label-row"><span>Supply Voltage (Vs)</span><span class="slider-val" id="led-vs-lbl"></span></div>
              <input type="range" id="led-vs" min="3.3" max="12" step="0.1" value="${s.ledVs}" />
            </div>
            <div class="slider-field">
              <div class="slider-label-row"><span>LED Color / Forward Voltage (Vf)</span></div>
              <select id="led-preset" class="select-input" style="width:100%">
                ${Object.entries(LED_PRESETS).map(([k, v]) => `<option value="${k}"${s.ledPreset === k ? " selected" : ""}>${v.label}</option>`).join("")}
              </select>
            </div>
            <div class="slider-field">
              <div class="slider-label-row"><span>Target LED Current (If)</span><span class="slider-val" id="led-if-lbl"></span></div>
              <input type="range" id="led-if" min="2" max="30" step="1" value="${s.ledIf}" />
            </div>
          </div>
          <div class="visual-stage">
            <div id="led-metrics" class="metric-grid" style="margin-top:0"></div>
            <div id="led-note"></div>
          </div>
        </div>
      `;

      const updateLed = () => {
        s.ledVs = parseFloat(body.querySelector("#led-vs").value);
        s.ledPreset = body.querySelector("#led-preset").value;
        s.ledVf = LED_PRESETS[s.ledPreset].vf;
        s.ledIf = parseFloat(body.querySelector("#led-if").value);
        body.querySelector("#led-vs-lbl").textContent = s.ledVs.toFixed(1) + " V";
        body.querySelector("#led-if-lbl").textContent = s.ledIf + " mA";

        const drop = s.ledVs - s.ledVf;
        if (drop <= 0) {
          body.querySelector("#led-metrics").innerHTML = `<div class="metric-card"><div class="metric-label">Status</div><div class="metric-value">Vs ≤ Vf</div></div>`;
          body.querySelector("#led-note").innerHTML = `<div class="sim-banner"><span>⚠️</span><div>Supply voltage (${s.ledVs.toFixed(1)}V) must exceed LED forward voltage (${s.ledVf}V) for current to flow.</div></div>`;
          return;
        }
        const Rexact = drop / (s.ledIf / 1000);
        const Re12 = E12.find((r) => r >= Rexact) || E12[E12.length - 1];
        const actualIf = (drop / Re12) * 1000;
        const pR = drop * (actualIf / 1000);

        body.querySelector("#led-metrics").innerHTML = `
          <div class="metric-card"><div class="metric-label">Exact R</div><div class="metric-value">${fmtResistance(Rexact)}</div></div>
          <div class="metric-card"><div class="metric-label">Nearest E12</div><div class="metric-value">${fmtResistance(Re12)}</div></div>
          <div class="metric-card"><div class="metric-label">Actual If</div><div class="metric-value">${actualIf.toFixed(1)} mA</div></div>
          <div class="metric-card"><div class="metric-label">Resistor Power</div><div class="metric-value">${fmtPower(pR)}</div></div>
        `;
        body.querySelector("#led-note").innerHTML = `<div class="sim-banner info"><span>💡</span><div>Use a standard <strong>${fmtResistance(Re12)}</strong> resistor in series with the ${s.ledPreset.toUpperCase()} LED.</div></div>`;
      };

      body.querySelector("#led-vs").addEventListener("input", updateLed);
      body.querySelector("#led-preset").addEventListener("change", updateLed);
      body.querySelector("#led-if").addEventListener("input", updateLed);
      updateLed();
    } else if (s.tab === "diode") {
      const DIODES = {
        si: { name: "Silicon (1N4148 / 1N4007)", vf: 0.7, is: 1e-9, n: 1.9 },
        schottky: { name: "Schottky (1N5819)", vf: 0.3, is: 1e-5, n: 1.2 },
        led: { name: "Red LED", vf: 1.8, is: 1e-18, n: 2.0 }
      };
      body.innerHTML = `
        <div class="lab-split">
          <div class="control-group">
            <div class="slider-field">
              <div class="slider-label-row"><span>Diode Type</span></div>
              <select id="d-type" class="select-input" style="width:100%">
                ${Object.entries(DIODES).map(([k, d]) => `<option value="${k}"${s.diodeType === k ? " selected" : ""}>${d.name} (Vf ≈ ${d.vf}V)</option>`).join("")}
              </select>
            </div>
            <div class="slider-field">
              <div class="slider-label-row"><span>Applied Bias Voltage (Vd)</span><span class="slider-val" id="d-v-lbl"></span></div>
              <input type="range" id="d-v" min="-2" max="2.2" step="0.02" value="${s.diodeV}" />
            </div>
            <div class="metric-grid" id="d-metrics"></div>
          </div>
          <div class="visual-stage">
            <div class="canvas-wrap"><canvas id="d-canvas"></canvas></div>
          </div>
        </div>
      `;

      const updateDiode = () => {
        s.diodeType = body.querySelector("#d-type").value;
        s.diodeV = parseFloat(body.querySelector("#d-v").value);
        const d = DIODES[s.diodeType];
        body.querySelector("#d-v-lbl").textContent = s.diodeV.toFixed(2) + " V";

        const Vt = 0.02585;
        const calcI = (v) => {
          if (v < 0) return -d.is * 1e3; // tiny reverse leakage
          const raw = d.is * (Math.exp(Math.min(40, v / (d.n * Vt))) - 1);
          return Math.min(0.05, raw); // cap at 50 mA for display
        };
        const curI = calcI(s.diodeV);
        const region = s.diodeV < 0 ? "Reverse Bias (Blocking)" : (s.diodeV < d.vf * 0.8 ? "Sub-threshold" : "Forward Conducting");

        body.querySelector("#d-metrics").innerHTML = `
          <div class="metric-card"><div class="metric-label">Knee Voltage</div><div class="metric-value">${d.vf.toFixed(2)} V</div></div>
          <div class="metric-card"><div class="metric-label">Diode Current</div><div class="metric-value">${fmtCurrent(curI)}</div></div>
          <div class="metric-card"><div class="metric-label">Region</div><div class="metric-value" style="font-size:13px">${region}</div></div>
        `;

        const c = getThemeColors();
        const info = setupHiDPICanvas(body.querySelector("#d-canvas"));
        if (!info) return;
        const { ctx, w, h } = info;
        ctx.fillStyle = c.bg;
        ctx.fillRect(0, 0, w, h);

        const pad = { l: 38, r: 16, t: 18, b: 28 };
        const pw = w - pad.l - pad.r;
        const ph = h - pad.t - pad.b;
        const minV = -2, maxV = 2.2, maxI = 0.05;
        const zeroX = pad.l + ((0 - minV) / (maxV - minV)) * pw;
        const zeroY = pad.t + ph * 0.88;

        // Axes
        ctx.strokeStyle = c.border;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(pad.l, zeroY); ctx.lineTo(pad.l + pw, zeroY); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(zeroX, pad.t); ctx.lineTo(zeroX, pad.t + ph); ctx.stroke();

        // Curve
        ctx.strokeStyle = c.teal;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const v = minV + (i / 140) * (maxV - minV);
          const ii = calcI(v);
          const x = pad.l + ((v - minV) / (maxV - minV)) * pw;
          const y = zeroY - (ii / maxI) * (zeroY - pad.t);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Cursor dot
        const cx = pad.l + ((s.diodeV - minV) / (maxV - minV)) * pw;
        const cy = zeroY - (curI / maxI) * (zeroY - pad.t);
        ctx.fillStyle = c.amber;
        ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = c.muted;
        ctx.font = "11px sans-serif";
        ctx.fillText("Reverse (-V)", pad.l + 4, zeroY - 6);
        ctx.fillText("Forward (+V)", pad.l + pw - 70, zeroY + 16);
        ctx.fillText("50mA", zeroX + 6, pad.t + 10);
      };

      body.querySelector("#d-type").addEventListener("change", updateDiode);
      body.querySelector("#d-v").addEventListener("input", updateDiode);
      updateDiode();
    } else {
      body.innerHTML = `
        <div class="lab-split">
          <div class="control-group">
            <div class="slider-field">
              <div class="slider-label-row"><span>Base Input (Vin)</span><span class="slider-val" id="bjt-vin-lbl"></span></div>
              <input type="range" id="bjt-vin" min="0" max="5" step="0.1" value="${s.bjtVin}" />
            </div>
            <div class="slider-field">
              <div class="slider-label-row"><span>Base Resistor (Rb)</span><span class="slider-val" id="bjt-rb-lbl"></span></div>
              <input type="range" id="bjt-rb" min="220" max="22000" step="220" value="${s.bjtRb}" />
            </div>
            <div class="slider-field">
              <div class="slider-label-row"><span>Collector Load (Rc)</span><span class="slider-val" id="bjt-rc-lbl"></span></div>
              <input type="range" id="bjt-rc" min="47" max="2200" step="10" value="${s.bjtRc}" />
            </div>
            <div class="slider-field">
              <div class="slider-label-row"><span>Current Gain (β / hFE)</span><span class="slider-val" id="bjt-beta-lbl"></span></div>
              <input type="range" id="bjt-beta" min="20" max="300" step="10" value="${s.bjtBeta}" />
            </div>
          </div>
          <div class="visual-stage">
            <div id="bjt-metrics" class="metric-grid" style="margin-top:0"></div>
            <div id="bjt-state"></div>
          </div>
        </div>
      `;

      const updateBjt = () => {
        s.bjtVin = parseFloat(body.querySelector("#bjt-vin").value);
        s.bjtRb = parseFloat(body.querySelector("#bjt-rb").value);
        s.bjtRc = parseFloat(body.querySelector("#bjt-rc").value);
        s.bjtBeta = parseFloat(body.querySelector("#bjt-beta").value);

        body.querySelector("#bjt-vin-lbl").textContent = s.bjtVin.toFixed(1) + " V";
        body.querySelector("#bjt-rb-lbl").textContent = fmtResistance(s.bjtRb);
        body.querySelector("#bjt-rc-lbl").textContent = fmtResistance(s.bjtRc);
        body.querySelector("#bjt-beta-lbl").textContent = s.bjtBeta;

        const Ib = s.bjtVin > 0.7 ? (s.bjtVin - 0.7) / s.bjtRb : 0;
        const IcSat = (s.bjtVcc - 0.2) / s.bjtRc;
        const Ic = Math.min(s.bjtBeta * Ib, IcSat);
        const stateLabel = Ib <= 0 ? "CUTOFF (Switch OFF)" : (s.bjtBeta * Ib >= IcSat ? "SATURATION (Switch ON)" : "ACTIVE (Linear)");
        const badgeCls = Ib <= 0 ? "amber" : (s.bjtBeta * Ib >= IcSat ? "green" : "red");

        body.querySelector("#bjt-metrics").innerHTML = `
          <div class="metric-card"><div class="metric-label">Base Current (Ib)</div><div class="metric-value">${fmtCurrent(Ib)}</div></div>
          <div class="metric-card"><div class="metric-label">Collector (Ic)</div><div class="metric-value">${fmtCurrent(Ic)}</div></div>
          <div class="metric-card"><div class="metric-label">Ic_sat (Max)</div><div class="metric-value">${fmtCurrent(IcSat)}</div></div>
        `;
        body.querySelector("#bjt-state").innerHTML = `
          <div style="margin-top:6px"><span class="badge-chip ${badgeCls}">${stateLabel}</span></div>
          <p style="margin:8px 0 0;font-size:13px;color:var(--text-muted)">
            For a clean low-side switch (Vcc = ${s.bjtVcc}V), ensure β·Ib &gt; Ic_sat so the transistor saturates with minimal Vce (~0.2V).
          </p>
        `;
      };

      body.querySelectorAll("input[type='range']").forEach((el) => el.addEventListener("input", updateBjt));
      updateBjt();
    }
  }

  // =========================================================================
  // 8. LOGIC GATES SIMULATOR
  // =========================================================================
  function renderLogicGates(container) {
    const s = state.logic_gates;
    const GATES = {
      AND: (a, b) => (a & b),
      OR: (a, b) => (a | b),
      NOT: (a) => (a ? 0 : 1),
      NAND: (a, b) => ((a & b) ? 0 : 1),
      NOR: (a, b) => ((a | b) ? 0 : 1),
      XOR: (a, b) => (a ^ b),
      XNOR: (a, b) => ((a ^ b) ? 0 : 1)
    };

    const isNot = s.gate === "NOT";
    const out = GATES[s.gate](s.A, s.B);
    const c = getThemeColors();
    const colA = s.A ? c.green : c.muted;
    const colB = s.B ? c.green : c.muted;
    const colOut = out ? c.green : c.muted;

    const gatePath = {
      AND: `<path d="M 120 45 L 170 45 A 45 45 0 0 1 170 135 L 120 135 Z" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" />`,
      NAND: `<path d="M 120 45 L 170 45 A 45 45 0 0 1 170 135 L 120 135 Z" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" /><circle cx="223" cy="90" r="7" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" />`,
      OR: `<path d="M 115 45 Q 145 90 115 135 Q 185 135 220 90 Q 185 45 115 45 Z" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" />`,
      NOR: `<path d="M 115 45 Q 145 90 115 135 Q 185 135 215 90 Q 185 45 115 45 Z" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" /><circle cx="223" cy="90" r="7" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" />`,
      XOR: `<path d="M 103 45 Q 133 90 103 135" fill="none" stroke="${c.teal}" stroke-width="3" /><path d="M 115 45 Q 145 90 115 135 Q 185 135 220 90 Q 185 45 115 45 Z" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" />`,
      XNOR: `<path d="M 103 45 Q 133 90 103 135" fill="none" stroke="${c.teal}" stroke-width="3" /><path d="M 115 45 Q 145 90 115 135 Q 185 135 215 90 Q 185 45 115 45 Z" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" /><circle cx="223" cy="90" r="7" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" />`,
      NOT: `<polygon points="125,50 125,130 208,90" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" /><circle cx="216" cy="90" r="7" fill="${c.bg}" stroke="${c.teal}" stroke-width="3" />`
    }[s.gate];

    const ttRows = isNot
      ? [[0], [1]]
      : [[0, 0], [0, 1], [1, 0], [1, 1]];

    container.innerHTML = `
      <div class="pill-tabs">
        ${Object.keys(GATES).map((g) => `<button type="button" class="pill-tab${s.gate === g ? " active" : ""}" data-gate="${g}">${g}</button>`).join("")}
      </div>
      <div class="lab-split">
        <div class="control-group">
          <div class="interactive-box">
            <div style="font-weight:700;margin-bottom:10px;">Interactive Inputs</div>
            <div class="input-row">
              <button type="button" id="lg-a" class="toggle-btn${s.A ? " high" : ""}">A = ${s.A}</button>
              ${!isNot ? `<button type="button" id="lg-b" class="toggle-btn${s.B ? " high" : ""}">B = ${s.B}</button>` : ""}
              <span class="badge-chip ${out ? "green" : ""}" style="font-size:14px;padding:7px 14px;">OUT = ${out} (${out ? "HIGH" : "LOW"})</span>
            </div>
          </div>
          <div class="visual-stage">
            <svg viewBox="0 0 340 175" aria-label="${s.gate} Gate">
              <rect x="4" y="4" width="332" height="167" rx="10" fill="${c.subtle}" stroke="${c.border}" />
              ${isNot
                ? `<line x1="40" y1="90" x2="125" y2="90" stroke="${colA}" stroke-width="4" />
                   <text x="20" y="94" font-size="13" font-weight="800" fill="${colA}">A=${s.A}</text>`
                : `<line x1="40" y1="68" x2="122" y2="68" stroke="${colA}" stroke-width="4" />
                   <text x="20" y="72" font-size="13" font-weight="800" fill="${colA}">A=${s.A}</text>
                   <line x1="40" y1="112" x2="122" y2="112" stroke="${colB}" stroke-width="4" />
                   <text x="20" y="116" font-size="13" font-weight="800" fill="${colB}">B=${s.B}</text>`
              }
              <line x1="225" y1="90" x2="292" y2="90" stroke="${colOut}" stroke-width="4" />
              ${gatePath}
              <circle cx="304" cy="90" r="14" fill="${out ? c.green : c.bg}" stroke="${colOut}" stroke-width="3" />
              <text x="304" y="94" text-anchor="middle" font-size="12" font-weight="800" fill="${out ? "#fff" : c.muted}">${out}</text>
              <text x="170" y="25" text-anchor="middle" font-size="12" font-weight="800" fill="${c.text}">${s.gate} GATE</text>
            </svg>
          </div>
        </div>
        <div class="visual-stage">
          <div style="font-weight:700;">Truth Table (${s.gate})</div>
          <table class="data-table">
            <thead><tr><th>A</th>${!isNot ? "<th>B</th>" : ""}<th>Output</th></tr></thead>
            <tbody>
              ${ttRows.map((r) => {
                const res = isNot ? GATES[s.gate](r[0]) : GATES[s.gate](r[0], r[1]);
                const active = isNot ? r[0] === s.A : (r[0] === s.A && r[1] === s.B);
                return `<tr class="${active ? "active-row" : ""}"><td>${r[0]}</td>${!isNot ? `<td>${r[1]}</td>` : ""}<td>${res}</td></tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-gate]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.gate = btn.dataset.gate;
        renderLogicGates(container);
      });
    });

    container.querySelector("#lg-a").addEventListener("click", () => {
      s.A = s.A ? 0 : 1;
      renderLogicGates(container);
    });
    const bBtn = container.querySelector("#lg-b");
    if (bBtn) {
      bBtn.addEventListener("click", () => {
        s.B = s.B ? 0 : 1;
        renderLogicGates(container);
      });
    }
  }

  // =========================================================================
  // 9. BOOLEAN ALGEBRA & DE MORGAN'S LAWS
  // =========================================================================
  function evalBooleanExpr(rawExpr, A, B, C) {
    let norm = String(rawExpr || "")
      .replace(/\bAND\b/gi, "&&")
      .replace(/\bOR\b/gi, "||")
      .replace(/\bNOT\b/gi, "!")
      .replace(/\bXOR\b/gi, "^")
      .replace(/\*/g, "&&")
      .replace(/\+/g, "||")
      .replace(/~/g, "!");

    if (!/^[ABCabc01!&|^()\s]+$/.test(norm)) {
      throw new Error("Only A, B, C, 0, 1, !, &&, ||, ^, and parentheses are allowed.");
    }

    // Safe recursive-descent parser for Boolean expressions
    let pos = 0;
    const str = norm.replace(/\s+/g, "");
    const peek = () => str[pos];

    function parseOr() {
      let left = parseXor();
      while (str.slice(pos, pos + 2) === "||") {
        pos += 2;
        const right = parseXor();
        left = left || right;
      }
      return left;
    }

    function parseXor() {
      let left = parseAnd();
      while (peek() === "^") {
        pos += 1;
        const right = parseAnd();
        left = Boolean(left) !== Boolean(right);
      }
      return left;
    }

    function parseAnd() {
      let left = parseUnary();
      while (str.slice(pos, pos + 2) === "&&") {
        pos += 2;
        const right = parseUnary();
        left = left && right;
      }
      return left;
    }

    function parseUnary() {
      if (peek() === "!") {
        pos += 1;
        return !parseUnary();
      }
      if (peek() === "(") {
        pos += 1;
        const val = parseOr();
        if (peek() !== ")") throw new Error("Missing closing parenthesis");
        pos += 1;
        return val;
      }
      const ch = (peek() || "").toUpperCase();
      pos += 1;
      if (ch === "A") return Boolean(A);
      if (ch === "B") return Boolean(B);
      if (ch === "C") return Boolean(C);
      if (ch === "1") return true;
      if (ch === "0") return false;
      throw new Error("Unexpected token in expression");
    }

    const res = parseOr();
    if (pos < str.length) throw new Error("Unexpected trailing characters");
    return res ? 1 : 0;
  }

  function renderBoolean(container) {
    const s = state.boolean;
    const PRESETS = [
      { label: "!(A && B)", vars: 2, dm: true },
      { label: "!(A || B)", vars: 2, dm: true },
      { label: "(A && B) || C", vars: 3, dm: false },
      { label: "(A ^ B) && C", vars: 3, dm: false },
      { label: "A && (B || !C)", vars: 3, dm: false }
    ];

    container.innerHTML = `
      <div class="pill-tabs">
        <button type="button" class="pill-tab${s.vars === 2 ? " active" : ""}" data-bvars="2">2 Variables (A, B)</button>
        <button type="button" class="pill-tab${s.vars === 3 ? " active" : ""}" data-bvars="3">3 Variables (A, B, C)</button>
      </div>
      <div class="control-group" style="margin-bottom:14px;">
        <div class="input-row">
          <input type="text" id="bool-expr" class="text-input" style="flex:1;min-width:220px;" value="${s.expr}" placeholder="e.g. !(A && B)" />
          <button type="button" id="bool-eval-btn" class="btn btn-primary">Generate Truth Table</button>
        </div>
        <div class="input-row">
          <span style="font-size:12px;color:var(--text-muted);font-weight:600;">Presets:</span>
          ${PRESETS.map((p) => `<button type="button" class="btn btn-secondary btn-sm" data-bpreset="${p.label}" data-pvars="${p.vars}">${p.label}</button>`).join("")}
        </div>
      </div>
      <div id="bool-output"></div>
    `;

    function updateTable() {
      s.expr = container.querySelector("#bool-expr").value.trim();
      const outEl = container.querySelector("#bool-output");
      const showDeMorgan = s.expr === "!(A && B)" || s.expr === "!(A || B)";
      const dmExpr = s.expr === "!(A && B)" ? "!A || !B" : "!A && !B";

      try {
        const rows = [];
        const total = s.vars === 2 ? 4 : 8;
        for (let i = 0; i < total; i++) {
          const A = s.vars === 2 ? (i >> 1) & 1 : (i >> 2) & 1;
          const B = s.vars === 2 ? i & 1 : (i >> 1) & 1;
          const C = s.vars === 3 ? i & 1 : 0;
          const res = evalBooleanExpr(s.expr, A, B, C);
          const dmRes = showDeMorgan ? evalBooleanExpr(dmExpr, A, B, C) : null;
          rows.push({ A, B, C, res, dmRes });
        }

        outEl.innerHTML = `
          ${showDeMorgan ? `<div class="sim-banner info" style="margin-bottom:12px;"><span>✓</span><div><strong>De Morgan's Equivalence Verified:</strong> <code>${s.expr}</code> produces the exact same output column as <code>${dmExpr}</code> for every input combination!</div></div>` : ""}
          <table class="data-table">
            <thead>
              <tr>
                <th>A</th><th>B</th>${s.vars === 3 ? "<th>C</th>" : ""}
                <th>${s.expr}</th>
                ${showDeMorgan ? `<th>${dmExpr} (De Morgan)</th>` : ""}
              </tr>
            </thead>
            <tbody>
              ${rows.map((r) => `
                <tr>
                  <td>${r.A}</td><td>${r.B}</td>${s.vars === 3 ? `<td>${r.C}</td>` : ""}
                  <td style="font-weight:800;color:${r.res ? "var(--accent-green)" : "var(--text-muted)"}">${r.res}</td>
                  ${showDeMorgan ? `<td style="font-weight:800;color:${r.dmRes ? "var(--accent-teal)" : "var(--text-muted)"}">${r.dmRes}</td>` : ""}
                </tr>
              `).join("")}
            </tbody>
          </table>
        `;
      } catch (err) {
        outEl.innerHTML = `<div class="sim-banner"><span>⚠️</span><div>${err.message}</div></div>`;
      }
    }

    container.querySelectorAll("[data-bvars]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.vars = parseInt(btn.dataset.bvars, 10);
        renderBoolean(container);
      });
    });

    container.querySelectorAll("[data-bpreset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.expr = btn.dataset.bpreset;
        s.vars = parseInt(btn.dataset.pvars, 10);
        renderBoolean(container);
      });
    });

    container.querySelector("#bool-eval-btn").addEventListener("click", updateTable);
    container.querySelector("#bool-expr").addEventListener("keydown", (e) => {
      if (e.key === "Enter") updateTable();
    });
    updateTable();
  }

  // =========================================================================
  // 10. DIGITAL ELECTRONICS (Number Systems + Bitwise + Flip-Flop)
  // =========================================================================
  function renderDigital(container) {
    const s = state.digital;
    const binStr = s.val.toString(2).padStart(8, "0");
    const hexStr = "0x" + s.val.toString(16).toUpperCase().padStart(2, "0");

    let bwResult = 0;
    if (s.bitwiseOp === "AND") bwResult = s.val & s.opB;
    else if (s.bitwiseOp === "OR") bwResult = s.val | s.opB;
    else if (s.bitwiseOp === "XOR") bwResult = s.val ^ s.opB;
    else if (s.bitwiseOp === "NOT") bwResult = (~s.val) & 0xff;
    else if (s.bitwiseOp === "SHL") bwResult = (s.val << 1) & 0xff;
    else if (s.bitwiseOp === "SHR") bwResult = (s.val >> 1) & 0xff;

    container.innerHTML = `
      <div class="lab-split">
        <div class="control-group">
          <h3 style="margin:0;font-size:15px;">🔢 8-Bit Number Systems & Bitwise Visualizer</h3>
          <div class="calc-grid">
            <div class="slider-field">
              <div class="slider-label-row"><span>Decimal (0–255)</span></div>
              <input type="number" id="dig-dec" class="text-input" style="width:100%" min="0" max="255" value="${s.val}" />
            </div>
            <div class="slider-field">
              <div class="slider-label-row"><span>Hexadecimal</span></div>
              <input type="text" id="dig-hex" class="text-input" style="width:100%" value="${hexStr}" />
            </div>
            <div class="slider-field">
              <div class="slider-label-row"><span>Binary</span></div>
              <input type="text" id="dig-bin" class="text-input" style="width:100%" value="${binStr}" />
            </div>
          </div>

          <div class="interactive-box">
            <div style="font-size:12px;font-weight:700;margin-bottom:8px;color:var(--text-muted)">Click any bit to toggle (MSB b7 → LSB b0):</div>
            <div class="bit-grid">
              ${[7, 6, 5, 4, 3, 2, 1, 0].map((bit) => {
                const on = (s.val >> bit) & 1;
                return `
                  <button type="button" class="bit-box${on ? " on" : ""}" data-bit="${bit}">
                    <span class="bit-val">${on}</span>
                    <span class="bit-weight">2^${bit}=${1 << bit}</span>
                  </button>
                `;
              }).join("")}
            </div>
          </div>

          <div class="interactive-box">
            <div class="input-row" style="justify-content:space-between;margin-bottom:8px;">
              <strong>Bitwise Operation</strong>
              <select id="dig-bw-op" class="select-input">
                <option value="AND"${s.bitwiseOp === "AND" ? " selected" : ""}>A &amp; B (AND)</option>
                <option value="OR"${s.bitwiseOp === "OR" ? " selected" : ""}>A | B (OR)</option>
                <option value="XOR"${s.bitwiseOp === "XOR" ? " selected" : ""}>A ^ B (XOR)</option>
                <option value="NOT"${s.bitwiseOp === "NOT" ? " selected" : ""}>~A (8-bit NOT)</option>
                <option value="SHL"${s.bitwiseOp === "SHL" ? " selected" : ""}>A &lt;&lt; 1 (Shift Left)</option>
                <option value="SHR"${s.bitwiseOp === "SHR" ? " selected" : ""}>A &gt;&gt; 1 (Shift Right)</option>
              </select>
            </div>
            ${["AND", "OR", "XOR"].includes(s.bitwiseOp) ? `
            <div class="slider-label-row" style="margin-bottom:6px;">
              <span>Operand B (Mask)</span>
              <span class="slider-val">${s.opB} (0b${s.opB.toString(2).padStart(8, "0")})</span>
            </div>
            <input type="range" id="dig-opb" min="0" max="255" value="${s.opB}" style="width:100%;accent-color:var(--accent-teal)" />
            ` : ""}
            <div class="formula-box" style="margin-top:8px;">Result: ${bwResult}  |  0b${bwResult.toString(2).padStart(8, "0")}  |  0x${bwResult.toString(16).toUpperCase().padStart(2, "0")}</div>
          </div>
        </div>

        <div class="visual-stage">
          <h3 style="margin:0;font-size:15px;">⏱️ Latches & Flip-Flops (1-Bit Memory)</h3>
          <div class="pill-tabs" style="margin-bottom:4px;">
            <button type="button" class="pill-tab${s.ffMode === "dff" ? " active" : ""}" data-ff="dff">D Flip-Flop (Edge Triggered)</button>
            <button type="button" class="pill-tab${s.ffMode === "sr" ? " active" : ""}" data-ff="sr">SR Latch (Async)</button>
          </div>
          ${s.ffMode === "dff" ? `
            <p style="margin:0;font-size:13px;color:var(--text-muted)">A D Flip-Flop samples input <strong>D</strong> only on the rising clock edge (↑CLK) and holds <strong>Q</strong> until the next clock pulse.</p>
            <div class="input-row">
              <button type="button" id="dff-d" class="toggle-btn${s.dffD ? " high" : ""}">D = ${s.dffD}</button>
              <button type="button" id="dff-clk" class="btn btn-primary">Pulse ↑CLK</button>
            </div>
            <div class="metric-grid">
              <div class="metric-card"><div class="metric-label">Stored Q</div><div class="metric-value" style="color:${s.dffQ ? "var(--accent-green)" : "var(--text-muted)"}">${s.dffQ}</div></div>
              <div class="metric-card"><div class="metric-label">Inverted Q̅</div><div class="metric-value">${s.dffQ ? 0 : 1}</div></div>
            </div>
          ` : `
            <p style="margin:0;font-size:13px;color:var(--text-muted)">An SR Latch sets Q=1 when S=1, resets Q=0 when R=1, and holds state when S=0, R=0. S=1 &amp; R=1 is invalid.</p>
            <div class="input-row">
              <button type="button" id="sr-s" class="toggle-btn${s.srS ? " high" : ""}">S = ${s.srS}</button>
              <button type="button" id="sr-r" class="toggle-btn${s.srR ? " high" : ""}">R = ${s.srR}</button>
            </div>
            ${s.srS && s.srR
              ? `<div class="sim-banner"><span>⚠️</span><div><strong>Invalid State (S=1, R=1):</strong> Both Q and Q̅ are forced into a race condition.</div></div>`
              : `<div class="metric-grid">
                  <div class="metric-card"><div class="metric-label">Output Q</div><div class="metric-value" style="color:${s.srQ ? "var(--accent-green)" : "var(--text-muted)"}">${s.srQ}</div></div>
                  <div class="metric-card"><div class="metric-label">Output Q̅</div><div class="metric-value">${s.srQ ? 0 : 1}</div></div>
                </div>`
            }
          `}
        </div>
      </div>
    `;

    container.querySelectorAll("[data-bit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bit = parseInt(btn.dataset.bit, 10);
        s.val = s.val ^ (1 << bit);
        renderDigital(container);
      });
    });

    container.querySelector("#dig-dec").addEventListener("change", (e) => {
      const n = Math.max(0, Math.min(255, parseInt(e.target.value, 10) || 0));
      s.val = n;
      renderDigital(container);
    });
    container.querySelector("#dig-hex").addEventListener("change", (e) => {
      const n = Math.max(0, Math.min(255, parseInt(e.target.value, 16) || 0));
      s.val = n;
      renderDigital(container);
    });
    container.querySelector("#dig-bin").addEventListener("change", (e) => {
      const clean = e.target.value.replace(/[^01]/g, "");
      const n = Math.max(0, Math.min(255, parseInt(clean || "0", 2)));
      s.val = n;
      renderDigital(container);
    });
    container.querySelector("#dig-bw-op").addEventListener("change", (e) => {
      s.bitwiseOp = e.target.value;
      renderDigital(container);
    });
    const opb = container.querySelector("#dig-opb");
    if (opb) {
      opb.addEventListener("input", (e) => {
        s.opB = parseInt(e.target.value, 10);
        renderDigital(container);
      });
    }

    container.querySelectorAll("[data-ff]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.ffMode = btn.dataset.ff;
        renderDigital(container);
      });
    });

    const dffD = container.querySelector("#dff-d");
    const dffClk = container.querySelector("#dff-clk");
    if (dffD) dffD.addEventListener("click", () => { s.dffD = s.dffD ? 0 : 1; renderDigital(container); });
    if (dffClk) dffClk.addEventListener("click", () => { s.dffQ = s.dffD; renderDigital(container); });

    const srS = container.querySelector("#sr-s");
    const srR = container.querySelector("#sr-r");
    if (srS) srS.addEventListener("click", () => {
      s.srS = s.srS ? 0 : 1;
      if (s.srS && !s.srR) s.srQ = 1;
      renderDigital(container);
    });
    if (srR) srR.addEventListener("click", () => {
      s.srR = s.srR ? 0 : 1;
      if (s.srR && !s.srS) s.srQ = 0;
      renderDigital(container);
    });
  }

  // =========================================================================
  // 11. BASIC OP-AMP CIRCUITS
  // =========================================================================
  function renderOpAmp(container) {
    const s = state.opamp;
    container.innerHTML = `
      <div class="pill-tabs">
        <button type="button" class="pill-tab${s.mode === "noninv" ? " active" : ""}" data-op="noninv">Non-Inverting (Av = 1 + Rf/Rin)</button>
        <button type="button" class="pill-tab${s.mode === "inv" ? " active" : ""}" data-op="inv">Inverting (Av = -Rf/Rin)</button>
      </div>
      <div class="lab-split">
        <div class="control-group">
          <div class="slider-field">
            <div class="slider-label-row"><span>Input Resistor (Rin)</span><span class="slider-val" id="op-rin-lbl"></span></div>
            <input type="range" id="op-rin" min="1" max="100" step="1" value="${s.Rin}" />
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>Feedback Resistor (Rf)</span><span class="slider-val" id="op-rf-lbl"></span></div>
            <input type="range" id="op-rf" min="1" max="200" step="1" value="${s.Rf}" />
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>Input Peak (Vin_peak)</span><span class="slider-val" id="op-vin-lbl"></span></div>
            <input type="range" id="op-vin" min="0.1" max="5" step="0.1" value="${s.Vin}" />
          </div>
          <div class="slider-field">
            <div class="slider-label-row"><span>Supply Rails (±Vcc)</span><span class="slider-val" id="op-vcc-lbl"></span></div>
            <input type="range" id="op-vcc" min="3" max="15" step="0.5" value="${s.Vcc}" />
          </div>
        </div>
        <div class="visual-stage">
          <div class="canvas-wrap"><canvas id="op-canvas"></canvas></div>
          <div class="metric-grid" id="op-metrics"></div>
          <div id="op-clip-banner"></div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-op]").forEach((btn) => {
      btn.addEventListener("click", () => {
        s.mode = btn.dataset.op;
        renderOpAmp(container);
      });
    });

    function update() {
      s.Rin = parseFloat(container.querySelector("#op-rin").value);
      s.Rf = parseFloat(container.querySelector("#op-rf").value);
      s.Vin = parseFloat(container.querySelector("#op-vin").value);
      s.Vcc = parseFloat(container.querySelector("#op-vcc").value);

      container.querySelector("#op-rin-lbl").textContent = s.Rin + " kΩ";
      container.querySelector("#op-rf-lbl").textContent = s.Rf + " kΩ";
      container.querySelector("#op-vin-lbl").textContent = s.Vin.toFixed(1) + " V";
      container.querySelector("#op-vcc-lbl").textContent = "±" + s.Vcc.toFixed(1) + " V";

      const Av = s.mode === "noninv" ? 1 + s.Rf / s.Rin : -(s.Rf / s.Rin);
      const idealPeak = Math.abs(Av * s.Vin);
      const clipped = idealPeak > s.Vcc;
      const actualPeak = Math.min(idealPeak, s.Vcc);

      container.querySelector("#op-metrics").innerHTML = `
        <div class="metric-card"><div class="metric-label">Voltage Gain (Av)</div><div class="metric-value">${Av.toFixed(2)}×</div></div>
        <div class="metric-card"><div class="metric-label">Ideal Vout Peak</div><div class="metric-value">${idealPeak.toFixed(2)} V</div></div>
        <div class="metric-card"><div class="metric-label">Actual Vout Peak</div><div class="metric-value">${actualPeak.toFixed(2)} V</div></div>
      `;

      container.querySelector("#op-clip-banner").innerHTML = clipped
        ? `<div class="sim-banner" style="border-color:var(--accent-red);background:rgba(225,29,72,0.1)"><span>⚠️</span><div><strong>SATURATION CLIPPING:</strong> Ideal output (±${idealPeak.toFixed(2)}V) exceeds ±${s.Vcc.toFixed(1)}V rails. Output is clipped flat at the rails!</div></div>`
        : `<div class="sim-banner info"><span>✓</span><div><strong>LINEAR OPERATION:</strong> Output swings cleanly within ±${s.Vcc.toFixed(1)}V supply rails without clipping.</div></div>`;

      const c = getThemeColors();
      const info = setupHiDPICanvas(container.querySelector("#op-canvas"));
      if (!info) return;
      const { ctx, w, h } = info;
      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, w, h);

      const pad = { l: 42, r: 16, t: 18, b: 22 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;
      const midY = pad.t + ph / 2;
      const maxScale = Math.max(s.Vcc * 1.25, s.Vin * 1.25);

      // Zero line & rails
      ctx.strokeStyle = c.border;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.l, midY); ctx.lineTo(pad.l + pw, midY); ctx.stroke();

      const yPosRail = midY - (s.Vcc / maxScale) * (ph / 2);
      const yNegRail = midY + (s.Vcc / maxScale) * (ph / 2);
      ctx.strokeStyle = c.red;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(pad.l, yPosRail); ctx.lineTo(pad.l + pw, yPosRail); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pad.l, yNegRail); ctx.lineTo(pad.l + pw, yNegRail); ctx.stroke();
      ctx.setLineDash([]);

      // Vin sine wave
      ctx.strokeStyle = c.blue;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const theta = (i / 160) * Math.PI * 4;
        const v = s.Vin * Math.sin(theta);
        const x = pad.l + (i / 160) * pw;
        const y = midY - (v / maxScale) * (ph / 2);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Vout sine wave (clipped at ±Vcc)
      ctx.strokeStyle = clipped ? c.amber : c.teal;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const theta = (i / 160) * Math.PI * 4;
        const rawV = Av * s.Vin * Math.sin(theta);
        const v = Math.max(-s.Vcc, Math.min(s.Vcc, rawV));
        const x = pad.l + (i / 160) * pw;
        const y = midY - (v / maxScale) * (ph / 2);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = c.muted;
      ctx.font = "11px sans-serif";
      ctx.fillText(`+${s.Vcc.toFixed(1)}V`, 4, yPosRail + 4);
      ctx.fillText(`-${s.Vcc.toFixed(1)}V`, 4, yNegRail + 4);
      ctx.fillStyle = c.blue;
      ctx.fillText("Vin", pad.l + 6, pad.t + 12);
      ctx.fillStyle = clipped ? c.amber : c.teal;
      ctx.fillText(clipped ? "Vout (Clipped)" : "Vout", pad.l + 36, pad.t + 12);
    }

    container.querySelectorAll("input[type='range']").forEach((el) => el.addEventListener("input", update));
    update();
  }

  // --- Boot ---
  function init() {
    if (window.CircuitPlatform) {
      CircuitPlatform.renderNav("fundamentals");
    }

    const hash = (window.location.hash || "").replace("#", "");
    if (LESSONS.some((l) => l.id === hash)) {
      activeLessonId = hash;
    }

    renderSidebar();
    renderActiveLesson();

    if (window.CircuitFlowcharts && window.CircuitFlowcharts.renderTieredQuiz) {
      window.CircuitFlowcharts.renderTieredQuiz("fund-quiz-mount", {
        kicker: "ELECTRONICS FUNDAMENTALS PRACTICE BANK",
        title: "Practice Questions with Worked Explanations",
        subtitle: "Apply Ohm's Law, Kirchhoff rules, RC time constants, transistor drivers, and op-amp limits.",
        storageKey: "circuitlab_fundamentals_quiz_v1",
        questions: [
          {
            level: "beginner",
            q: "From a 5.0 V GPIO driving a Red LED (Vf = 2.0 V) at 15 mA, what series resistor value is needed by Ohm's Law?",
            options: ["47 Ω", "200 Ω (use standard 220 Ω)", "1.5 kΩ", "10 kΩ"],
            answer: 1,
            why: "R = (Vs - Vf) / I = (5.0 V - 2.0 V) / 0.015 A = 200 Ω. Choosing the next standard value 220 Ω gives ~13.6 mA, well within safe LED and pin limits."
          },
          {
            level: "beginner",
            q: "A resistor code reads Brown – Black – Red – Gold. What are its resistance and tolerance?",
            options: ["100 Ω ±5%", "1,000 Ω (1 kΩ) ±5%", "10 kΩ ±5%", "120 Ω ±10%"],
            answer: 1,
            why: "Brown = 1, Black = 0, Red multiplier = x10^2 (100), Gold = ±5%. So 10 x 100 = 1,000 Ω (1 kΩ) ±5%."
          },
          {
            level: "beginner",
            q: "Two identical 1 kΩ resistors are connected in parallel. What is their equivalent resistance?",
            options: ["2 kΩ", "1 kΩ", "500 Ω", "250 Ω"],
            answer: 2,
            why: "For equal parallel resistors, Req = R / N = 1,000 Ω / 2 = 500 Ω. Adding parallel branches always lowers total equivalent resistance."
          },
          {
            level: "beginner",
            q: "Using P = I²R, how much heat power is dissipated when 20 mA (0.02 A) flows through a 470 Ω resistor?",
            options: ["0.188 W (safe on a 0.25 W resistor)", "1.88 W (burns 0.25 W immediately)", "9.4 W", "0.0094 W"],
            answer: 0,
            why: "P = (0.02 A)² x 470 Ω = 0.0004 x 470 = 0.188 W, which stays under a standard 1/4 W (0.25 W) package rating."
          },
          {
            level: "intermediate",
            q: "A 5.0 V MQ-2 analog output passes through a voltage divider with R1 = 1 kΩ (top) and R2 = 2 kΩ (bottom to GND). What voltage reaches the MCU ADC node?",
            options: ["1.67 V", "2.50 V", "3.33 V", "5.00 V"],
            answer: 2,
            why: "Vout = Vin x R2 / (R1 + R2) = 5.0 V x 2 / (1 + 2) = 3.33 V. (For extra 3.3V headroom under 5.25V USB spikes, 1 kΩ + 1.8 kΩ yields ~3.21 V.)"
          },
          {
            level: "intermediate",
            q: "What is the time constant τ = R × C of a 10 kΩ resistor charging a 10 µF capacitor, and how full is it after 1τ?",
            options: ["τ = 1 ms, ~50% charged", "τ = 100 ms, ~63.2% charged", "τ = 1 s, ~99% charged", "τ = 10 ms, ~36.8% charged"],
            answer: 1,
            why: "τ = 10,000 Ω x 10 x 10^-6 F = 0.1 s (100 ms). A charging RC curve reaches (1 - e^-1) ≈ 63.2% of target after 1τ and >99% after 5τ."
          },
          {
            level: "intermediate",
            q: "At a breadboard node, 18 mA enters from a 5V regulator and 7 mA flows through a sensor LED. By Kirchhoff's Current Law (KCL), how much enters the remaining branch?",
            options: ["25 mA", "18 mA", "11 mA", "7 mA"],
            answer: 2,
            why: "KCL states total current entering a node equals total current leaving: 18 mA = 7 mA + I_rem, so I_rem = 11 mA."
          },
          {
            level: "intermediate",
            q: "Why do we place a diode in reverse-bias across a DC relay coil switched by an NPN transistor?",
            options: ["To double the coil magnetic field", "To provide a safe circulating path for inductive flyback current when turning OFF", "To convert DC into I2C data", "To limit base current into the transistor"],
            answer: 1,
            why: "When inductor current is interrupted abruptly, V = L(di/dt) produces a high negative voltage spike. The flyback diode clamps it safely around Vf above VCC."
          },
          {
            level: "advanced",
            q: "A non-inverting op-amp powered by single +5V/0V rails has R_in = 10 kΩ and feedback R_f = 20 kΩ. With Vin = 2.0 V, what happens ideally and in practice?",
            options: ["Gain = 3, ideal output = 6.0 V, so a 5V-rail op-amp saturates/clips near or below 5.0 V", "Gain = 2, output = 4.0 V linearly", "Gain = 0.5, output = 1.0 V", "Output swings to -6.0 V"],
            answer: 0,
            why: "Non-inverting gain Av = 1 + Rf/Rin = 1 + 20k/10k = 3, giving 6.0 V ideally—impossible with a +5V supply rail, causing output clipping."
          },
          {
            level: "advanced",
            q: "Which 2-input digital gate outputs LOW (0) ONLY when both inputs A and B are HIGH (1)?",
            options: ["XOR", "NOR", "NAND", "AND"],
            answer: 2,
            why: "NAND = NOT(A · B): 0·0->1, 0·1->1, 1·0->1, 1·1->0. Because NAND is functionally complete, any Boolean expression can be built from NAND gates."
          }
        ]
      });
    }

    // Redraw canvas-based lessons on theme toggle or resize
    const themeBtn = document.querySelector(".pnav-theme-btn");
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        setTimeout(renderActiveLesson, 20);
      });
    }
    window.addEventListener("resize", () => {
      if (["ohms", "rc", "diodes_transistors", "opamp"].includes(activeLessonId)) {
        renderActiveLesson();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
