(function (global) {
  "use strict";

  const VERIFIED_FLOWCHARTS = [
    {
      id: "fc-arduino-sketch",
      level: "beginner",
      title: "Arduino Uno R3 Schematic & Sketch Execution Flow",
      vendor: "Arduino Official Documentation",
      summary: "Exact execution lifecycle from power-on reset, core timer init(), one-time setup(), into continuous loop() & serialEvent polling.",
      pdfUrl: "assets/flowcharts/arduino-uno-rev3-schematic.pdf?download=1",
      pdfLabel: "Download Uno R3 Schematic PDF (81 KB)",
      sourceLabel: "Verified Source: docs.arduino.cc",
      sourceUrl: "https://docs.arduino.cc/learn/programming/sketches/",
      nodes: [
        { label: "Power-On / Reset", note: "ATmega328P vectors to reset address; Optiboot checks briefly for UART sketch upload." },
        { label: "init() Core Setup", note: "Configures Timer0 (millis/micros) and ADC prescalers before user code runs." },
        { label: "setup()", note: "Runs ONCE: initialize pinMode(), Serial.begin(), and I2C/SPI objects." },
        { label: "loop() Iteration", note: "Executes continuously: read sensors, run non-blocking millis() logic, drive actuators." },
        { label: "serialEventRun()", note: "Checks UART buffer between loop() iterations and repeats." }
      ]
    },
    {
      id: "fc-arduino-pinout",
      level: "beginner",
      title: "Arduino Uno R3 Full Pinout & ATmega328P Power Flow",
      vendor: "Arduino Official Pinout (A000066)",
      summary: "Official ATmega328P pin mapping across 5V regulator, USB-to-UART ATmega16U2 bridge, 14 digital GPIOs, 6 PWM outputs, and 6 10-bit ADC pins.",
      pdfUrl: "assets/flowcharts/arduino-uno-rev3-pinout.pdf?download=1",
      pdfLabel: "Download Uno R3 Pinout PDF (333 KB)",
      sourceLabel: "Verified Source: docs.arduino.cc",
      sourceUrl: "https://docs.arduino.cc/resources/pinouts/A000066-full-pinout.pdf",
      nodes: [
        { label: "VIN (7-12V) / USB 5V", note: "NCP1117 linear regulator supplies 5V; LP2985 supplies 3.3V (up to 50 mA)." },
        { label: "ATmega16U2 USB Bridge", note: "Translates USB CDC packets to UART RX/TX (D0/D1) and triggers auto-reset on DTR." },
        { label: "Digital D0–D13 (PWM ~)", note: "Push-pull 5V CMOS I/O (recommended <= 20 mA per pin); D3/5/6/9/10/11 support Timer PWM." },
        { label: "Analog A0–A5 (10-bit)", note: "Multiplexed into 10-bit SAR ADC (0..1023); A4/A5 double as hardware TWI (I2C SDA/SCL)." }
      ]
    },
    {
      id: "fc-pico-rp2040",
      level: "beginner",
      title: "Raspberry Pi Pico (RP2040) Dual-Core & PIO Pin Flow",
      vendor: "Raspberry Pi Ltd.",
      summary: "Official RP2040 Pico-R3 pinout architecture: USB VBUS buck-boost SMPS (3.3V), dual Cortex-M0+ cores, PIO blocks, and GP0–GP28 MUX.",
      pdfUrl: "assets/flowcharts/rpi-pico-pinout.pdf?download=1",
      pdfLabel: "Download Pico Pinout PDF (377 KB)",
      sourceLabel: "Verified Source: datasheets.raspberrypi.com",
      sourceUrl: "https://datasheets.raspberrypi.com/pico/Pico-R3-A4-Pinout.pdf",
      nodes: [
        { label: "VBUS / VSYS -> 3V3 Buck-Boost", note: "RT6150B-33GQW generates clean 3.3V rail from 1.8V–5.5V input." },
        { label: "ROM UF2 Bootloader", note: "Holding BOOTSEL at reset enumerates USB mass storage for drag-and-drop flashing." },
        { label: "Dual Cortex-M0+ + 264 KB SRAM", note: "Two 133 MHz ARM cores access XIP external QSPI flash and SRAM via AHB crossbar." },
        { label: "GP0–GP28 Function MUX", note: "Each GPIO selects SIO, PWM (8x 2-ch), 2x I2C, 2x SPI, 2x UART, ADC0-2, or 8x PIO SMs." }
      ]
    },
    {
      id: "fc-esp32-boot",
      level: "intermediate",
      title: "ESP-IDF Two-Stage Bootloader & Startup Flow",
      vendor: "Espressif Systems (ESP-IDF)",
      summary: "Verified ESP32 startup sequence: Internal ROM 1st-stage bootloader -> Flash 2nd-stage bootloader -> Partition Table -> app_main() FreeRTOS task.",
      pdfUrl: "assets/flowcharts/esp32-datasheet.pdf?download=1",
      pdfLabel: "Download ESP32 Datasheet PDF (966 KB)",
      sourceLabel: "Verified Source: docs.espressif.com",
      sourceUrl: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-guides/startup.html",
      nodes: [
        { label: "1. Internal ROM Bootloader", note: "Samples strapping pins (GPIO0, GPIO2, GPIO12, GPIO15): loads from Flash (GPIO0 HIGH) or UART download (LOW)." },
        { label: "2. 2nd-Stage Bootloader (0x1000)", note: "Reads partition table (0x8000), selects OTA/factory slot, configures SPI flash cache & MMU." },
        { label: "3. System Core & Heap Init", note: "Initializes Pro CPU (Core 0) & App CPU (Core 1), PSRAM, clocks, and C++ global constructors." },
        { label: "4. FreeRTOS app_main()", note: "Scheduler starts main task (and Arduino loopTask); background Wi-Fi/BLE & IDLE tasks run safely." }
      ]
    },
    {
      id: "fc-ti-i2c",
      level: "intermediate",
      title: "I2C Open-Drain Transaction & Pull-Up Timing Flow (SLVA704)",
      vendor: "Texas Instruments Application Report",
      summary: "Official TI I2C bus protocol flowchart: pull-up idle state, START condition, 7-bit address + R/W bit, ACK/NACK handshake, data transfer, and STOP.",
      pdfUrl: "assets/flowcharts/ti-slva704-i2c-bus.pdf?download=1",
      pdfLabel: "Download TI SLVA704 App Note PDF (387 KB)",
      sourceLabel: "Verified Source: www.ti.com",
      sourceUrl: "https://www.ti.com/lit/an/slva704/slva704.pdf",
      nodes: [
        { label: "IDLE (SDA & SCL HIGH)", note: "External pull-up resistors (Rp) hold open-drain SDA/SCL HIGH; no device drives bus active HIGH." },
        { label: "START (S)", note: "Controller pulls SDA LOW while SCL remains HIGH to claim the shared 2-wire bus." },
        { label: "7-Bit Addr + R/W (MSB First)", note: "All slaves listen to 7-bit address (e.g. 0x3C OLED, 0x76 BMP280) + Read(1)/Write(0) bit." },
        { label: "Slave ACK (9th Clock)", note: "Addressed slave pulls SDA LOW on 9th clock pulse (ACK); missing pull-up or wrong address reads NACK (HIGH)." },
        { label: "Data Bytes -> STOP (P)", note: "Each byte triggers ACK; controller releases SDA LOW->HIGH while SCL is HIGH to emit STOP." }
      ]
    },
    {
      id: "fc-bosch-bmp280",
      level: "intermediate",
      title: "BMP280 Pressure/Temp Measurement & IIR Filter Flow",
      vendor: "Bosch Sensortec (BST-BMP280-DS001)",
      summary: "Verified Bosch Sensortec sensor acquisition flowchart: power mode transition (Sleep -> Forced/Normal), oversampling ADC, IIR filter, and register readout.",
      pdfUrl: "assets/flowcharts/bosch-bmp280-datasheet.pdf?download=1",
      pdfLabel: "Download BMP280 Datasheet PDF (1.1 MB)",
      sourceLabel: "Verified Source: www.bosch-sensortec.com",
      sourceUrl: "https://www.bosch-sensortec.com/media/boschsensortec/downloads/datasheets/bst-bmp280-ds001.pdf",
      nodes: [
        { label: "Sleep Mode (0.1 µA)", note: "Registers accessible; no measurements run until mode bits in ctrl_meas (0xF4) change." },
        { label: "Forced / Normal Trigger", note: "Forced performs one cycle then sleeps; Normal alternates measurement and standby duration." },
        { label: "Temp + Press Oversampling", note: "20-bit raw pressure & temperature ADC conversion with selectable x1..x16 oversampling." },
        { label: "IIR Filter & Calibration Registers", note: "Raw 0xF7–0xFC values apply trimmed dig_T/dig_P EEPROM coefficients in host MCU." }
      ]
    },
    {
      id: "fc-esp8266-system",
      level: "advanced",
      title: "ESP8266EX SoC Wi-Fi RF, SPI Flash & Boot Mode Flow",
      vendor: "Espressif Systems Datasheet",
      summary: "Official ESP8266EX functional architecture showing Tensilica L106 32-bit MCU, SPI/SDIO flash cache, crystal clock PLL, and GPIO0/GPIO2/MTDO boot states.",
      pdfUrl: "assets/flowcharts/esp8266ex-datasheet.pdf?download=1",
      pdfLabel: "Download ESP8266EX Datasheet PDF (1.2 MB)",
      sourceLabel: "Verified Source: www.espressif.com",
      sourceUrl: "https://www.espressif.com/sites/default/files/documentation/0a-esp8266ex_datasheet_en.pdf",
      nodes: [
        { label: "3.3V & CH_PD Enable HIGH", note: "VCC must hold 3.0V–3.6V with >= 500 mA burst capacity for 802.11n TX peaks." },
        { label: "Boot Mode Check (GPIO15/0/2)", note: "Flash Boot: GPIO15=L, GPIO0=H, GPIO2=H. UART Upload: GPIO15=L, GPIO0=L, GPIO2=H." },
        { label: "L106 80/160 MHz + Cache", note: "Fetches code via QSPI Flash; software watchdog runs unless yielded cleanly by delay()/yield()." },
        { label: "Single 10-bit SAR ADC (TOUT)", note: "Internal TOUT pin accepts 0–1.0V max (NodeMCU board divides 0–3.3V via 220k/100k)." }
      ]
    },
    {
      id: "fc-rpi4b-power",
      level: "advanced",
      title: "Raspberry Pi 4B USB-C PMIC, BCM2711 & Interface Block Flow",
      vendor: "Raspberry Pi Ltd. (RPi 4B Reduced Schematics)",
      summary: "Verified Raspberry Pi 4 Model B power & I/O hierarchy: USB-C 5V -> MxL7704 PMIC buck rails -> BCM2711 SoC -> VL805 PCIe USB 3.0 & Gigabit Ethernet.",
      pdfUrl: "assets/flowcharts/rpi4b-reduced-schematics.pdf?download=1",
      pdfLabel: "Download RPi 4B Schematics PDF (330 KB)",
      sourceLabel: "Verified Source: datasheets.raspberrypi.com",
      sourceUrl: "https://datasheets.raspberrypi.com/rpi4/raspberry-pi-4-reduced-schematics.pdf",
      nodes: [
        { label: "USB-C 5V/3A Input", note: "5.1V CC-resistor compliant supply enters transient surge clamp and feeds PMIC." },
        { label: "MxL7704 Multi-Rail PMIC", note: "Generates sequenced 3.3V (GPIO/SD), 1.8V, 1.1V (LPDDR4), and core VDD_CORE rails." },
        { label: "BCM2711 Quad Cortex-A72", note: "EEPROM SPI bootloader mounts boot partition & Linux kernel; drives dual 4Kp60 micro-HDMI & 40-pin header." },
        { label: "PCIe Gen2 -> VL805 USB3 + RGMII", note: "SoC connects via PCIe to USB 3.0 xHCI host controller and via RGMII to Gigabit PHY." }
      ]
    }
  ];

  function renderFlowchartSvg(fc) {
    const n = fc.nodes.length;
    const nodeW = 148;
    const nodeH = 54;
    const gap = 28;
    const totalW = n * nodeW + (n - 1) * gap + 20;
    const h = 84;
    const stroke = fc.level === "beginner" ? "#16a34a" : fc.level === "intermediate" ? "#d97706" : "#dc2626";
    const items = fc.nodes.map((node, i) => {
      const x = 10 + i * (nodeW + gap);
      const y = 14;
      const arrow = i < n - 1
        ? `<line x1="${x + nodeW}" y1="${y + nodeH / 2}" x2="${x + nodeW + gap - 4}" y2="${y + nodeH / 2}" stroke="${stroke}" stroke-width="2" marker-end="url(#fc-arrow-${fc.id})" />`
        : "";
      const words = node.label.split(/\s+/);
      let l1 = "";
      let l2 = "";
      words.forEach((w) => {
        if ((l1 + " " + w).trim().length <= 20) l1 = (l1 + " " + w).trim();
        else l2 = (l2 + " " + w).trim();
      });
      return `
        <g class="fc-node" data-fc-step="${i}" style="cursor:pointer;">
          <rect x="${x}" y="${y}" width="${nodeW}" height="${nodeH}" rx="8" fill="var(--bg-subtle)" stroke="${stroke}" stroke-width="1.8" />
          <text x="${x + nodeW / 2}" y="${l2 ? y + 23 : y + 31}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-main)">${l1}</text>
          ${l2 ? `<text x="${x + nodeW / 2}" y="${y + 39}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text-main)">${l2}</text>` : ""}
        </g>
        ${arrow}
      `;
    }).join("");

    return `
      <svg viewBox="0 0 ${totalW} ${h}" role="img" aria-label="${fc.title} flowchart">
        <defs>
          <marker id="fc-arrow-${fc.id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="${stroke}" />
          </marker>
        </defs>
        ${items}
      </svg>
    `;
  }

  function mountFlowcharts(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;

    let activeLevel = "all";
    let sectionMinimized = false;
    const minCardIds = new Set();

    function render() {
      const visible = activeLevel === "all"
        ? VERIFIED_FLOWCHARTS
        : VERIFIED_FLOWCHARTS.filter((f) => f.level === activeLevel);
      const allCardsMinimized = visible.length > 0 && visible.every((f) => minCardIds.has(f.id));

      el.innerHTML = `
        <div class="fc-section">
          <div class="fc-header">
            <div>
              <p class="fc-kicker">VERIFIED OFFICIAL MANUFACTURER FLOWCHARTS &amp; PDFs</p>
              <h2>Official Architecture &amp; Protocol Flowcharts (8 Verified PDFs)</h2>
              <p>Every flowchart and downloadable PDF below is sourced directly from Espressif, Arduino, Raspberry Pi, Texas Instruments, and Bosch Sensortec with only its verified official link.</p>
            </div>
            <div class="fc-filters" role="tablist" aria-label="Filter flowcharts by difficulty">
              <button type="button" class="pill-tab ${activeLevel === "all" ? "active" : ""}" data-fc-lvl="all">All (${VERIFIED_FLOWCHARTS.length})</button>
              <button type="button" class="pill-tab ${activeLevel === "beginner" ? "active" : ""}" data-fc-lvl="beginner">Beginner</button>
              <button type="button" class="pill-tab ${activeLevel === "intermediate" ? "active" : ""}" data-fc-lvl="intermediate">Intermediate</button>
              <button type="button" class="pill-tab ${activeLevel === "advanced" ? "active" : ""}" data-fc-lvl="advanced">Advanced</button>
              <button type="button" class="min-toggle-btn" data-fc-min-cards>${allCardsMinimized ? "+ Expand Cards" : "− Compact Cards"}</button>
              <button type="button" class="min-toggle-btn" data-fc-min-sec>${sectionMinimized ? "+ Expand Flowcharts" : "− Minimize Section"}</button>
            </div>
          </div>

          <div class="fc-grid" style="${sectionMinimized ? "display:none;" : ""}">
            ${visible.map((fc) => {
              const isCardMin = minCardIds.has(fc.id);
              return `
              <article class="fc-card ${isCardMin ? "fc-card-min" : ""}" data-fc-id="${fc.id}">
                <div class="fc-card-top">
                  <div>
                    <div class="fc-vendor">${fc.vendor}</div>
                    <h3 class="fc-card-title">${fc.title}</h3>
                  </div>
                  <div class="fc-card-tools">
                    <span class="tier-pill ${fc.level}">${fc.level}</span>
                    <button type="button" class="min-toggle-btn" data-fc-card-min="${fc.id}" title="${isCardMin ? "Expand flowchart" : "Minimize flowchart"}">${isCardMin ? "+" : "−"}</button>
                  </div>
                </div>
                <div class="fc-card-body" style="display:${isCardMin ? "none" : "flex"};flex-direction:column;gap:10px;flex:1;">
                  <p style="margin:0;font-size:12.5px;color:var(--text-muted);line-height:1.45;">${fc.summary}</p>
                  <div class="fc-diagram-box">${renderFlowchartSvg(fc)}</div>
                  <div class="fc-step-notes" data-fc-note="${fc.id}">
                    <strong>${fc.nodes[0].label}:</strong> ${fc.nodes[0].note}
                  </div>
                </div>
                <div class="fc-actions">
                  <a class="fc-source-link" href="${fc.sourceUrl}" target="_blank" rel="noopener noreferrer">${fc.sourceLabel} ↗</a>
                  <a class="btn btn-primary btn-xs" href="${fc.pdfUrl}" download>⬇ ${fc.pdfLabel}</a>
                </div>
              </article>
            `;
            }).join("")}
          </div>
        </div>
      `;

      el.querySelectorAll("[data-fc-lvl]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeLevel = btn.dataset.fcLvl;
          render();
        });
      });

      el.querySelector("[data-fc-min-sec]")?.addEventListener("click", () => {
        sectionMinimized = !sectionMinimized;
        render();
      });

      el.querySelector("[data-fc-min-cards]")?.addEventListener("click", () => {
        if (allCardsMinimized) visible.forEach((f) => minCardIds.delete(f.id));
        else visible.forEach((f) => minCardIds.add(f.id));
        render();
      });

      el.querySelectorAll("[data-fc-card-min]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cid = btn.dataset.fcCardMin;
          if (minCardIds.has(cid)) minCardIds.delete(cid);
          else minCardIds.add(cid);
          render();
        });
      });

      el.querySelectorAll(".fc-card").forEach((card) => {
        const fc = VERIFIED_FLOWCHARTS.find((x) => x.id === card.dataset.fcId);
        const noteEl = card.querySelector(`[data-fc-note="${fc?.id}"]`);
        if (!fc || !noteEl) return;
        card.querySelectorAll(".fc-node").forEach((nodeEl) => {
          nodeEl.addEventListener("click", () => {
            const idx = Number(nodeEl.dataset.fcStep);
            const step = fc.nodes[idx];
            if (step) noteEl.innerHTML = `<strong>${step.label}:</strong> ${step.note}`;
          });
        });
      });
    }

    render();
  }

  function renderTieredQuiz(mountId, cfg) {
    const mount = document.getElementById(mountId);
    if (!mount || !cfg || !Array.isArray(cfg.questions) || !cfg.questions.length) return;

    const STORAGE_KEY = cfg.storageKey || ("circuitlab_quiz_" + mountId);
    let savedBest = null;
    try { savedBest = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch (_) { savedBest = null; }

    let tier = "all";
    let index = 0;
    let answers = [];
    let selections = [];
    let checked = false;
    let quizMinimized = false;

    const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const activeQuestions = () => (tier === "all" ? cfg.questions : cfg.questions.filter((q) => q.level === tier));

    function render() {
      const qs = activeQuestions();
      if (!qs.length) return;
      const doneCount = answers.filter(Boolean).length;

      if (quizMinimized) {
        mount.innerHTML = `
          <div class="topic-quiz-section is-minimized">
            <div class="tq-header min-keep" style="margin-bottom:0;">
              <div>
                <p class="fc-kicker">${escape(cfg.kicker || "PRACTICE QUESTION BANK")}</p>
                <h2 style="margin:0;">${escape(cfg.title)} (${qs.length} Questions)</h2>
              </div>
              <button type="button" class="min-toggle-btn" id="${mountId}-min-btn" aria-expanded="false">+ Expand Quiz</button>
            </div>
          </div>
        `;
        document.getElementById(`${mountId}-min-btn`)?.addEventListener("click", () => { quizMinimized = false; render(); });
        return;
      }

      if (index >= qs.length) {
        const score = doneCount;
        if (!savedBest || score >= savedBest.score) {
          savedBest = { score, total: qs.length };
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(savedBest)); } catch (_) {}
        }
        mount.innerHTML = `
          <div class="topic-quiz-section">
            <div class="tq-header">
              <div>
                <p class="fc-kicker">${escape(cfg.kicker || "PRACTICE QUESTION BANK")}</p>
                <h2>${escape(cfg.title)}</h2>
              </div>
            </div>
            <div class="tq-stage" style="text-align:center;">
              <div style="font-size:28px;font-weight:900;color:var(--accent-teal);">${score} / ${qs.length}</div>
              <h3 style="margin:6px 0;">${score >= Math.ceil(qs.length * 0.7) ? "Solid mastery across this set!" : "Review the explanations and retry!"}</h3>
              <p style="font-size:13px;color:var(--text-muted);margin:0 0 12px;">Best score stored locally: ${savedBest.score} / ${savedBest.total}</p>
              <button type="button" class="btn btn-primary btn-sm" id="${mountId}-restart">Restart Practice Set</button>
            </div>
          </div>
        `;
        document.getElementById(`${mountId}-restart`)?.addEventListener("click", () => {
          index = 0; answers = []; selections = []; checked = false; render();
        });
        return;
      }

      const item = qs[index];
      const picked = selections[index];
      const feedbackHtml = checked
        ? `<div class="tq-feedback ${picked === item.answer ? "ok" : "err"}" role="status"><strong>${picked === item.answer ? "Correct!" : `Not quite — Answer ${String.fromCharCode(65 + item.answer)} is correct.`}</strong> ${escape(item.why)}</div>`
        : "";

      mount.innerHTML = `
        <div class="topic-quiz-section">
          <div class="tq-header">
            <div>
              <p class="fc-kicker">${escape(cfg.kicker || "BEGINNER -> INTERMEDIATE -> ADVANCED PRACTICE")}</p>
              <h2>${escape(cfg.title)} (${qs.length} Questions)</h2>
              <p>${escape(cfg.subtitle || "Check your engineering understanding step by step with detailed explanations.")}</p>
            </div>
            <div class="fc-filters">
              <button type="button" class="pill-tab ${tier === "all" ? "active" : ""}" data-q-tier="all">All (${cfg.questions.length})</button>
              <button type="button" class="pill-tab ${tier === "beginner" ? "active" : ""}" data-q-tier="beginner">Beginner</button>
              <button type="button" class="pill-tab ${tier === "intermediate" ? "active" : ""}" data-q-tier="intermediate">Intermediate</button>
              <button type="button" class="pill-tab ${tier === "advanced" ? "active" : ""}" data-q-tier="advanced">Advanced</button>
              <button type="button" class="min-toggle-btn" id="${mountId}-min-btn" aria-expanded="true">− Minimize Quiz</button>
            </div>
          </div>
          <div class="tq-stage">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap;">
              <span class="tier-pill ${item.level}">${item.level}</span>
              <span style="font-size:12px;font-weight:700;color:var(--text-muted);">Question ${index + 1} of ${qs.length}${savedBest ? ` · Best ${savedBest.score}/${savedBest.total}` : ""}</span>
            </div>
            <h3 style="margin:6px 0 8px;font-size:15.5px;color:var(--text-main);">${escape(item.q)}</h3>
            <fieldset class="tq-options" ${checked ? "disabled" : ""}>
              ${item.options.map((opt, i) => `
                <label class="tq-option">
                  <input type="radio" name="${mountId}-ans" value="${i}" ${picked === i ? "checked" : ""} ${checked ? "disabled" : ""} />
                  <span><strong>${String.fromCharCode(65 + i)}.</strong> ${escape(opt)}</span>
                </label>
              `).join("")}
            </fieldset>
            ${feedbackHtml}
            <div class="tq-actions">
              <span style="font-size:12px;font-weight:700;color:var(--text-muted);">${doneCount} correct so far</span>
              <button type="button" class="btn ${checked ? "btn-primary" : "btn-secondary"} btn-sm" id="${mountId}-action">
                ${checked ? (index === qs.length - 1 ? "Finish Set" : "Next Question →") : "Check Answer"}
              </button>
            </div>
          </div>
        </div>
      `;

      document.getElementById(`${mountId}-min-btn`)?.addEventListener("click", () => {
        quizMinimized = true;
        render();
      });

      mount.querySelectorAll("[data-q-tier]").forEach((btn) => {
        btn.addEventListener("click", () => {
          tier = btn.dataset.qTier;
          index = 0; answers = []; selections = []; checked = false; render();
        });
      });

      document.getElementById(`${mountId}-action`)?.addEventListener("click", () => {
        if (!checked) {
          const sel = mount.querySelector(`input[name="${mountId}-ans"]:checked`);
          if (!sel) return;
          const val = Number(sel.value);
          selections[index] = val;
          answers[index] = val === item.answer;
          checked = true;
          render();
        } else {
          index += 1;
          checked = false;
          render();
        }
      });
    }

    render();
  }

  global.CircuitFlowcharts = {
    VERIFIED_FLOWCHARTS,
    mountFlowcharts,
    renderTieredQuiz
  };
})(window);
