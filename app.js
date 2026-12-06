(function () {
  const STORAGE_KEY = "circuitlab_studio_v5";
  const ACTIVE_KEY = "circuitlab_active_v5";
  const WIRE_COLORS = ["#ef4444", "#0f172a", "#eab308", "#16a34a", "#0284c7", "#a855f7", "#f97316", "#94a3b8"];
  const LED_COLORS = [
    { name: "Red", hex: "#dc2626" },
    { name: "Green", hex: "#16a34a" },
    { name: "Yellow", hex: "#eab308" },
    { name: "Blue", hex: "#2563eb" },
    { name: "White", hex: "#f8fafc" }
  ];

  let projects = [];
  let activeProjectId = null;
  let viewMode = "bb";
  const isBBVisible = () => viewMode === "bb";
  const is3DVisible = () => viewMode === "3d" || viewMode === "explore";
  let exploded3D = false;
  let showWires = true;
  let showFlow = true;
  let showSchematic = false;
  let selectedMicroId = null;
  let selectedCompId = null;
  let selectedWireId = null;
  let activeWireColor = "#eab308";
  let activeCategory = "sensor";
  let searchQuery = "";
  let _saveTimer = null;

  const sim = window.circuitSim;
  const chatbot = window.circuitChatbot;
  const scene3d = window.circuit3D;
  const bbEngine = window.circuitBreadboard;
  const workbench = window.circuitSvgWorkbench;
  const history = window.circuitHistory;
  const boards = window.CIRCUIT_BOARDS;
  const compDefs = window.CIRCUIT_COMPONENTS;
  const templates = window.CIRCUIT_TEMPLATES;

  // DOM Elements
  const elBoardPills = document.getElementById("board-pills");
  const elViewport3D = document.getElementById("viewport-3d");
  const elHotspotLayer = document.getElementById("hotspot-layer");
  const elHoverBadge = document.getElementById("micro-hover-badge");
  const elViewportBB = document.getElementById("workbench-viewport");
  const elStagePane = document.getElementById("stage-pane");
  const elStageBB = document.getElementById("workbench-stage");
  const elBtnModeBB = document.getElementById("btn-mode-bb");
  const elBtnMode3D = document.getElementById("btn-mode-3d");
  const elBtnModeExplore = document.getElementById("btn-mode-explore");

  const elBoardHeading = document.getElementById("board-title-heading");
  const elBoardSub = document.getElementById("board-chip-sub");
  const elBoardVolt = document.getElementById("board-volt-pill");
  const elBoardOverview = document.getElementById("board-overview-text");
  const elMicroDetail = document.getElementById("micro-detail-box");
  const elMicroList = document.getElementById("micro-list");
  const elPinoutTable = document.getElementById("pinout-table");

  const elCompSearch = document.getElementById("comp-search");
  const elCompPalette = document.getElementById("component-palette");
  const elSelectedInspector = document.getElementById("selected-inspector");
  const elSafetySummaryCard = document.getElementById("safety-summary-card");
  const elActiveCompControls = document.getElementById("active-comp-controls");
  const elCompCountLbl = document.getElementById("comp-count-lbl");
  const elCodeEditor = document.getElementById("code-editor");
  const elSerialOutput = document.getElementById("serial-output");
  const elDiagList = document.getElementById("diagnostics-list");
  const elDiagBadge = document.getElementById("diag-badge");
  const elChatMessages = document.getElementById("chat-messages");
  const elChatInput = document.getElementById("chat-input");
  const elProjectSelect = document.getElementById("project-select");
  const elTemplateList = document.getElementById("template-list");

  const elWireColors = document.getElementById("wire-color-picker");
  const elWiringStatus = document.getElementById("wiring-status");

  const elBtnUndo = document.getElementById("btn-undo");
  const elBtnRedo = document.getElementById("btn-redo");
  const elBtnRun = document.getElementById("btn-run-sim");
  const elBtnStop = document.getElementById("btn-stop-sim");
  const elBtnExplode = document.getElementById("btn-explode-3d");
  const elBtnLabels = document.getElementById("btn-toggle-labels");
  const elBtnWires = document.getElementById("btn-toggle-wires");
  const elBtnFlow = document.getElementById("btn-toggle-flow");
  const elBtnSchematic = document.getElementById("btn-toggle-schematic");
  const elSchematicCard = document.getElementById("schematic-card");
  const elSchematicTitle = document.getElementById("schematic-title");
  const elSchematicBody = document.getElementById("schematic-body");

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function getActiveProject() {
    return projects.find((p) => p.id === activeProjectId) || projects[0];
  }

  function getActiveBoard() {
    const proj = getActiveProject();
    return boards[proj?.boardId] || boards.esp32;
  }

  function getAvailableBoards() {
    // Raspberry Pi 4 is a single-board computer, so keep this picker focused on MCUs.
    return Object.values(boards).filter((board) => board.id !== "rpi4");
  }

  function syncCircuitsToBackend() {
    try {
      const isLocal = location.hostname === "127.0.0.1" || location.hostname === "localhost";
      if (typeof fetch !== "function" || location.protocol === "file:" || !isLocal) return;
      fetch("/api/circuits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeProjectId, projects })
      }).catch(() => {});
    } catch (_) {}
  }

  function saveState(immediate = false) {
    if (immediate) {
      clearTimeout(_saveTimer);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
      localStorage.setItem(ACTIVE_KEY, activeProjectId || "");
      syncCircuitsToBackend();
      return;
    }
    clearTimeout(_saveTimer);
    _saveTimer = setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
      localStorage.setItem(ACTIVE_KEY, activeProjectId || "");
      syncCircuitsToBackend();
    }, 120);
  }

  function refreshUndoRedoButtons() {
    const proj = getActiveProject();
    if (!proj || !history) return;
    if (elBtnUndo) elBtnUndo.disabled = !history.canUndo(proj.id);
    if (elBtnRedo) elBtnRedo.disabled = !history.canRedo(proj.id);
  }

  /**
   * Ensure pluggable MCUs and legacy components have valid breadboard hole coordinates
   * so existing templates & AI Builder circuits snap onto individual breadboard holes automatically!
   */
  function normalizeProjectPlacements(proj, board) {
    if (!proj || !board || !bbEngine) return;
    if (!proj.boardPos) proj.boardPos = { x: 60, y: 230 };

    if (board.pluggable && !proj.boardPlacement) {
      const bp = bbEngine.evaluateBoardPlacement(board, 2, 5, 0, proj);
      if (bp.valid) {
        proj.boardPlacement = { mode: "breadboard", gx: bp.gx, gy: bp.gy, rot: 0, holes: bp.holes };
      } else {
        proj.boardPlacement = { mode: "free", rot: 0 };
      }
    }

    let nextPreferredCol = board.pluggable && proj.boardPlacement?.mode === "breadboard" ? 19 : 5;
    (proj.components || []).forEach((comp) => {
      const def = compDefs[comp.type];
      if (!def) return;
      if (!comp.placement || !comp.placement.mode) {
        const slot = bbEngine.findAutoSlot(def, proj, board, nextPreferredCol);
        if (slot) {
          comp.placement = { mode: "breadboard", gx: slot.gx, gy: slot.gy, rot: slot.rot, holes: slot.holes };
          nextPreferredCol = Math.min(55, slot.gx + 6);
        } else {
          comp.placement = { mode: "free", rot: 0 };
        }
      }
    });
    if (typeof bbEngine.repackOverlappingComponents === "function") {
      bbEngine.repackOverlappingComponents(proj, board);
    }
  }

  function createSandboxProject(boardId, idxSuffix = "") {
    const board = boards[boardId] || boards.esp32;
    const p = {
      id: `proj-sandbox-${board.id}${idxSuffix}`,
      name: `${board.shortName} Breadboard Lab`,
      boardId: board.id,
      isSandbox: true,
      isAutoSandbox: true,
      boardPos: { x: 60, y: 230 },
      components: [],
      wires: [],
      code: generateBlinkCode(board)
    };
    normalizeProjectPlacements(p, board);
    return p;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) projects = parsed;
      }
    } catch (_) {}

    if (projects.length === 0) {
      projects = [
        createSandboxProject("esp32"),
        ...templates.map((t, idx) => ({ ...deepClone(t), isTemplate: true, id: `proj-${idx + 1}` }))
      ];
    }

    // Old saved Raspberry Pi 4 circuits used a Linux SBC pinout that the MCU lab
    // cannot safely model. Preserve the project parts and remove incompatible pins.
    projects.forEach((project) => {
      if (project.boardId !== "rpi4") return;
      project.boardId = "esp32";
      const validPins = new Set((boards.esp32?.pins || []).map((pin) => pin.id));
      project.wires = (project.wires || []).filter((wire) => {
        return [wire.from, wire.to].every((endpoint) => {
          if (!String(endpoint).startsWith("board:")) return true;
          return validPins.has(String(endpoint).slice(6));
        });
      });
    });

    const saved = localStorage.getItem(ACTIVE_KEY);
    activeProjectId = projects.some((p) => p.id === saved) ? saved : projects[0].id;
    projects.forEach((p) => {
      normalizeProjectPlacements(p, boards[p.boardId] || boards.esp32);
    });
    saveState(true);
  }

  function logSerial(msg, kind = "normal") {
    if (!elSerialOutput) return;
    const line = document.createElement("div");
    line.className = `serial-line ${kind}`;
    const time = new Date().toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
    line.textContent = `[${time}] ${msg}`;
    elSerialOutput.appendChild(line);
    elSerialOutput.scrollTop = elSerialOutput.scrollHeight;
  }

  function generateBlinkCode(board) {
    const pin = board.defaultLedPin ?? 2;
    return `// ${board.name} — Simulated Sketch (Not Real Hardware)
// LED_BUILTIN = Pin ${pin}
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  Serial.println("Signal HIGH on Pin ${pin}");
  delay(600);

  digitalWrite(LED_BUILTIN, LOW);
  Serial.println("Signal LOW");
  delay(600);
}`;
  }

  function setViewMode(mode) {
    if (mode === true) viewMode = "3d";
    else if (mode === false) viewMode = "bb";
    else if (mode === "bb" || mode === "3d" || mode === "explore") viewMode = mode;
    else viewMode = "bb";

    elBtnModeBB?.classList.toggle("active", viewMode === "bb");
    elBtnMode3D?.classList.toggle("active", viewMode === "3d");
    elBtnModeExplore?.classList.toggle("active", viewMode === "explore");
    elViewportBB?.classList.toggle("hidden", !isBBVisible());
    elViewport3D?.classList.toggle("hidden", !is3DVisible());

    scene3d?.setExploreOnly?.(viewMode === "explore");
    if (viewMode === "explore") {
      switchStudioTab("anatomy");
    }

    if (isBBVisible()) {
      workbench?.setProject(getActiveProject(), getActiveBoard());
      requestAnimationFrame(() => workbench?.fitToScreen());
    }
    if (is3DVisible()) {
      requestAnimationFrame(() => {
        scene3d.resize();
        scene3d.syncProject(getActiveProject(), getActiveBoard());
        scene3d.resetCamera();
      });
    }
  }

  function switchStudioTab(target) {
    document.querySelectorAll("[data-studio-tab]").forEach((t) => {
      t.classList.toggle("active", t.dataset.studioTab === target);
    });
    document.querySelectorAll(".studio-content").forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${target}`);
    });
  }

  function switchBottomTab(target) {
    document.querySelectorAll("[data-bottom-tab]").forEach((t) => {
      t.classList.toggle("active", t.dataset.bottomTab === target);
    });
    document.querySelectorAll(".bottom-pane").forEach((p) => {
      p.classList.toggle("active", p.id === `bottom-pane-${target}`);
    });
  }

  function renderWireColorPicker() {
    if (!elWireColors) return;
    elWireColors.innerHTML = "";
    WIRE_COLORS.forEach((col, idx) => {
      const sw = document.createElement("button");
      sw.className = `wire-color-swatch ${col === activeWireColor ? "active" : ""}`;
      sw.style.background = col;
      sw.title = `Wire color ${idx + 1} (Key ${idx + 1})`;
      sw.onclick = () => {
        activeWireColor = col;
        workbench?.setWireColor(col);
        renderWireColorPicker();
      };
      elWireColors.appendChild(sw);
    });
  }

  function renderBoardPills() {
    const activeBoard = getActiveBoard();
    elBoardPills.innerHTML = "";
    getAvailableBoards().forEach((b) => {
      const btn = document.createElement("button");
      btn.className = `board-pill ${b.id === activeBoard.id ? "active" : ""}`;
      btn.textContent = b.shortName;
      btn.title = `${b.name} · inspect its 3D board and pin labels`;
      btn.onclick = () => switchBoard(b.id);
      elBoardPills.appendChild(btn);
    });
  }

  function renderAnatomy() {
    const board = getActiveBoard();
    const boardPhoto = document.getElementById("board-photo");
    const boardPhotoSrc = board.photo || "";
    if (boardPhoto) {
      boardPhoto.classList.toggle("hidden", !boardPhotoSrc);
      if (boardPhotoSrc) {
        boardPhoto.src = boardPhotoSrc;
        boardPhoto.alt = board.id === "arduino_uno"
          ? "Illustrated Arduino Uno Rev3 PCB layout with major components and traces"
          : `Photorealistic hardware view of ${board.name}`;
      }
    }
    elBoardHeading.textContent = board.name;
    elBoardSub.textContent = board.chip;
    elBoardVolt.textContent = `${board.voltage}V`;
    elBoardOverview.textContent = board.overview || "";

    const resources = board.resources || [];
    let resourceBox = document.getElementById("board-resource-links");
    if (!resourceBox) {
      resourceBox = document.createElement("div");
      resourceBox.id = "board-resource-links";
      resourceBox.className = "board-resource-links";
      elMicroList?.parentElement?.appendChild(resourceBox);
    }
    if (resourceBox) {
      resourceBox.innerHTML = `<strong>Official Datasheets, Schematics &amp; Guides</strong>${resources.map((r) => `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer"><span>${escapeHtml(r.label)}</span><span class="res-kind-tag">${escapeHtml(r.kind || "Docs")} ↗</span></a>`).join("")}`;
    }

    const parts = board.microComponents || [];
    if (!parts.some((p) => p.id === selectedMicroId)) {
      selectedMicroId = parts[0]?.id || null;
    }

    const idx = parts.findIndex((p) => p.id === selectedMicroId);
    const activePart = parts[idx];

    if (activePart) {
      elMicroDetail.innerHTML = `
        <div class="micro-detail-card">
          <div class="micro-card-header">
            <h4><span class="micro-num-badge">${idx + 1}</span>${escapeHtml(activePart.name)}</h4>
          </div>
          <div class="micro-role">${escapeHtml(activePart.role)}</div>
          <div class="micro-specs">${escapeHtml(activePart.specs)}</div>
          <p>${escapeHtml(activePart.desc)}</p>
          ${activePart.tip ? `<div class="micro-tip"><strong>💡 Tip:</strong> ${escapeHtml(activePart.tip)}</div>` : ""}
          <div class="micro-nav-row">
            <button id="btn-prev-micro" class="btn btn-secondary btn-xs">◀ Prev Part</button>
            <span style="font-size:11px;color:var(--text-muted);align-self:center;">${idx + 1} of ${parts.length}</span>
            <button id="btn-next-micro" class="btn btn-secondary btn-xs">Next Part ▶</button>
          </div>
        </div>
      `;

      document.getElementById("btn-prev-micro").onclick = () => selectMicro(parts[(idx - 1 + parts.length) % parts.length].id);
      document.getElementById("btn-next-micro").onclick = () => selectMicro(parts[(idx + 1) % parts.length].id);
    } else {
      elMicroDetail.innerHTML = "";
    }

    elMicroList.innerHTML = "";
    parts.forEach((mc, i) => {
      const item = document.createElement("div");
      item.className = `micro-item ${mc.id === selectedMicroId ? "active" : ""}`;
      item.innerHTML = `
        <div class="micro-item-left">
          <span class="micro-item-num">${i + 1}</span>
          <span>${escapeHtml(mc.name)}</span>
        </div>
        <span class="micro-sub">${escapeHtml(mc.role)}</span>
      `;
      item.onclick = () => selectMicro(mc.id);
      elMicroList.appendChild(item);
    });
  }

  function selectMicro(id) {
    selectedMicroId = id;
    if (!is3DVisible()) setViewMode("3d");
    renderAnatomy();
    switchStudioTab("anatomy");
    scene3d.focusMicroComponent(id);
  }

  function renderPinoutTable() {
    const board = getActiveBoard();
    elPinoutTable.innerHTML = "";
    board.pins.forEach((pin) => {
      const row = document.createElement("div");
      row.className = "pin-row";
      let pillClass = "low";
      let pillText = "LOW";

      if (pin.type === "pwr") {
        pillClass = "pwr";
        pillText = `${pin.voltage}V`;
      } else if (pin.type === "gnd") {
        pillClass = "gnd";
        pillText = "0V";
      } else if (pin.gpio !== undefined) {
        const st = sim.pinStates[String(pin.gpio)];
        if (st && st.pwm > 0 && st.pwm < 255) {
          pillClass = "pwm";
          pillText = `PWM ${Math.round((st.pwm / 255) * 100)}%`;
        } else if (st && st.value > 0) {
          pillClass = "high";
          pillText = "HIGH";
        }
      }

      row.innerHTML = `<span>${pin.label}</span><span class="pin-pill ${pillClass}">${pillText}</span>`;
      row.onclick = () => {
        if (pin.gpio === undefined || sim.isRunning) return;
        const key = String(pin.gpio);
        const cur = sim.pinStates[key] || { mode: "OUTPUT", value: 0, pwm: 0 };
        const nextVal = cur.value ? 0 : 1;
        sim.pinStates[key] = { mode: "OUTPUT", value: nextVal, pwm: nextVal ? 255 : 0 };
        sim.propagateOutputs(getActiveProject(), board);
        updateLiveVisuals();
      };
      elPinoutTable.appendChild(row);
    });
  }

  function getPrimarySignalPinId(compType) {
    const map = {
      led: "an", buzzer: "pos", relay: "in", button: "sig", switch: "out",
      pot: "sig", dht22: "data", dht11: "data", pir: "out", ldr: "ao", soil: "ao",
      mq2: "ao", mq135: "ao", flame_sensor: "ao", sound_sensor: "ao", hall_sensor: "out",
      ds18b20: "dq", ina219: "sda", bmp280: "sda", rain_sensor: "ao", water_level: "sig",
      thermistor: "ao", ir_sensor: "out", ir_receiver: "out", servo: "sig", dcmotor: "in1",
      stepper: "step", neopixel: "din", sevenseg: "din", rfid: "sda",
      rgb_led: "r", encoder: "clk", ultrasonic: "trig", oled: "sda", lcd1602: "sda",
      mpu6050: "sda", tft: "mosi", resistor: "p1", capacitor: "pos", transistor: "b"
    };
    return map[compType] || compDefs[compType]?.pins?.[0]?.id;
  }

  function getWiredBoardPinForComp(proj, board, compId, compPinId) {
    const net = sim.getNetlist(proj, board);
    if (net) {
      const resolved = net.resolveWithResistors(`${compId}:${compPinId}`);
      if (resolved.length > 0) return resolved[0].pin.id;
    }
    const ep = `${compId}:${compPinId}`;
    for (const w of proj.wires) {
      const other = w.from === ep ? w.to : w.to === ep ? w.from : null;
      if (other && other.startsWith("board:")) return other.split(":")[1];
    }
    return "";
  }

  function rewireCompPin(proj, compId, compPinId, newBoardPinId) {
    history?.pushBeforeMutation(proj);
    const ep = `${compId}:${compPinId}`;
    const comp = proj.components.find((c) => c.id === compId);
    const holeId = comp?.placement?.holes?.[compPinId];
    const targetEp = holeId ? `bb:${holeId}` : ep;

    proj.wires = proj.wires.filter((w) => w.from !== ep && w.to !== ep && w.from !== targetEp && w.to !== targetEp);
    if (newBoardPinId) {
      proj.wires.push({
        id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        from: `board:${newBoardPinId}`,
        to: targetEp,
        color: activeWireColor || "#22c55e"
      });
    }
    saveState();
    refreshUndoRedoButtons();
    renderDiagnostics();
    if (is3DVisible()) scene3d.syncProject(proj, getActiveBoard());
    if (isBBVisible()) workbench?.renderScene();
  }

  function endpointMatchesNet(ep, targetKey) {
    if (!ep) return false;
    if (ep.startsWith("bb:")) {
      const h = bbEngine?.getHole(ep.slice(3));
      return h ? h.netKey === targetKey : ep === targetKey;
    }
    return ep === targetKey;
  }

  function hasRailWire(proj, board, railPrefix, pinType) {
    const targetRailNet = `rail:${railPrefix}`;
    return proj.wires.some((w) => {
      const checkBoard = (ep) => ep.startsWith("board:") && board.pins.find((p) => p.id === ep.split(":")[1])?.type === pinType;
      return (checkBoard(w.from) && endpointMatchesNet(w.to, targetRailNet)) ||
             (checkBoard(w.to) && endpointMatchesNet(w.from, targetRailNet));
    });
  }

  function findRailHoleNearGx(proj, prefix, targetGx) {
    if (!bbEngine?.holes) return `${prefix}1`;
    const usedEps = new Set(proj.wires.flatMap((w) => [w.from, w.to]));
    const candidates = bbEngine.holes.filter((h) => h.id.startsWith(prefix));
    const free = candidates.filter((h) => !usedEps.has(`bb:${h.id}`));
    const list = free.length ? free : candidates;
    list.sort((a, b) => Math.abs(a.gx - targetGx) - Math.abs(b.gx - targetGx));
    return list[0]?.id || `${prefix}1`;
  }

  function isCompPinWired(proj, comp, pinId) {
    const holeId = comp.placement?.holes?.[pinId];
    const holeNet = holeId ? bbEngine?.getHole(holeId)?.netKey : null;
    return proj.wires.some((w) => {
      for (const ep of [w.from, w.to]) {
        if (ep === `${comp.id}:${pinId}`) return true;
        if (holeId && ep === `bb:${holeId}`) return true;
        if (holeNet && endpointMatchesNet(ep, holeNet)) return true;
      }
      return false;
    });
  }

  function autoWireComponentToBoard(proj, board, comp) {
    const def = compDefs[comp.type];
    if (!def) return 0;
    if (["resistor", "capacitor", "transistor"].includes(comp.type)) return 0;

    let added = 0;
    const usedBoardIds = new Set(
      proj.wires.flatMap((w) => [w.from, w.to]).filter((ep) => ep.startsWith("board:")).map((ep) => ep.split(":")[1])
    );
    const pwrPin = board.pins.find((p) => p.type === "pwr");
    const gndPin = board.pins.find((p) => p.type === "gnd");

    // Feed breadboard + / - top power rails from the microcontroller cleanly once
    if (pwrPin && !hasRailWire(proj, board, "tp", "pwr")) {
      const feedPwr = comp.placement?.mode === "breadboard" || proj.components.some((c) => def.pins.some((p) => p.id === "vcc"));
      if (feedPwr) {
        proj.wires.push({ id: `w_rail_pwr_${Date.now().toString(36).slice(-3)}`, from: `board:${pwrPin.id}`, to: "bb:tp1", color: "#ef4444" });
        added++;
      }
    }
    if (gndPin && !hasRailWire(proj, board, "tn", "gnd")) {
      proj.wires.push({ id: `w_rail_gnd_${Date.now().toString(36).slice(-3)}`, from: `board:${gndPin.id}`, to: "bb:tn1", color: "#0f172a" });
      added++;
    }

    const pickPin = (pinId) => {
      if (pinId === "scl") {
        const scl = board.pins.find((p) => p.label.includes("SCL"));
        if (scl) return scl;
      }
      if (pinId === "sda" && comp.type !== "rfid") {
        const sda = board.pins.find((p) => p.label.includes("SDA"));
        if (sda) return sda;
      }
      const needsAdc = ["pot", "ldr", "soil", "mq2", "mq135", "flame_sensor", "sound_sensor", "rain_sensor", "water_level", "thermistor"].includes(comp.type) && (pinId === "sig" || pinId === "ao");
      if (needsAdc) {
        const adc = board.pins.find((p) => p.caps?.includes("ADC") && !usedBoardIds.has(p.id))
          || board.pins.find((p) => p.caps?.includes("ADC"));
        if (adc) {
          usedBoardIds.add(adc.id);
          return adc;
        }
      }
      const gpio = board.pins.find((p) => p.gpio !== undefined && !p.inputOnly && !usedBoardIds.has(p.id))
        || board.pins.find((p) => p.gpio !== undefined);
      if (gpio) usedBoardIds.add(gpio.id);
      return gpio;
    };

    const sigColors = ["#22c55e", "#3b82f6", "#f59e0b", "#8b5cf6", "#06b6d4"];
    let sigIdx = 0;

    def.pins.forEach((pin) => {
      if (pin.id === "nc" || pin.id === "sig2" || pin.id === "gnd2") return;
      if (isCompPinWired(proj, comp, pin.id)) return;
      const holeId = comp.placement?.holes?.[pin.id];
      const hole = holeId ? bbEngine?.getHole(holeId) : null;
      const ep = holeId ? `bb:${holeId}` : `${comp.id}:${pin.id}`;
      const nearGx = hole?.gx ?? comp.placement?.gx ?? 25;

      if (pin.id === "vcc" && pwrPin) {
        const railHole = findRailHoleNearGx(proj, "tp", nearGx);
        proj.wires.push({ id: `w_${comp.id}_v_${added}`, from: `bb:${railHole}`, to: ep, color: "#ef4444" });
        added++;
      } else if ((pin.id === "gnd" || pin.id === "cat" || pin.id === "neg") && gndPin) {
        const railHole = findRailHoleNearGx(proj, "tn", nearGx);
        proj.wires.push({ id: `w_${comp.id}_${pin.id}_${added}`, from: `bb:${railHole}`, to: ep, color: "#0f172a" });
        added++;
      } else {
        const bp = pickPin(pin.id);
        if (bp) {
          proj.wires.push({
            id: `w_${comp.id}_${pin.id}_${added}`,
            from: `board:${bp.id}`,
            to: ep,
            color: sigColors[sigIdx++ % sigColors.length]
          });
          added++;
        }
      }
    });
    return added;
  }

  function autoWireAllUnwired() {
    const proj = getActiveProject();
    const board = getActiveBoard();
    if (!proj || !board) return;
    history?.pushBeforeMutation(proj);
    let totalAdded = 0;
    proj.components.forEach((comp) => {
      totalAdded += autoWireComponentToBoard(proj, board, comp);
    });
    sim.propagateOutputs(proj, board);
    saveState();
    renderAll();
    const msg = totalAdded > 0
      ? `Auto-wired ${totalAdded} breadboard power rail & GPIO connection(s)!`
      : "All sensor & component pins are already connected.";
    if (elWiringStatus) elWiringStatus.textContent = msg;
    window.CircuitPlatform?.showToast(msg);
  }

  /**
   * Render searchable left-panel Component Palette supporting BOTH Drag-onto-Breadboard & Click-to-Place!
   */
  function renderPalette() {
    elCompPalette.innerHTML = "";
    const totalLabel = document.getElementById("component-total");
    if (totalLabel) totalLabel.textContent = String(Object.keys(compDefs).length);
    Object.values(compDefs)
      .filter((c) => {
        const matchCat = activeCategory === "all" || c.category === activeCategory;
        const matchSearch =
          !searchQuery ||
          c.name.toLowerCase().includes(searchQuery) ||
          c.sub.toLowerCase().includes(searchQuery) ||
          c.type.toLowerCase().includes(searchQuery);
        return matchCat && matchSearch;
      })
      .forEach((c) => {
        const btn = document.createElement("button");
        btn.className = "palette-item";
        btn.title = `Drag onto breadboard or click to place ${c.name}`;
        btn.innerHTML = `<span class="item-icon">${c.icon}</span><span class="item-name">${c.name}</span><span class="item-sub">${c.sub}</span>`;

        btn.onpointerdown = (e) => {
          if (e.button !== 0 || !isBBVisible()) return;
          const sx = e.clientX;
          const sy = e.clientY;
          let startedDrag = false;
          const onMove = (ev) => {
            if (!startedDrag && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) {
              startedDrag = true;
              document.getElementById("left-palette-pane")?.classList.remove("open");
              workbench.beginPaletteDrag(c.type, ev.clientX, ev.clientY);
            }
          };
          const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
          };
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        };

        btn.onclick = () => {
          document.getElementById("left-palette-pane")?.classList.remove("open");
          addComponent(c.type);
        };
        elCompPalette.appendChild(btn);
      });
  }

  function formatLiveStatusHtml(comp) {
    const p = comp.props || {};
    if (comp.type === "resistor") return `${p.ohms || 220} Ω`;
    if (comp.type === "capacitor") return `${p.uF || 100} µF (${p.kind || "electrolytic"})`;
    if (comp.type === "transistor") return p.conducting ? "⚡ Conducting (ON)" : "Cutoff (OFF)";
    if (comp.type === "led") {
      const pct = Math.round(((p.brightness || 0) / 255) * 100);
      if (p.overCurrent) return `${pct}% · ⚠ No Resistor (${p.currentMa} mA)`;
      return p.currentMa > 0 ? `${pct}% · ${p.currentMa} mA` : `OFF (0%)`;
    }
    if (comp.type === "rgb_led") return `RGB(${p.r || 0}, ${p.g || 0}, ${p.b || 0})`;
    if (comp.type === "buzzer") return p.active ? `🔊 Buzzing (${p.freq || 880}Hz)` : "Silent";
    if (comp.type === "relay") return p.energized ? "⚡ ENERGIZED (ON)" : "Open (OFF)";
    if (comp.type === "servo") return `Angle: ${p.angle ?? 90}°`;
    if (comp.type === "dcmotor") return p.speed > 0 ? `${p.dir > 0 ? "FWD" : "REV"} ${p.speed}%` : "Stopped";
    if (comp.type === "dht11" || comp.type === "dht22") return `${p.temp}°C · ${p.humidity}% RH`;
    if (comp.type === "soil") return `${p.moisture}% moisture ${p.watering ? "💧 Pouring" : ""}`;
    if (comp.type === "mq2") return `${p.ppm} relative signal ${p.agarbatti ? "· Agarbatti lit" : ""}`;
    if (comp.type === "mq135") return `${p.aqi || 110} relative signal ${p.agarbatti ? "· Agarbatti lit" : ""}`;
    if (comp.type === "agarbatti") return p.lit ? `🪔 Lit · ${p.smokePpm || 780} ppm plume` : "🪔 Extinguished (0 ppm smoke)";
    if (comp.type === "flame_sensor") return (p.flameDetected || p.lighter) ? `High IR input (${p.level || 92}%)` : "Low IR input";
    if (comp.type === "sound_sensor") return `${p.db || 42} dB ${Number(p.db) > 65 ? "🔊 LOUD" : "Quiet"}`;
    if (comp.type === "hall_sensor") return p.detected ? `🧲 Magnet (${p.gauss || 320} G)` : `No Magnet (${p.gauss || 25} G)`;
    if (comp.type === "ds18b20") return `${p.temp ?? 26.5}°C (1-Wire)`;
    if (comp.type === "ina219") return `${Number(p.busV ?? 5.0).toFixed(2)}V · ${Math.round(p.currentMa ?? 140)}mA`;
    if (comp.type === "ldr") return `${p.lux ?? 420} lux`;
    if (comp.type === "ultrasonic") return `${p.distance ?? 45} cm`;
    if (comp.type === "water_level") return `${p.level}% reservoir`;
    if (comp.type === "rain_sensor") return `${p.wetness}% surface wetness`;
    if (comp.type === "thermistor") return `${p.temp}°C ${p.lighter ? "🔥 Heated" : ""}`;
    if (comp.type === "bmp280") return `${p.temp}°C · ${p.pressure} hPa`;
    if (comp.type === "stepper") return `${p.angle || 0}° (${p.steps || 0} steps)`;
    if (comp.type === "sevenseg") return `Digit: ${p.digit || "0"}`;
    if (comp.type === "oled") return escapeHtml((p.lines || []).join(" | "));
    if (comp.type === "lcd1602") return `${escapeHtml(p.row1)} / ${escapeHtml(p.row2)}`;
    if (comp.type === "tft") return `${escapeHtml(p.title)} · ${escapeHtml(p.value)}`;
    if (comp.type === "ir_receiver") return `Last IR: ${escapeHtml(p.lastCode || "NONE")} ${p.lastKey ? `(${escapeHtml(p.lastKey)})` : ""}`;
    if (comp.type === "neopixel") {
      return `<span class="neopixel-dots">${(p.pixels || []).map((c) => `<span class="neopixel-dot" style="background:${escapeHtml(c)}"></span>`).join("")}</span>`;
    }
    return "";
  }

  function updateActiveCompValues() {
    const proj = getActiveProject();
    if (!proj) return;
    proj.components.forEach((comp) => {
      const card = elActiveCompControls.querySelector(`[data-comp-card="${comp.id}"]`);
      if (card) {
        const statusEl = card.querySelector("[data-live-status]");
        if (statusEl) statusEl.innerHTML = formatLiveStatusHtml(comp);
      }
      const selStatus = elSelectedInspector?.querySelector(`[data-selected-live="${comp.id}"]`);
      if (selStatus) selStatus.innerHTML = formatLiveStatusHtml(comp);
    });
  }

  function renderSelectedInspector() {
    if (!elSelectedInspector) return;
    const proj = getActiveProject();
    const board = getActiveBoard();
    if (selectedWireId) {
      const w = proj.wires.find((x) => x.id === selectedWireId);
      if (w) {
        elSelectedInspector.innerHTML = `
          <div class="inspector-card">
            <div class="inspector-head">
              <span class="inspector-title">〰️ Selected Jumper Wire</span>
              <button id="insp-del-wire" class="btn btn-ghost btn-xs text-danger">🗑 Delete</button>
            </div>
            <div class="inspector-pin-table">
              <div class="inspector-pin-row"><span>From</span><span>${escapeHtml(w.from)}</span></div>
              <div class="inspector-pin-row"><span>To</span><span>${escapeHtml(w.to)}</span></div>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
              <span style="font-size:11px;color:var(--text-muted);">Color:</span>
              ${WIRE_COLORS.map((col) => `<button class="wire-color-swatch ${w.color === col ? "active" : ""}" style="background:${col}" data-insp-wcol="${col}"></button>`).join("")}
            </div>
          </div>
        `;
        document.getElementById("insp-del-wire").onclick = () => workbench.deleteSelected();
        elSelectedInspector.querySelectorAll("[data-insp-wcol]").forEach((b) => {
          b.onclick = () => {
            history?.pushBeforeMutation(proj);
            w.color = b.dataset.inspWcol;
            saveState();
            renderAll();
          };
        });
        return;
      }
    }

    const comp = selectedCompId ? proj.components.find((c) => c.id === selectedCompId) : null;
    if (!comp) {
      elSelectedInspector.innerHTML = `<div class="hint-text" style="padding:8px 10px;background:var(--bg-subtle);border:1px solid var(--border);border-radius:8px;">Click any component or wire on the breadboard to inspect properties, pin holes &amp; controls.</div>`;
      return;
    }

    const def = compDefs[comp.type];
    const net = sim.getNetlist(proj, board);
    function nudgeCompOnBreadboard(comp, dx, bankMode) {
      const projNow = getActiveProject();
      const boardNow = getActiveBoard();
      const d = compDefs[comp.type];
      if (!comp.placement || comp.placement.mode !== "breadboard" || !d || !bbEngine) return;
      let nextGx = Math.max(1, Math.min(63, comp.placement.gx + (dx || 0)));
      let nextGy = comp.placement.gy;
      if (bankMode === "top") nextGy = Math.min(4, Math.max(0, nextGy > 4 ? 2 : nextGy));
      else if (bankMode === "bot") nextGy = Math.min(9, Math.max(5, nextGy < 5 ? 6 : nextGy));
      const rot = comp.placement.rot || 0;
      const ev = bbEngine.evaluateComponentPlacement(d, nextGx, nextGy, rot, projNow, boardNow, comp.id, comp.props?.span);
      if (!ev.valid) {
        if (elWiringStatus) elWiringStatus.textContent = `Cannot move ${d.name}: ${ev.reason}`;
        window.CircuitPlatform?.showToast(ev.reason || "Spot occupied by another sensor or MCU pin");
        return;
      }
      history?.pushBeforeMutation(projNow);
      comp.placement.gx = ev.gx;
      comp.placement.gy = ev.gy;
      comp.placement.holes = ev.holes;
      const wPt = bbEngine.gridToWorld(ev.gx, ev.gy);
      comp.x = wPt.x;
      comp.y = wPt.y;
      sim.propagateOutputs(projNow, boardNow);
      saveState();
      renderAll();
      if (elWiringStatus) elWiringStatus.textContent = `Moved ${d.name} to col ${ev.gx} (${ev.gy < 5 ? "Top" : "Bottom"} row bank)`;
    }

    const rot = comp.placement?.rot || 0;
    const p = comp.props || {};

    let extraPropsHtml = "";
    if (comp.type === "resistor") {
      const presets = [100, 220, 330, 470, 1000, 4700, 10000];
      extraPropsHtml = `
        <div class="res-preset-row">
          ${presets.map((r) => `<button class="btn btn-xs ${(p.ohms || 220) === r ? "btn-primary" : "btn-secondary"}" data-res-ohms="${r}">${r >= 1000 ? `${r / 1000}kΩ` : `${r}Ω`}</button>`).join("")}
        </div>
        <div style="display:flex;gap:6px;align-items:center;">
          <label style="font-size:11px;color:var(--text-muted);">Ohms:</label>
          <input type="number" id="insp-res-ohms" min="1" max="10000000" value="${p.ohms || 220}" style="width:95px;padding:3px 6px;border-radius:6px;border:1px solid var(--border-strong);" />
          <label style="font-size:11px;color:var(--text-muted);">Span:</label>
          <select id="insp-res-span" style="padding:3px 6px;">
            <option value="3" ${(p.span || 3) === 3 ? "selected" : ""}>3 holes</option>
            <option value="4" ${p.span === 4 ? "selected" : ""}>4 holes</option>
            <option value="5" ${p.span === 5 ? "selected" : ""}>5 holes</option>
          </select>
        </div>
      `;
    } else if (comp.type === "capacitor") {
      extraPropsHtml = `
        <div style="display:flex;gap:6px;align-items:center;">
          <label style="font-size:11px;color:var(--text-muted);">µF:</label>
          <input type="number" id="insp-cap-uf" min="0.01" step="any" value="${p.uF || 100}" style="width:80px;padding:3px 6px;border-radius:6px;border:1px solid var(--border-strong);" />
          <select id="insp-cap-kind" style="padding:3px 6px;">
            <option value="electrolytic" ${(p.kind || "electrolytic") === "electrolytic" ? "selected" : ""}>Electrolytic</option>
            <option value="ceramic" ${p.kind === "ceramic" ? "selected" : ""}>Ceramic</option>
          </select>
        </div>
      `;
    } else if (comp.type === "dht11" || comp.type === "dht22") {
      extraPropsHtml = `
        <div style="display:flex;flex-direction:column;gap:5px;font-size:11px;">
          <label>Temp: <strong>${p.temp}°C</strong> <input type="range" min="-10" max="55" step="0.5" value="${p.temp}" id="insp-dht-temp" style="width:100%;" /></label>
          <label>Humidity: <strong>${p.humidity}%</strong> <input type="range" min="0" max="100" step="1" value="${p.humidity}" id="insp-dht-hum" style="width:100%;" /></label>
        </div>
      `;
    } else if (comp.type === "soil") {
      extraPropsHtml = `
        <div class="insp-stim-row">
          <button id="insp-soil-jar" class="btn btn-primary btn-xs">🫗 Pour Water Jar (+35%)</button>
          <button id="insp-soil-dry" class="btn btn-secondary btn-xs">☀ Dry (20%)</button>
        </div>
        <label style="font-size:11px;">Moisture: <strong>${p.moisture}%</strong> <input type="range" min="0" max="100" value="${p.moisture || 28}" id="insp-soil-slider" style="width:100%;" /></label>
      `;
    } else if (comp.type === "agarbatti") {
      const lit = Boolean(p.lit);
      extraPropsHtml = `
        <div class="insp-stim-row">
          <button id="insp-standalone-agarbatti" class="btn ${lit ? "btn-red" : "btn-primary"} btn-xs">${lit ? "💨 Extinguish Agarbatti" : "🪔 Light Agarbatti (Incense)"}</button>
        </div>
        <label style="font-size:11px;">Smoke Plume Density: <strong>${p.smokePpm || 780} ppm</strong> <input type="range" min="150" max="1000" value="${p.smokePpm || 780}" id="insp-incense-slider" style="width:100%;" /></label>
      `;
    } else if (comp.type === "mq2" || comp.type === "mq135") {
      const lit = Boolean(p.agarbatti);
      const val = comp.type === "mq2" ? (p.ppm ?? 120) : (p.aqi ?? 110);
      extraPropsHtml = `
        <div class="insp-stim-row">
          <button id="insp-agarbatti-btn" class="btn ${lit ? "btn-red" : "btn-primary"} btn-xs">${lit ? "💨 Clear Virtual Smoke" : "💨 Add Virtual Smoke"}</button>
        </div>
        <label style="font-size:11px;">Uncalibrated sensor demo value: <strong>${val}</strong> <input type="range" min="50" max="1000" value="${val}" id="insp-gas-slider" style="width:100%;" /></label>
      `;
    } else if (comp.type === "flame_sensor" || comp.type === "thermistor") {
      const lit = Boolean(p.lighter || p.flameDetected);
      extraPropsHtml = `
        <div class="insp-stim-row">
          <button id="insp-lighter-btn" class="btn ${lit ? "btn-red" : "btn-primary"} btn-xs">${lit ? "🌡️ Reset Virtual Heat" : "🌡️ Add Virtual Heat"}</button>
        </div>
        <label style="font-size:11px;">Simulated ${comp.type === "flame_sensor" ? "IR Heat" : "Temp"}: <strong>${comp.type === "flame_sensor" ? `${p.level || 0}%` : `${p.temp || 26}°C`}</strong> <input type="range" min="${comp.type === "flame_sensor" ? 0 : 15}" max="${comp.type === "flame_sensor" ? 100 : 120}" value="${comp.type === "flame_sensor" ? (p.level || 0) : (p.temp || 26)}" id="insp-heat-slider" style="width:100%;" /></label>
      `;
    } else if (comp.type === "sound_sensor") {
      extraPropsHtml = `
        <div class="insp-stim-row">
          <button id="insp-sound-clap" class="btn btn-primary btn-xs">👏 Clap / Loud Sound (92 dB)</button>
        </div>
        <label style="font-size:11px;">Sound Level: <strong>${p.db || 42} dB</strong> <input type="range" min="30" max="110" value="${p.db || 42}" id="insp-sound-slider" style="width:100%;" /></label>
      `;
    } else if (comp.type === "hall_sensor") {
      extraPropsHtml = `
        <div class="insp-stim-row">
          <button id="insp-hall-magnet" class="btn ${p.detected ? "btn-primary" : "btn-secondary"} btn-xs">${p.detected ? "🧲 Remove Magnet" : "🧲 Hold Magnet Near"}</button>
        </div>
      `;
    } else if (comp.type === "ds18b20") {
      extraPropsHtml = `
        <label style="font-size:11px;">Probe Temp: <strong>${p.temp ?? 26.5}°C</strong> <input type="range" min="-20" max="115" step="0.5" value="${p.temp ?? 26.5}" id="insp-ds-slider" style="width:100%;" /></label>
      `;
    } else if (comp.type === "ina219") {
      extraPropsHtml = `
        <div style="display:flex;flex-direction:column;gap:5px;font-size:11px;">
          <label>Bus Voltage: <strong>${Number(p.busV ?? 5.0).toFixed(2)}V</strong> <input type="range" min="1" max="24" step="0.2" value="${p.busV ?? 5.0}" id="insp-ina-v" style="width:100%;" /></label>
          <label>Load Current: <strong>${Math.round(p.currentMa ?? 140)} mA</strong> <input type="range" min="0" max="2500" step="20" value="${p.currentMa ?? 140}" id="insp-ina-ma" style="width:100%;" /></label>
        </div>
      `;
    } else if (comp.type === "buzzer") {
      extraPropsHtml = `
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <label style="font-size:11px;color:var(--text-muted);">Tone (Hz):</label>
          <input type="number" id="insp-buz-freq" min="60" max="6000" value="${p.freq || 880}" style="width:76px;padding:3px 6px;border-radius:6px;border:1px solid var(--border-strong);" />
          <button id="insp-buz-test" class="btn btn-primary btn-xs">🔊 Test Sound</button>
        </div>
      `;
    } else if (comp.type === "ir_receiver") {
      const keys = [
        { k: "PWR", code: "0xFFA25D" }, { k: "VOL+", code: "0xFF629D" }, { k: "MENU", code: "0xFFE21D" },
        { k: "PREV", code: "0xFF22DD" }, { k: "PLAY", code: "0xFF02FD" }, { k: "NEXT", code: "0xFFC23D" },
        { k: "1", code: "0xFF30CF" }, { k: "2", code: "0xFF18E7" }, { k: "3", code: "0xFF7A85" }
      ];
      extraPropsHtml = `
        <div style="font-size:11px;font-weight:700;color:var(--text-muted);">Virtual IR Remote Control (NEC 38kHz):</div>
        <div class="ir-remote-pad">
          ${keys.map((item) => `<button class="ir-remote-btn" data-ir-key="${item.k}" data-ir-code="${item.code}">${item.k}</button>`).join("")}
        </div>
      `;
    }

    const posBarHtml = comp.placement?.mode === "breadboard"
      ? `<div class="insp-pos-bar">
           <span class="insp-pos-label">Position Col ${comp.placement.gx} (${comp.placement.gy < 5 ? "Top" : "Bot"} Row)</span>
           <div class="insp-pos-btns">
             <button id="insp-pos-left" class="btn btn-secondary btn-xs" title="Shift sensor 1 column left">◀ Col</button>
             <button id="insp-pos-right" class="btn btn-secondary btn-xs" title="Shift sensor 1 column right">Col ▶</button>
             <button id="insp-pos-top" class="btn btn-secondary btn-xs" title="Place on Top breadboard bank">Top</button>
             <button id="insp-pos-bot" class="btn btn-secondary btn-xs" title="Place on Bottom breadboard bank">Bot</button>
           </div>
         </div>`
      : "";

    const pinRowsHtml = def.pins.map((pin) => {
      const holeId = comp.placement?.holes?.[pin.id] || "—";
      const connectedBps = net ? net.resolveWithResistors(`${comp.id}:${pin.id}`).map((r) => r.pin.label).join(", ") : "";
      return `<div class="inspector-pin-row"><span>${escapeHtml(pin.label)}</span><span>${holeId !== "—" ? `bb:${holeId}` : "off"} ${connectedBps ? `→ ${escapeHtml(connectedBps)}` : ""}</span></div>`;
    }).join("");

    elSelectedInspector.innerHTML = `
      <div class="inspector-card">
        <div class="inspector-head">
          <div>
            <div class="inspector-title">${def.icon} ${escapeHtml(def.name)}</div>
            <div style="font-size:10.5px;color:var(--text-muted);">${comp.placement?.mode === "breadboard" ? `Breadboard · Rot ${rot}°` : "Free Canvas"}</div>
          </div>
          <div class="inspector-actions">
            ${!["resistor", "capacitor", "transistor"].includes(comp.type) ? `<button id="insp-auto-wire" class="btn btn-primary btn-xs" title="Auto-wire this part to breadboard rails & GPIO">⚡ Wire</button>` : ""}
            <button id="insp-rot" class="btn btn-secondary btn-xs" title="Rotate +90° (R)">↻</button>
            <button id="insp-dup" class="btn btn-secondary btn-xs" title="Duplicate (Ctrl+D)">⧉</button>
            <button id="insp-del" class="btn btn-ghost btn-xs text-danger" title="Delete (Del)">✕</button>
          </div>
        </div>
        <div data-selected-live="${comp.id}" style="font-size:11.5px;font-family:var(--font-mono);color:var(--accent-teal);font-weight:700;">${formatLiveStatusHtml(comp)}</div>
        ${posBarHtml}
        ${extraPropsHtml}
        <div class="inspector-pin-table">${pinRowsHtml}</div>
      </div>
    `;

    document.getElementById("insp-pos-left")?.addEventListener("click", () => nudgeCompOnBreadboard(comp, -1, null));
    document.getElementById("insp-pos-right")?.addEventListener("click", () => nudgeCompOnBreadboard(comp, 1, null));
    document.getElementById("insp-pos-top")?.addEventListener("click", () => nudgeCompOnBreadboard(comp, 0, "top"));
    document.getElementById("insp-pos-bot")?.addEventListener("click", () => nudgeCompOnBreadboard(comp, 0, "bot"));

    document.getElementById("insp-soil-jar")?.addEventListener("click", () => {
      comp.props.moisture = Math.min(100, (comp.props.moisture || 25) + 35);
      comp.props.watering = true;
      const reservoir = proj.components.find((part) => part.type === "water_level");
      if (reservoir) reservoir.props.level = Math.min(100, (reservoir.props.level || 0) + 20);
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
      logSerial(`Water Jar poured -> Soil Moisture ${comp.props.moisture}%`, "sys");
      setTimeout(() => { comp.props.watering = false; updateLiveVisuals(); renderSelectedInspector(); }, 2000);
    });
    document.getElementById("insp-soil-dry")?.addEventListener("click", () => {
      comp.props.moisture = 20;
      comp.props.watering = false;
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
    });
    document.getElementById("insp-soil-slider")?.addEventListener("input", (e) => {
      comp.props.moisture = Number(e.target.value);
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
    });

    document.getElementById("insp-standalone-agarbatti")?.addEventListener("click", () => {
      const nextLit = !comp.props.lit;
      comp.props.lit = nextLit;
      proj.components.forEach((part) => {
        if (part.type === "mq2") { part.props.agarbatti = nextLit; part.props.ppm = nextLit ? (comp.props.smokePpm || 780) : 120; }
        if (part.type === "mq135") { part.props.agarbatti = nextLit; part.props.aqi = nextLit ? Math.round((comp.props.smokePpm || 780) * 0.85) : 95; }
      });
      if (nextLit) sim.testBuzzerTone(1480, 160);
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
      renderActiveCompControls();
      logSerial(nextLit ? `🪔 Agarbatti lit (${comp.props.smokePpm || 780} ppm plume)` : "Agarbatti extinguished.", "sys");
    });
    document.getElementById("insp-incense-slider")?.addEventListener("input", (e) => {
      const v = Number(e.target.value);
      comp.props.smokePpm = v;
      if (comp.props.lit) {
        proj.components.forEach((part) => {
          if (part.type === "mq2") part.props.ppm = v;
          if (part.type === "mq135") part.props.aqi = Math.round(v * 0.85);
        });
      }
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
    });

    document.getElementById("insp-agarbatti-btn")?.addEventListener("click", () => {
      const lit = !comp.props.agarbatti;
      comp.props.agarbatti = lit;
      if (comp.type === "mq2") comp.props.ppm = lit ? 820 : 120;
      else comp.props.aqi = lit ? 680 : 95;
      if (lit) sim.testBuzzerTone(1480, 160);
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
      renderActiveCompControls();
      logSerial(lit ? "Virtual smoke input increased for the sensor demo." : "Virtual smoke input cleared.", "sys");
    });
    document.getElementById("insp-gas-slider")?.addEventListener("input", (e) => {
      const v = Number(e.target.value);
      if (comp.type === "mq2") comp.props.ppm = v;
      else comp.props.aqi = v;
      comp.props.agarbatti = v >= 450;
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
    });

    document.getElementById("insp-lighter-btn")?.addEventListener("click", () => {
      const lit = !(comp.props.lighter || comp.props.flameDetected);
      comp.props.lighter = lit;
      if (comp.type === "flame_sensor") {
        comp.props.flameDetected = lit;
        comp.props.level = lit ? 94 : 8;
      } else {
        comp.props.temp = lit ? 98 : 26;
      }
      if (lit) sim.testBuzzerTone(1850, 180);
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
      renderActiveCompControls();
      logSerial(lit ? "Virtual heat input increased for the sensor demo." : "Virtual heat input cleared.", "sys");
    });
    document.getElementById("insp-heat-slider")?.addEventListener("input", (e) => {
      const v = Number(e.target.value);
      if (comp.type === "flame_sensor") {
        comp.props.level = v;
        comp.props.flameDetected = v >= 50;
        comp.props.lighter = v >= 50;
      } else {
        comp.props.temp = v;
        comp.props.lighter = v >= 60;
      }
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
    });

    document.getElementById("insp-sound-clap")?.addEventListener("click", () => {
      comp.props.db = 94;
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
      logSerial("Clap / Sound spike detected: 94 dB", "sys");
    });
    document.getElementById("insp-sound-slider")?.addEventListener("input", (e) => {
      comp.props.db = Number(e.target.value);
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
    });
    document.getElementById("insp-hall-magnet")?.addEventListener("click", () => {
      comp.props.detected = !comp.props.detected;
      comp.props.gauss = comp.props.detected ? 360 : 24;
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
    });
    document.getElementById("insp-ds-slider")?.addEventListener("input", (e) => {
      comp.props.temp = Number(e.target.value);
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
    });
    document.getElementById("insp-ina-v")?.addEventListener("input", (e) => {
      comp.props.busV = Number(e.target.value);
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
    });
    document.getElementById("insp-ina-ma")?.addEventListener("input", (e) => {
      comp.props.currentMa = Number(e.target.value);
      saveState();
      updateLiveVisuals();
      renderSelectedInspector();
    });

    document.getElementById("insp-auto-wire")?.addEventListener("click", () => {
      history?.pushBeforeMutation(proj);
      const added = autoWireComponentToBoard(proj, board, comp);
      sim.propagateOutputs(proj, board);
      saveState();
      renderAll();
      if (elWiringStatus) {
        elWiringStatus.textContent = added > 0
          ? `Auto-wired ${added} breadboard connection(s) for ${def.name}.`
          : `${def.name} pins are already wired.`;
      }
    });
    document.getElementById("insp-rot").onclick = () => workbench.rotateSelectedOrGhost(90);
    document.getElementById("insp-dup").onclick = () => workbench.duplicateSelected();
    document.getElementById("insp-del").onclick = () => workbench.deleteSelected();

    elSelectedInspector.querySelectorAll("[data-res-ohms]").forEach((b) => {
      b.onclick = () => {
        history?.pushBeforeMutation(proj);
        comp.props.ohms = Number(b.dataset.resOhms);
        sim.propagateOutputs(proj, board);
        saveState();
        renderAll();
      };
    });
    const rInp = document.getElementById("insp-res-ohms");
    if (rInp) {
      rInp.onchange = () => {
        history?.pushBeforeMutation(proj);
        comp.props.ohms = Math.max(1, Number(rInp.value) || 220);
        sim.propagateOutputs(proj, board);
        saveState();
        renderAll();
      };
    }
    const rSpan = document.getElementById("insp-res-span");
    if (rSpan) {
      rSpan.onchange = () => {
        const nextSpan = Number(rSpan.value);
        const evalRes = bbEngine.evaluateComponentPlacement(def, comp.placement.gx, comp.placement.gy, comp.placement.rot || 0, proj, board, comp.id, nextSpan);
        if (!evalRes.valid) {
          elWiringStatus.textContent = `Span ${nextSpan} blocked: ${evalRes.reason}`;
          rSpan.value = String(comp.props.span || 3);
          return;
        }
        history?.pushBeforeMutation(proj);
        comp.props.span = nextSpan;
        comp.placement.holes = evalRes.holes;
        saveState();
        renderAll();
      };
    }
    const cUf = document.getElementById("insp-cap-uf");
    if (cUf) {
      cUf.onchange = () => {
        comp.props.uF = Math.max(0.01, Number(cUf.value) || 100);
        saveState();
        workbench?.renderComponents();
      };
    }
    const cKind = document.getElementById("insp-cap-kind");
    if (cKind) {
      cKind.onchange = () => {
        comp.props.kind = cKind.value;
        saveState();
        workbench?.renderComponents();
      };
    }
    const dTemp = document.getElementById("insp-dht-temp");
    const dHum = document.getElementById("insp-dht-hum");
    if (dTemp) {
      dTemp.oninput = () => {
        comp.props.temp = Number(dTemp.value);
        saveState();
        updateLiveVisuals();
        renderSelectedInspector();
      };
    }
    if (dHum) {
      dHum.oninput = () => {
        comp.props.humidity = Number(dHum.value);
        saveState();
        updateLiveVisuals();
        renderSelectedInspector();
      };
    }
    const bFreq = document.getElementById("insp-buz-freq");
    const bTest = document.getElementById("insp-buz-test");
    if (bFreq) {
      bFreq.onchange = () => {
        comp.props.freq = Math.max(60, Math.min(6000, Number(bFreq.value) || 880));
        saveState();
      };
    }
    if (bTest) {
      bTest.onclick = () => {
        const f = Number(comp.props.freq) || 880;
        sim.testBuzzerTone(f, 320);
        logSerial(`Piezo Test Tone: ${f} Hz`, "sys");
      };
    }
    elSelectedInspector.querySelectorAll("[data-ir-code]").forEach((btn) => {
      btn.onclick = () => {
        comp.props.lastCode = btn.dataset.irCode;
        comp.props.lastKey = btn.dataset.irKey;
        comp.props.activity = Date.now() + 350;
        logSerial(`IR Remote TX -> Key "${btn.dataset.irKey}" (${btn.dataset.irCode})`, "sys");
        workbench?.updateLiveStates();
        updateActiveCompValues();
        renderSelectedInspector();
        setTimeout(() => workbench?.updateLiveStates(), 380);
      };
    });
  }

  function renderActiveCompControls() {
    const proj = getActiveProject();
    const board = getActiveBoard();
    elActiveCompControls.innerHTML = "";
    if (elCompCountLbl) elCompCountLbl.textContent = String(proj.components.length);
    if (proj.components.length === 0) {
      elActiveCompControls.innerHTML = `<p class="hint-text">Empty breadboard — drag any sensor, resistor, LED, or chip from the left panel onto the breadboard holes!</p>`;
      return;
    }

    const gpioOptions = board.pins.filter((p) => p.gpio !== undefined);

    proj.components.forEach((comp) => {
      const def = compDefs[comp.type];
      if (!def) return;
      const card = document.createElement("div");
      card.className = "active-comp-card";
      card.dataset.compCard = comp.id;

      const sigPinId = getPrimarySignalPinId(comp.type);
      const currentBoardPinId = getWiredBoardPinForComp(proj, board, comp.id, sigPinId);

      let controlHtml = "";
      const p = comp.props;
      if (comp.type === "pot") controlHtml = `<input type="range" min="0" max="100" value="${p.value}" data-prop="value" /><span>${p.value}%</span>`;
      else if (comp.type === "dht22" || comp.type === "dht11") controlHtml = `<input type="range" min="-10" max="55" step="0.5" value="${p.temp}" data-prop="temp" /><span>${p.temp}°C / ${p.humidity}%</span>`;
      else if (comp.type === "ultrasonic") controlHtml = `<input type="range" min="2" max="400" value="${p.distance}" data-prop="distance" /><span>${p.distance} cm</span>`;
      else if (comp.type === "ldr") controlHtml = `<input type="range" min="0" max="1000" value="${p.lux}" data-prop="lux" /><span>${p.lux} lux</span>`;
      else if (comp.type === "soil") controlHtml = `<input type="range" min="0" max="100" value="${p.moisture}" data-prop="moisture" /><span>${p.moisture}%</span><button class="btn btn-xs btn-primary" data-jar="${comp.id}" title="Pour Water Jar">🫗 Jar</button>`;
      else if (comp.type === "agarbatti") {
        controlHtml = `<input type="range" min="150" max="1000" value="${p.smokePpm || 780}" data-prop="smokePpm" /><span>${p.lit ? (p.smokePpm || 780) : 0} ppm</span><button class="btn btn-xs ${p.lit ? "btn-red" : "btn-primary"}" data-incense="${comp.id}" title="Toggle Agarbatti Smoke">🪔</button>`;
      }
      else if (comp.type === "mq2" || comp.type === "mq135") {
        const propKey = comp.type === "mq2" ? "ppm" : "aqi";
        const val = p[propKey] ?? 120;
        controlHtml = `<input type="range" min="50" max="1000" value="${val}" data-prop="${propKey}" /><span>${val} demo</span><button class="btn btn-xs ${p.agarbatti ? "btn-red" : "btn-secondary"}" data-agarbatti="${comp.id}" title="Change the virtual smoke input">💨</button>`;
      }
      else if (comp.type === "flame_sensor") controlHtml = `<button class="btn btn-xs ${(p.flameDetected || p.lighter) ? "btn-red" : "btn-primary"}" data-lighter="${comp.id}">${(p.flameDetected || p.lighter) ? "🌡️ Heat ON" : "🌡️ Add Heat"}</button><span>${p.level || 0}% IR</span>`;
      else if (comp.type === "sound_sensor") controlHtml = `<input type="range" min="30" max="110" value="${p.db || 42}" data-prop="db" /><span>${p.db || 42} dB</span>`;
      else if (comp.type === "hall_sensor") controlHtml = `<button class="btn btn-xs ${p.detected ? "btn-primary" : "btn-secondary"}" data-toggle="detected">${p.detected ? "🧲 Magnet ON" : "🧲 Magnet OFF"}</button>`;
      else if (comp.type === "ds18b20") controlHtml = `<input type="range" min="-20" max="115" step="0.5" value="${p.temp ?? 26.5}" data-prop="temp" /><span>${p.temp ?? 26.5}°C</span>`;
      else if (comp.type === "ina219") controlHtml = `<input type="range" min="0" max="2500" step="20" value="${p.currentMa ?? 140}" data-prop="currentMa" /><span>${Number(p.busV ?? 5).toFixed(1)}V · ${Math.round(p.currentMa ?? 140)}mA</span>`;
      else if (comp.type === "bmp280") controlHtml = `<label class="component-control-label">Temperature<input type="range" min="-20" max="60" step="0.5" value="${p.temp}" data-prop="temp" /></label><span>${p.temp}°C · ${p.pressure} hPa</span>`;
      else if (comp.type === "rain_sensor") controlHtml = `<label class="component-control-label">Simulated wetness<input type="range" min="0" max="100" value="${p.wetness}" data-prop="wetness" /></label><span>${p.wetness}% wet</span>`;
      else if (comp.type === "water_level") controlHtml = `<label class="component-control-label">Reservoir level<input type="range" min="0" max="100" value="${p.level}" data-prop="level" /></label><span>${p.level}% full</span>`;
      else if (comp.type === "thermistor") controlHtml = `<input type="range" min="-10" max="120" value="${p.temp}" data-prop="temp" /><span>${p.temp}°C</span><button class="btn btn-xs ${p.lighter ? "btn-red" : "btn-secondary"}" data-lighter="${comp.id}" title="Apply virtual heat">🌡️</button>`;
      else if (comp.type === "mpu6050") {
        controlHtml = `<div style="display:flex;gap:6px;align-items:center;width:100%;">
          <input type="range" min="-45" max="45" value="${p.pitch || 0}" data-prop="pitch" style="flex:1;" title="Pitch" />
          <input type="range" min="-45" max="45" value="${p.roll || 0}" data-prop="roll" style="flex:1;" title="Roll" />
          <span>${p.pitch || 0}°/${p.roll || 0}°</span>
        </div>`;
      }
      else if (comp.type === "pir") controlHtml = `<button class="btn btn-xs ${p.motion ? "btn-red" : "btn-secondary"}" data-toggle="motion">${p.motion ? "Motion ON" : "Trigger Motion"}</button>`;
      else if (comp.type === "ir_sensor") controlHtml = `<button class="btn btn-xs ${p.detected ? "btn-red" : "btn-secondary"}" data-toggle="detected">${p.detected ? "Obstacle ON" : "Trigger Obstacle"}</button>`;
      else if (comp.type === "switch") controlHtml = `<button class="btn btn-xs ${p.on ? "btn-primary" : "btn-secondary"}" data-toggle="on">${p.on ? "ON" : "OFF"}</button>`;
      else if (comp.type === "button") controlHtml = `<button class="btn btn-xs ${p.pressed ? "btn-red" : "btn-secondary"}" data-hold="pressed">${p.pressed ? "Pressed" : "Hold Button"}</button>`;
      else if (comp.type === "encoder") {
        controlHtml = `<div style="display:flex;gap:4px;align-items:center;width:100%;justify-content:space-between;">
          <div style="display:flex;gap:4px;">
            <button class="btn btn-xs btn-secondary" data-enc-step="-1">↺ -1</button>
            <button class="btn btn-xs btn-secondary" data-enc-step="1">↻ +1</button>
            <button class="btn btn-xs ${p.pressed ? "btn-red" : "btn-secondary"}" data-hold="pressed">SW</button>
          </div>
          <span data-enc-val>Steps: ${p.steps || 0}</span>
        </div>`;
      }
      else if (comp.type === "rfid") {
        controlHtml = `<div style="display:flex;gap:4px;align-items:center;width:100%;justify-content:space-between;">
          <button class="btn btn-xs btn-primary" data-rfid="A1:B2:C3:D4">Scan Card</button>
          <span style="font-family:var(--font-mono);font-size:10.5px;">Tag: ${escapeHtml(p.lastTag || "NONE")}</span>
        </div>`;
      }
      else if (comp.type === "led") {
        const dots = LED_COLORS.map((lc) =>
          `<button class="led-color-dot ${(p.color || "#dc2626").toLowerCase() === lc.hex ? "active" : ""}" style="background:${lc.hex}" title="${lc.name}" data-led-col="${lc.hex}"></button>`
        ).join("");
        controlHtml = `<div class="led-color-picker">${dots}</div><span data-live-status style="font-size:11px;color:var(--text-muted)">${formatLiveStatusHtml(comp)}</span>`;
      }
      else {
        const liveTxt = formatLiveStatusHtml(comp);
        if (liveTxt) {
          controlHtml = `<span data-live-status style="font-size:11px;font-family:var(--font-mono);color:var(--text-muted)">${liveTxt}</span>`;
        }
      }

      const pinSelectHtml = `
        <select class="comp-pin-select" title="Quick-Wire Signal Pin">
          <option value="">Unwired</option>
          ${gpioOptions.map((gp) => `<option value="${gp.id}" ${gp.id === currentBoardPinId ? "selected" : ""}>${gp.label}</option>`).join("")}
        </select>
      `;

      card.innerHTML = `
        <div class="active-comp-head" style="cursor:pointer;" data-select-comp="${comp.id}">
          <span>${def.icon} ${def.name}</span>
          <div style="display:flex;align-items:center;gap:4px;">
            ${pinSelectHtml}
            <button class="btn btn-ghost btn-xs text-danger" data-remove="${comp.id}">✕</button>
          </div>
        </div>
        ${controlHtml ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;">${controlHtml}</div>` : ""}
      `;

      card.querySelector("[data-select-comp]").onclick = (e) => {
        if (e.target.tagName === "SELECT" || e.target.tagName === "BUTTON") return;
        selectedCompId = comp.id;
        selectedWireId = null;
        if (isBBVisible() && workbench) {
          workbench.selectedCompIds = new Set([comp.id]);
          workbench.renderScene();
        }
        renderSelectedInspector();
      };

      card.querySelector(".comp-pin-select").onchange = (e) => rewireCompPin(proj, comp.id, sigPinId, e.target.value);
      card.querySelector("[data-remove]").onclick = () => removeComponent(comp.id);

      card.querySelectorAll("[data-led-col]").forEach((dot) => {
        dot.onclick = () => {
          comp.props.color = dot.dataset.ledCol;
          saveState();
          updateLiveVisuals();
          workbench?.renderComponents();
          renderActiveCompControls();
        };
      });

      card.querySelectorAll("input[type=range]").forEach((slider) => {
        slider.oninput = () => {
          comp.props[slider.dataset.prop] = Number(slider.value);
          if (comp.type === "mq2") comp.props.agarbatti = comp.props.ppm >= 450;
          if (comp.type === "mq135") comp.props.agarbatti = comp.props.aqi >= 450;
          if (comp.type === "agarbatti" && comp.props.lit) {
            proj.components.forEach((part) => {
              if (part.type === "mq2") { part.props.ppm = comp.props.smokePpm; part.props.agarbatti = true; }
              if (part.type === "mq135") { part.props.aqi = Math.round(comp.props.smokePpm * 0.85); part.props.agarbatti = true; }
            });
          }
          if (comp.type === "thermistor") comp.props.lighter = comp.props.temp >= 60;
          saveState();
          updateLiveVisuals();
          const span = slider.parentElement.querySelector("span");
          if (span) {
            if (comp.type === "pot") {
              span.textContent = `${comp.props.value}%`;
              workbench?.renderComponents();
            }
            else if (comp.type === "dht22" || comp.type === "dht11") span.textContent = `${comp.props.temp}°C / ${comp.props.humidity}%`;
            else if (comp.type === "ultrasonic") span.textContent = `${comp.props.distance} cm`;
            else if (comp.type === "ldr") span.textContent = `${comp.props.lux} lux`;
            else if (comp.type === "soil") span.textContent = `${comp.props.moisture}%`;
            else if (comp.type === "mq2") span.textContent = `${comp.props.ppm}`;
            else if (comp.type === "mq135") span.textContent = `${comp.props.aqi}`;
            else if (comp.type === "agarbatti") span.textContent = `${comp.props.lit ? (comp.props.smokePpm || 780) : 0} ppm`;
            else if (comp.type === "sound_sensor") span.textContent = `${comp.props.db} dB`;
            else if (comp.type === "ds18b20") span.textContent = `${comp.props.temp}°C`;
            else if (comp.type === "ina219") span.textContent = `${Number(comp.props.busV ?? 5).toFixed(1)}V · ${Math.round(comp.props.currentMa)}mA`;
            else if (comp.type === "bmp280") span.textContent = `${comp.props.temp}°C · ${comp.props.pressure} hPa`;
            else if (comp.type === "rain_sensor") span.textContent = `${comp.props.wetness}% wet`;
            else if (comp.type === "water_level") span.textContent = `${comp.props.level}% full`;
            else if (comp.type === "thermistor") span.textContent = `${comp.props.temp}°C`;
            else if (comp.type === "mpu6050") span.textContent = `${comp.props.pitch || 0}°/${comp.props.roll || 0}°`;
          }
        };
      });

      const jarBtn = card.querySelector("[data-jar]");
      if (jarBtn) {
        jarBtn.onclick = () => {
          comp.props.moisture = Math.min(100, (comp.props.moisture || 25) + 35);
          comp.props.watering = true;
          const reservoir = proj.components.find((part) => part.type === "water_level");
          if (reservoir) reservoir.props.level = Math.min(100, (reservoir.props.level || 0) + 20);
          saveState();
          updateLiveVisuals();
          renderActiveCompControls();
          setTimeout(() => { comp.props.watering = false; updateLiveVisuals(); }, 2000);
        };
      }
      const incBtn = card.querySelector("[data-incense]");
      if (incBtn) {
        incBtn.onclick = () => {
          const lit = !comp.props.lit;
          comp.props.lit = lit;
          proj.components.forEach((part) => {
            if (part.type === "mq2") { part.props.agarbatti = lit; part.props.ppm = lit ? (comp.props.smokePpm || 780) : 120; }
            if (part.type === "mq135") { part.props.agarbatti = lit; part.props.aqi = lit ? Math.round((comp.props.smokePpm || 780) * 0.85) : 95; }
          });
          if (lit) sim.testBuzzerTone(1480, 150);
          saveState();
          updateLiveVisuals();
          renderActiveCompControls();
        };
      }
      const agBtn = card.querySelector("[data-agarbatti]");
      if (agBtn) {
        agBtn.onclick = () => {
          const lit = !comp.props.agarbatti;
          comp.props.agarbatti = lit;
          if (comp.type === "mq2") comp.props.ppm = lit ? 820 : 120;
          else comp.props.aqi = lit ? 680 : 95;
          if (lit) sim.testBuzzerTone(1480, 150);
          saveState();
          updateLiveVisuals();
          renderActiveCompControls();
        };
      }
      const ltBtn = card.querySelector("[data-lighter]");
      if (ltBtn) {
        ltBtn.onclick = () => {
          const lit = !(comp.props.lighter || comp.props.flameDetected);
          comp.props.lighter = lit;
          if (comp.type === "flame_sensor") {
            comp.props.flameDetected = lit;
            comp.props.level = lit ? 94 : 8;
          } else {
            comp.props.temp = lit ? 98 : 26;
          }
          if (lit) sim.testBuzzerTone(1850, 160);
          saveState();
          updateLiveVisuals();
          renderActiveCompControls();
        };
      }

      const toggleBtn = card.querySelector("[data-toggle]");
      if (toggleBtn) {
        toggleBtn.onclick = () => {
          const prop = toggleBtn.dataset.toggle;
          comp.props[prop] = !comp.props[prop];
          sim.propagateOutputs(proj, board);
          saveState();
          updateLiveVisuals();
          workbench?.renderComponents();
          renderActiveCompControls();
        };
      }

      card.querySelectorAll("[data-enc-step]").forEach((eb) => {
        eb.onclick = () => {
          comp.props.steps = (comp.props.steps || 0) + Number(eb.dataset.encStep);
          saveState();
          updateLiveVisuals();
          const lbl = card.querySelector("[data-enc-val]");
          if (lbl) lbl.textContent = `Steps: ${comp.props.steps}`;
        };
      });

      const holdBtn = card.querySelector("[data-hold]");
      if (holdBtn) {
        holdBtn.onpointerdown = () => {
          comp.props.pressed = true;
          sim.propagateOutputs(proj, board);
          updateLiveVisuals();
          workbench?.renderComponents();
          holdBtn.classList.add("btn-red");
          holdBtn.classList.remove("btn-secondary");
          if (comp.type === "button") holdBtn.textContent = "Pressed";
        };
        const release = () => {
          if (comp.props.pressed) {
            comp.props.pressed = false;
            sim.propagateOutputs(proj, board);
            updateLiveVisuals();
            workbench?.renderComponents();
            holdBtn.classList.remove("btn-red");
            holdBtn.classList.add("btn-secondary");
            if (comp.type === "button") holdBtn.textContent = "Hold Button";
          }
        };
        holdBtn.onpointerup = release;
        holdBtn.onpointerleave = release;
      }

      const rfidBtn = card.querySelector("[data-rfid]");
      if (rfidBtn) {
        rfidBtn.onclick = () => {
          comp.props.lastTag = rfidBtn.dataset.rfid;
          renderActiveCompControls();
          setTimeout(() => {
            comp.props.lastTag = "NONE";
            renderActiveCompControls();
          }, 2500);
        };
      }

      elActiveCompControls.appendChild(card);
    });
  }

  function renderDiagnostics() {
    if (!elDiagList || !elDiagBadge) return;
    const proj = getActiveProject();
    const board = getActiveBoard();
    const issues = sim.analyzeCircuit(proj, board);
    const hasErr = issues.some((i) => i.level === "err");
    elDiagBadge.textContent = String(issues.length);
    elDiagBadge.className = `diag-count ${hasErr ? "err" : issues.length > 0 ? "warn" : "ok"}`;

    if (issues.length === 0) {
      elDiagList.innerHTML = `<div class="diag-item ok">✓ No known wiring issue was flagged by these rule checks. This is not a guarantee of electrical safety: verify component ratings, board voltage limits, and wiring before connecting real hardware.</div>`;
    } else {
      elDiagList.innerHTML = issues.map((i) => `<div class="diag-item ${i.level}">${i.level === "err" ? "🔥" : "⚠️"} <strong>${escapeHtml(i.risk ? `[${i.risk.toUpperCase()}]` : "Check")}:</strong> ${escapeHtml(i.text)}</div>`).join("");
    }

    if (elSafetySummaryCard) {
      const cls = hasErr ? "err" : issues.length > 0 ? "warn" : "ok";
      const headline = hasErr
        ? `🔥 ${issues.filter((i) => i.level === "err").length} High-Risk Wiring Issue(s) Flagged`
        : issues.length > 0
          ? `⚠️ ${issues.length} Wiring Risk Check(s) Need Attention`
          : "🛡️ No known wiring issue flagged by these checks";
      const sub = issues[0]?.text || "Checks cover common wiring faults only. Verify board voltage limits, current, and every component rating before using real hardware.";
      elSafetySummaryCard.innerHTML = `
        <div class="safety-card ${cls}">
          <div class="safety-card-head">
            <span>${headline}</span>
            ${issues.length ? `<button class="btn btn-xs btn-ghost" id="btn-jump-safety">Inspect ▾</button>` : ""}
          </div>
          <p class="safety-card-body">${escapeHtml(sub)}</p>
        </div>
      `;
      document.getElementById("btn-jump-safety")?.addEventListener("click", () => {
        switchBottomTab("diagnostics");
        const drawer = document.getElementById("bottom-console-drawer");
        drawer?.classList.remove("collapsed");
      });
    }
    if (is3DVisible()) scene3d.updateLive(proj, board);
  }

  function renderProjectsAndTemplates() {
    elProjectSelect.innerHTML = "";
    projects.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = `${p.name} (${boards[p.boardId]?.shortName || p.boardId})`;
      if (p.id === activeProjectId) opt.selected = true;
      elProjectSelect.appendChild(opt);
    });

    elTemplateList.innerHTML = "";
    templates.forEach((tpl) => {
      const card = document.createElement("div");
      card.className = "template-card";
      card.innerHTML = `
        <h4>${tpl.name}</h4>
        <p>${tpl.description}</p>
        <span class="tpl-board">${boards[tpl.boardId]?.name || tpl.boardId}</span>
      `;
      card.onclick = () => {
        document.getElementById("left-palette-pane")?.classList.remove("open");
        createProjectFromTemplate(tpl);
      };
      elTemplateList.appendChild(card);
    });
  }

  function renderSchematic() {
    if (!showSchematic || !elSchematicBody) return;
    const proj = getActiveProject();
    const board = getActiveBoard();
    elSchematicTitle.textContent = `SCHEMATIC · ${board.shortName.toUpperCase()}`;

    if (!proj || proj.components.length === 0) {
      const ledPin = board.defaultLedPin ?? 2;
      const st = sim.pinStates[String(ledPin)];
      const active = Boolean(st && (st.value > 0 || st.pwm > 0));
      const strokeCol = active ? "#00878f" : "#57534e";
      elSchematicBody.innerHTML = `
        <svg viewBox="0 0 280 96" width="100%" height="96">
          <rect x="8" y="24" width="64" height="44" rx="6" fill="#f5f1e6" stroke="#1c1917" stroke-width="1.5"/>
          <text x="40" y="44" text-anchor="middle" font-size="10" font-weight="800" fill="#1c1917">${escapeHtml(board.shortName)}</text>
          <text x="40" y="58" text-anchor="middle" font-size="9" font-family="monospace" fill="#00878f">Pin ${ledPin}</text>
          <line x1="72" y1="46" x2="108" y2="46" stroke="${strokeCol}" stroke-width="2.2"/>
          <polyline points="108,46 114,38 122,54 130,38 138,54 144,46" fill="none" stroke="#1c1917" stroke-width="1.8"/>
          <text x="126" y="32" text-anchor="middle" font-size="8.5" fill="#57534e">1 kΩ</text>
          <line x1="144" y1="46" x2="176" y2="46" stroke="${strokeCol}" stroke-width="2.2"/>
          <polygon points="176,36 176,56 196,46" fill="${active ? "#fbbf24" : "#e7e5e4"}" stroke="#1c1917" stroke-width="1.5"/>
          <line x1="196" y1="36" x2="196" y2="56" stroke="#1c1917" stroke-width="2"/>
          <text x="186" y="72" text-anchor="middle" font-size="8.5" fill="#57534e">Onboard LED</text>
          <line x1="196" y1="46" x2="236" y2="46" stroke="#1c1917" stroke-width="1.8"/>
          <line x1="236" y1="46" x2="236" y2="64" stroke="#1c1917" stroke-width="1.8"/>
          <line x1="224" y1="64" x2="248" y2="64" stroke="#1c1917" stroke-width="2"/>
          <line x1="229" y1="69" x2="243" y2="69" stroke="#1c1917" stroke-width="1.6"/>
          <text x="236" y="82" text-anchor="middle" font-size="8.5" font-weight="700" fill="#1c1917">GND</text>
        </svg>`;
      return;
    }

    const rows = proj.components.slice(0, 4).map((comp, i) => {
      const def = compDefs[comp.type];
      const sigId = getPrimarySignalPinId(comp.type);
      const bpId = getWiredBoardPinForComp(proj, board, comp.id, sigId) || "—";
      const y = 18 + i * 22;
      return `
        <text x="8" y="${y}" font-size="9.5" font-family="monospace" font-weight="700" fill="#00878f">${escapeHtml(bpId)}</text>
        <line x1="56" y1="${y - 3}" x2="132" y2="${y - 3}" stroke="#1c1917" stroke-width="1.5"/>
        <rect x="132" y="${y - 12}" width="92" height="16" rx="4" fill="#f5f1e6" stroke="#1c1917" stroke-width="1.2"/>
        <text x="178" y="${y - 1}" text-anchor="middle" font-size="9" font-weight="700" fill="#1c1917">${escapeHtml(def?.name || comp.type)}</text>
        <line x1="224" y1="${y - 3}" x2="254" y2="${y - 3}" stroke="#1c1917" stroke-width="1.5"/>
        <text x="258" y="${y}" font-size="8.5" font-family="monospace" fill="#57534e">GND</text>
      `;
    }).join("");
    const h = Math.max(60, 20 + Math.min(4, proj.components.length) * 22);
    elSchematicBody.innerHTML = `<svg viewBox="0 0 285 ${h}" width="100%" height="${h}">${rows}</svg>`;
  }

  function updateLiveVisuals() {
    const proj = getActiveProject();
    const board = getActiveBoard();
    renderPinoutTable();
    workbench?.updateLiveStates();
    if (is3DVisible()) scene3d.updateLive(proj, board);
    updateActiveCompValues();
    renderSchematic();
    if (typeof updateProbeTelemetry === "function") updateProbeTelemetry();
  }

  function renderAll() {
    const proj = getActiveProject();
    const board = getActiveBoard();
    normalizeProjectPlacements(proj, board);
    renderBoardPills();
    renderAnatomy();
    renderPinoutTable();
    renderPalette();
    renderWireColorPicker();
    renderSelectedInspector();
    renderActiveCompControls();
    renderDiagnostics();
    renderProjectsAndTemplates();
    refreshUndoRedoButtons();
    elCodeEditor.value = proj.code || "";
    workbench?.setProject(proj, board);
    if (is3DVisible()) scene3d.syncProject(proj, board);
  }

  function switchBoard(boardId) {
    if (sim.isRunning) stopSim();
    const proj = getActiveProject();
    const board = boards[boardId] || boards.esp32;

    if (proj.isTemplate || proj.components.length === 0) {
      let target = projects.find((p) => p.isSandbox && p.boardId === boardId && p.components.length === 0);
      if (!target) {
        target = createSandboxProject(boardId, `_${Date.now().toString(36).slice(-3)}`);
        projects.unshift(target);
      }
      activeProjectId = target.id;
    } else {
      history?.pushBeforeMutation(proj);
      proj.boardId = boardId;
      proj.boardPlacement = null;
      if (proj.isSandbox) proj.name = `${board.shortName} Breadboard Lab`;
      proj.wires = [];
      normalizeProjectPlacements(proj, board);
      proj.components.forEach((c) => autoWireComponentToBoard(proj, board, c));
    }

    selectedMicroId = null;
    selectedCompId = null;
    selectedWireId = null;
    sim.resetPins(getActiveBoard());
    saveState(true);
    renderAll();
    if (is3DVisible()) scene3d.resetCamera();
    if (isBBVisible()) workbench?.fitToScreen();
  }

  function addComponent(type) {
    const proj = getActiveProject();
    const board = getActiveBoard();
    const def = compDefs[type];
    if (!def) return;

    history?.pushBeforeMutation(proj);
    const cid = `c_${Date.now().toString(36).slice(-4)}`;
    const prefCol = board.pluggable && proj.boardPlacement?.mode === "breadboard" ? 19 : 5;
    const slot = bbEngine.findAutoSlot(def, proj, board, prefCol);

    const comp = {
      id: cid,
      type,
      x: slot ? bbEngine.gridToWorld(slot.gx, slot.gy).x : 500,
      y: slot ? bbEngine.gridToWorld(slot.gx, slot.gy).y : 120,
      placement: slot
        ? { mode: "breadboard", gx: slot.gx, gy: slot.gy, rot: slot.rot, holes: slot.holes }
        : { mode: "free", rot: 0 },
      props: deepClone(def.defaultProps)
    };
    proj.components.push(comp);
    if (proj.isAutoSandbox && proj.name.endsWith("Breadboard Lab")) {
      proj.name = `${board.shortName} Custom Project`;
    }

    autoWireComponentToBoard(proj, board, comp);
    selectedCompId = cid;
    selectedWireId = null;
    if (workbench) {
      workbench.selectedCompIds = new Set([cid]);
      workbench.markJustInserted(cid);
    }

    saveState();
    renderAll();
    if (is3DVisible()) scene3d.resetCamera();
    if (elWiringStatus) {
      elWiringStatus.textContent = slot
        ? `Added ${def.name} snapped into holes [${Object.values(slot.holes).join(", ")}]`
        : `Added ${def.name}`;
    }
  }

  function removeComponent(id) {
    const proj = getActiveProject();
    history?.pushBeforeMutation(proj);
    proj.components = proj.components.filter((c) => c.id !== id);
    proj.wires = proj.wires.filter((w) => !w.from.startsWith(`${id}:`) && !w.to.startsWith(`${id}:`));
    if (selectedCompId === id) selectedCompId = null;
    workbench?.selectedCompIds.delete(id);
    saveState();
    renderAll();
    if (is3DVisible() && proj.components.length === 0) scene3d.resetCamera();
  }

  function createProjectFromTemplate(tpl) {
    if (sim.isRunning) stopSim();
    const newProj = { ...deepClone(tpl), isTemplate: true, id: `proj_${Date.now()}` };
    normalizeProjectPlacements(newProj, boards[newProj.boardId] || boards.esp32);
    projects.unshift(newProj);
    activeProjectId = newProj.id;
    selectedCompId = null;
    selectedWireId = null;
    sim.resetPins(boards[newProj.boardId]);
    saveState(true);
    renderAll();
    if (is3DVisible()) scene3d.resetCamera();
    if (isBBVisible()) workbench?.fitToScreen();
  }

  function startSim() {
    sim.unlockAudio();
    const proj = getActiveProject();
    const board = getActiveBoard();
    proj.code = elCodeEditor.value;
    saveState();
    elBtnRun.classList.add("hidden");
    elBtnStop.classList.remove("hidden");

    const issues = sim.analyzeCircuit(proj, board);
    renderDiagnostics();
    issues.forEach((i) => logSerial(`${i.level === "err" ? "STOP" : "Check wiring"}: ${i.text}`, i.level === "err" ? "err" : "warn"));

    sim.start(proj, board, {
      onLog: logSerial,
      onUpdate: updateLiveVisuals,
      onTx: () => scene3d.flashTxLed()
    }).then(() => {
      elBtnRun.classList.remove("hidden");
      elBtnStop.classList.add("hidden");
    });
  }

  function stopSim() {
    sim.stop(getActiveProject(), getActiveBoard(), updateLiveVisuals, logSerial);
    elBtnRun.classList.remove("hidden");
    elBtnStop.classList.add("hidden");
  }

  function appendChatMessage(role, content, extra = {}) {
    const bubble = document.createElement("div");
    bubble.className = `chat-bubble ${role}`;
    bubble.innerHTML = escapeHtml(content).replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

    if (extra.code) {
      const codeLabel = document.createElement("div");
      codeLabel.className = "chat-code-label";
      codeLabel.textContent = "Simulator sketch · not board-ready C++ firmware";
      bubble.appendChild(codeLabel);
      const pre = document.createElement("div");
      pre.className = "chat-code-preview";
      pre.textContent = extra.code;
      bubble.appendChild(pre);

      const actions = document.createElement("div");
      actions.className = "chat-actions";

      if (extra.autoWire) {
        const btnAuto = document.createElement("button");
        btnAuto.className = "btn btn-primary btn-xs";
        btnAuto.textContent = "⚡ Auto-Wire & Simulate";
        btnAuto.onclick = () => {
          if (sim.isRunning) stopSim();
          const proj = getActiveProject();
          history?.pushBeforeMutation(proj);
          proj.isTemplate = false;
          proj.components = deepClone(extra.autoWire.components);
          proj.wires = deepClone(extra.autoWire.wires);
          proj.code = extra.code;
          normalizeProjectPlacements(proj, getActiveBoard());
          saveState(true);
          renderAll();
          if (is3DVisible()) scene3d.resetCamera();
          if (isBBVisible()) workbench?.fitToScreen();
          startSim();
        };
        actions.appendChild(btnAuto);
      }

      const btnApply = document.createElement("button");
      btnApply.className = "btn btn-secondary btn-xs";
      btnApply.textContent = "▶ Run in Simulator";
      btnApply.onclick = () => {
        if (sim.isRunning) stopSim();
        const proj = getActiveProject();
        proj.code = extra.code;
        elCodeEditor.value = extra.code;
        saveState();
        startSim();
      };
      actions.appendChild(btnApply);
      bubble.appendChild(actions);
    }

    elChatMessages.appendChild(bubble);
    elChatMessages.scrollTop = elChatMessages.scrollHeight;
  }

  function handleChatSubmit(text) {
    const q = text.trim();
    if (!q) return;
    appendChatMessage("user", q);
    const reply = chatbot.respond(q, getActiveProject(), getActiveBoard());
    appendChatMessage("bot", reply.text, { code: reply.code, autoWire: reply.autoWire });
  }

  // --- Event Bindings ---
  document.querySelectorAll("[data-studio-tab]").forEach((t) => {
    t.onclick = () => switchStudioTab(t.dataset.studioTab);
  });
  document.querySelectorAll("[data-bottom-tab]").forEach((t) => {
    t.onclick = () => switchBottomTab(t.dataset.bottomTab);
  });

  document.getElementById("btn-toggle-drawer").onclick = (e) => {
    const drawer = document.getElementById("bottom-console-drawer");
    drawer.classList.toggle("collapsed");
    e.target.textContent = drawer.classList.contains("collapsed") ? "▴" : "▾";
  };

  document.getElementById("btn-toggle-palette").onclick = () => {
    document.getElementById("left-palette-pane")?.classList.add("open");
  };
  document.getElementById("btn-close-palette").onclick = () => {
    document.getElementById("left-palette-pane")?.classList.remove("open");
  };

  // Collapsible Left & Right Panels on Desktop
  const elLabGrid = document.getElementById("lab-grid");
  const elBtnExpandLeft = document.getElementById("btn-expand-left");
  const elBtnExpandRight = document.getElementById("btn-expand-right");
  const syncCollapsedPills = () => {
    if (!elLabGrid) return;
    elBtnExpandLeft?.classList.toggle("hidden", !elLabGrid.classList.contains("left-collapsed"));
    elBtnExpandRight?.classList.toggle("hidden", !elLabGrid.classList.contains("right-collapsed"));
    setTimeout(() => {
      if (is3DVisible()) scene3d.resize();
      if (isBBVisible()) workbench?.fitToScreen();
    }, 240);
  };
  document.getElementById("btn-collapse-left")?.addEventListener("click", () => {
    elLabGrid?.classList.add("left-collapsed");
    syncCollapsedPills();
  });
  elBtnExpandLeft?.addEventListener("click", () => {
    elLabGrid?.classList.remove("left-collapsed");
    syncCollapsedPills();
  });
  document.getElementById("btn-collapse-right")?.addEventListener("click", () => {
    elLabGrid?.classList.add("right-collapsed");
    syncCollapsedPills();
  });
  elBtnExpandRight?.addEventListener("click", () => {
    elLabGrid?.classList.remove("right-collapsed");
    syncCollapsedPills();
  });

  // One-click Focus Mode: minimizes Left Palette, Right Inspector & Bottom Console to maximize canvas
  let labFocusActive = false;
  let prevLabPanelState = { left: false, right: false, drawer: false };
  function syncFocusButtons() {
    [document.getElementById("btn-focus-lab"), document.getElementById("btn-focus-3d")].forEach((b) => {
      if (!b) return;
      b.classList.toggle("active", labFocusActive);
      b.textContent = labFocusActive ? "⛶ Exit Focus" : "⛶ Focus";
    });
  }
  function toggleLabFocusMode() {
    const drawer = document.getElementById("bottom-console-drawer");
    const toggleBtn = document.getElementById("btn-toggle-drawer");
    if (!labFocusActive) {
      prevLabPanelState = {
        left: Boolean(elLabGrid?.classList.contains("left-collapsed")),
        right: Boolean(elLabGrid?.classList.contains("right-collapsed")),
        drawer: Boolean(drawer?.classList.contains("collapsed"))
      };
      elLabGrid?.classList.add("left-collapsed", "right-collapsed");
      drawer?.classList.add("collapsed");
      if (toggleBtn) toggleBtn.textContent = "▴";
      labFocusActive = true;
    } else {
      elLabGrid?.classList.toggle("left-collapsed", prevLabPanelState.left);
      elLabGrid?.classList.toggle("right-collapsed", prevLabPanelState.right);
      drawer?.classList.toggle("collapsed", prevLabPanelState.drawer);
      if (toggleBtn) toggleBtn.textContent = prevLabPanelState.drawer ? "▴" : "▾";
      labFocusActive = false;
    }
    syncCollapsedPills();
    syncFocusButtons();
    setTimeout(() => {
      if (isBBVisible()) workbench?.fitToScreen();
      if (is3DVisible()) scene3d?.resize();
    }, 60);
  }
  document.getElementById("btn-focus-lab")?.addEventListener("click", toggleLabFocusMode);
  document.getElementById("btn-focus-3d")?.addEventListener("click", toggleLabFocusMode);

  // Save, Export, Audio Mute, Reset Circuit & Help Modal
  function triggerFileDownload(filename, content, mime = "application/json") {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 100);
  }

  document.getElementById("btn-save-circuit")?.addEventListener("click", () => {
    const proj = getActiveProject();
    if (proj) proj.code = elCodeEditor.value;
    saveState(true);
    window.CircuitPlatform?.showToast(`Saved "${proj?.name || "Circuit"}"`);
    logSerial(`Circuit "${proj?.name || "Circuit"}" saved to local workspace.`, "sys");
  });

  document.getElementById("btn-export-circuit")?.addEventListener("click", () => {
    const proj = getActiveProject();
    if (!proj) return;
    const safeName = (proj.name || "circuit").toLowerCase().replace(/[^a-z0-9]+/g, "_");
    triggerFileDownload(`${safeName}_circuit.json`, JSON.stringify(proj, null, 2), "application/json");
    triggerFileDownload(`${safeName}.ino`, proj.code || elCodeEditor.value || "", "text/plain");
    window.CircuitPlatform?.showToast(`Exported ${safeName}_circuit.json & ${safeName}.ino`);
  });

  document.getElementById("btn-toggle-audio")?.addEventListener("click", (e) => {
    sim.setMuted(!sim.muted);
    if (!sim.muted) sim.unlockAudio();
    e.currentTarget.textContent = sim.muted ? "🔇 Muted" : "🔊 Audio";
    window.CircuitPlatform?.showToast(sim.muted ? "Circuit Audio Muted" : "Circuit Audio Enabled");
  });

  document.getElementById("btn-reset-circuit")?.addEventListener("click", () => {
    if (sim.isRunning) stopSim();
    const proj = getActiveProject();
    const board = getActiveBoard();
    sim.resetPins(board);
    sim.propagateOutputs(proj, board);
    updateLiveVisuals();
    renderDiagnostics();
    logSerial("Circuit simulation & pin states reset.", "sys");
    window.CircuitPlatform?.showToast("Simulation reset");
  });

  const helpModal = document.getElementById("modal-help");
  document.getElementById("btn-help")?.addEventListener("click", () => helpModal?.classList.remove("hidden"));
  document.getElementById("btn-close-help")?.addEventListener("click", () => helpModal?.classList.add("hidden"));
  helpModal?.addEventListener("click", (e) => {
    if (e.target === helpModal) helpModal.classList.add("hidden");
  });

    elBtnModeBB.onclick = () => setViewMode("bb");
  elBtnMode3D.onclick = () => setViewMode("3d");
  elBtnModeExplore?.addEventListener("click", () => setViewMode("explore"));
  document.getElementById("btn-auto-wire-all")?.addEventListener("click", autoWireAllUnwired);

  elBtnExplode.onclick = () => {
    exploded3D = !exploded3D;
    elBtnExplode.classList.toggle("active", exploded3D);
    scene3d.setExploded(exploded3D);
  };

  if (elBtnLabels) {
    let showLabels = false;
    elBtnLabels.onclick = () => {
      showLabels = !showLabels;
      elBtnLabels.classList.toggle("active", showLabels);
      scene3d.setLabelsVisible(showLabels);
    };
  }

  if (elBtnWires) {
    elBtnWires.onclick = () => {
      showWires = !showWires;
      elBtnWires.classList.toggle("active", showWires);
      scene3d.setWiresVisible(showWires);
    };
  }

  if (elBtnFlow) {
    elBtnFlow.onclick = () => {
      showFlow = !showFlow;
      elBtnFlow.classList.toggle("active", showFlow);
      scene3d.setFlowVisible(showFlow);
    };
  }

  if (elBtnSchematic) {
    elBtnSchematic.onclick = () => {
      showSchematic = !showSchematic;
      elBtnSchematic.classList.toggle("active", showSchematic);
      elSchematicCard.classList.toggle("hidden", !showSchematic);
      renderSchematic();
    };
  }

  document.getElementById("btn-close-schematic")?.addEventListener("click", () => {
    showSchematic = false;
    elBtnSchematic?.classList.remove("active");
    elSchematicCard?.classList.add("hidden");
  });

  document.getElementById("btn-turn-left").onclick = () => scene3d.turnBy(Math.PI / 2);
  document.getElementById("btn-turn-right").onclick = () => scene3d.turnBy(-Math.PI / 2);

  document.getElementById("btn-zoom-in").onclick = () => scene3d.zoomBy(0.82);
  document.getElementById("btn-zoom-out").onclick = () => scene3d.zoomBy(1.22);
  document.getElementById("btn-reset-view").onclick = () => scene3d.resetCamera();

  // Workbench Toolbar Buttons
  elBtnUndo.onclick = () => {
    const proj = getActiveProject();
    if (history.undo(proj)) {
      saveState();
      renderAll();
    }
  };
  elBtnRedo.onclick = () => {
    const proj = getActiveProject();
    if (history.redo(proj)) {
      saveState();
      renderAll();
    }
  };
  document.getElementById("btn-wb-rotate").onclick = () => workbench.rotateSelectedOrGhost(90);
  document.getElementById("btn-wb-dup").onclick = () => workbench.duplicateSelected();
  document.getElementById("btn-wb-del").onclick = () => workbench.deleteSelected();
  document.getElementById("btn-wb-zoom-in").onclick = () => workbench.zoomBy(1.18);
  document.getElementById("btn-wb-zoom-out").onclick = () => workbench.zoomBy(0.84);
  document.getElementById("btn-wb-fit").onclick = () => workbench.fitToScreen();
  document.getElementById("btn-clear-wires").onclick = () => {
    const proj = getActiveProject();
    history?.pushBeforeMutation(proj);
    proj.wires = [];
    selectedWireId = null;
    saveState();
    renderAll();
  };

  // Keyboard shortcuts for fast Tinkercad-style workflow
  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
      e.preventDefault();
      elBtnUndo.click();
    } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) {
      e.preventDefault();
      elBtnRedo.click();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
      e.preventDefault();
      workbench.duplicateSelected();
    } else if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "r") {
      e.preventDefault();
      workbench.rotateSelectedOrGhost(e.shiftKey ? -90 : 90);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      if (selectedCompId || selectedWireId || workbench?.selectedCompIds?.size > 0) {
        e.preventDefault();
        workbench.deleteSelected();
      }
    } else if (e.key.toLowerCase() === "f" && isBBVisible()) {
      e.preventDefault();
      workbench.fitToScreen();
    } else if (e.key === "Escape") {
      workbench.pendingWireFrom = null;
      workbench.wirePreview = null;
      workbench.ghostLayer.innerHTML = "";
      workbench.hideTooltip();
      workbench.hideContextMenu();
      workbench.selectedCompIds.clear();
      selectedCompId = null;
      selectedWireId = null;
      workbench.renderScene();
      renderSelectedInspector();
    } else if (/^[1-8]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      if (WIRE_COLORS[idx]) {
        activeWireColor = WIRE_COLORS[idx];
        workbench.setWireColor(activeWireColor);
        renderWireColorPicker();
      }
    }
  });

  elCompSearch.oninput = () => {
    searchQuery = elCompSearch.value.trim().toLowerCase();
    renderPalette();
  };
  document.querySelectorAll("#cat-pills .cat-pill").forEach((pill) => {
    pill.onclick = () => {
      activeCategory = pill.dataset.cat;
      document.querySelectorAll("#cat-pills .cat-pill").forEach((p) => p.classList.toggle("active", p === pill));
      renderPalette();
    };
  });

  document.getElementById("chat-form").onsubmit = (e) => {
    e.preventDefault();
    const v = elChatInput.value;
    elChatInput.value = "";
    handleChatSubmit(v);
  };
  document.querySelectorAll(".chat-chip").forEach((chip) => {
    chip.onclick = () => handleChatSubmit(chip.dataset.prompt);
  });

  elBtnRun.onclick = startSim;
  elBtnStop.onclick = stopSim;
  elCodeEditor.oninput = () => {
    getActiveProject().code = elCodeEditor.value;
    saveState();
  };
  document.getElementById("btn-load-sample-code").onclick = () => {
    const code = generateBlinkCode(getActiveBoard());
    getActiveProject().code = code;
    elCodeEditor.value = code;
    saveState();
  };
  document.getElementById("btn-clear-serial").onclick = () => {
    elSerialOutput.innerHTML = "";
  };

  elProjectSelect.onchange = () => {
    if (sim.isRunning) stopSim();
    activeProjectId = elProjectSelect.value;
    selectedMicroId = null;
    selectedCompId = null;
    selectedWireId = null;
    sim.resetPins(getActiveBoard());
    saveState(true);
    renderAll();
    if (is3DVisible()) scene3d.resetCamera();
    if (isBBVisible()) workbench?.fitToScreen();
  };

  const modal = document.getElementById("modal-new-project");
  const newProjBoardSel = document.getElementById("new-project-board");
  getAvailableBoards().forEach((b) => {
    const opt = document.createElement("option");
    opt.value = b.id;
    opt.textContent = b.name;
    newProjBoardSel.appendChild(opt);
  });
  document.getElementById("btn-new-project").onclick = () => modal.classList.remove("hidden");
  document.getElementById("btn-close-modal").onclick = () => modal.classList.add("hidden");
  document.getElementById("btn-cancel-modal").onclick = () => modal.classList.add("hidden");
  document.getElementById("form-new-project").onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById("new-project-name").value.trim() || "New Project";
    const boardId = newProjBoardSel.value;
    const starter = document.getElementById("new-project-starter").value;
    const board = boards[boardId];
    const np = {
      id: `proj_${Date.now()}`,
      name,
      boardId,
      isSandbox: true,
      boardPos: { x: 60, y: 230 },
      components: [],
      wires: [],
      code: starter === "blink" ? generateBlinkCode(board) : `// ${name}\nasync function loop() {\n  await delay(500);\n}`
    };
    normalizeProjectPlacements(np, board);
    projects.unshift(np);
    activeProjectId = np.id;
    selectedCompId = null;
    selectedWireId = null;
    saveState(true);
    modal.classList.add("hidden");
    renderAll();
    if (is3DVisible()) scene3d.resetCamera();
    if (isBBVisible()) workbench?.fitToScreen();
    switchStudioTab("components");
  };

  document.getElementById("btn-delete-project").onclick = () => {
    if (projects.length <= 1) return alert("Keep at least one project.");
    const proj = getActiveProject();
    projects = projects.filter((p) => p.id !== proj.id);
    activeProjectId = projects[0].id;
    selectedCompId = null;
    selectedWireId = null;
    saveState(true);
    renderAll();
    if (is3DVisible()) scene3d.resetCamera();
    if (isBBVisible()) workbench?.fitToScreen();
  };

  // --- Boot Sequence ---
  loadState();
  if (window.CircuitPlatform) {
    window.CircuitPlatform.renderNav("lab");
    try {
      const pendingRaw = localStorage.getItem(window.CircuitPlatform.PENDING_CIRCUIT_KEY);
      if (pendingRaw) {
        localStorage.removeItem(window.CircuitPlatform.PENDING_CIRCUIT_KEY);
        const pending = JSON.parse(pendingRaw);
        if (pending && pending.boardId && boards[pending.boardId] && pending.boardId !== "rpi4") {
          const importedProj = {
            id: `proj_${Date.now()}`,
            name: pending.name || "Imported Lab Circuit",
            boardId: pending.boardId,
            isSandbox: false,
            boardPos: { x: 60, y: 230 },
            components: Array.isArray(pending.components) ? pending.components : [],
            wires: Array.isArray(pending.wires) ? pending.wires : [],
            code: pending.code || generateBlinkCode(boards[pending.boardId])
          };
          normalizeProjectPlacements(importedProj, boards[importedProj.boardId]);
          projects.unshift(importedProj);
          activeProjectId = importedProj.id;
          saveState(true);
          setTimeout(() => {
            window.CircuitPlatform.showToast(`Loaded "${importedProj.name}" onto Breadboard Lab`);
          }, 300);
        }
      }
    } catch (e) {
      console.warn("Pending circuit import error:", e);
    }
  }

  sim.resetPins(getActiveBoard());

  workbench.init(elStageBB, {
    onPushHistory: () => {
      history?.pushBeforeMutation(getActiveProject());
      refreshUndoRedoButtons();
    },
    onStateMutated: () => {
      saveState();
      renderAll();
    },
    onSelectionChange: (compIds, wireId) => {
      selectedCompId = compIds.length === 1 ? compIds[0] : compIds[0] || null;
      selectedWireId = wireId || null;
      if (selectedCompId || selectedWireId) switchStudioTab("components");
      renderSelectedInspector();
    },
    onLiveActuation: () => {
      updateLiveVisuals();
    },
    onStatus: (msg) => {
      if (elWiringStatus) elWiringStatus.textContent = msg;
    }
  });

  // --- Zero-Hardware Guided Tutorials & Live Multimeter Readout ---
  const elTutBar = document.getElementById("guided-tutorial-bar");
  const elBtnTut = document.getElementById("btn-guided-tutorials");
  const elProbePill = document.getElementById("wb-probe-pill");

  const GUIDED_TUTORIALS = [
    {
      id: "tut-blink",
      label: "💡 1. Safe Blink Circuit",
      desc: "Learn breadboard rows, current-limiting resistors & GPIO without owning parts.",
      steps: [
        {
          title: "1. Place an LED",
          detail: "Click LED in left library or click Quick-Place.",
          check: (p) => p.components.some((c) => c.type === "led"),
          assist: () => addComponent("led")
        },
        {
          title: "2. Add 220Ω Resistor",
          detail: "Protect LED from burning out by placing a Resistor.",
          check: (p) => p.components.some((c) => c.type === "resistor"),
          assist: () => addComponent("resistor")
        },
        {
          title: "3. Wire Power & GPIO",
          detail: "Connect MCU signal/GND or click ⚡ Auto-Wire Sensors.",
          check: (p) => (p.wires || []).length >= 2,
          assist: () => autoWireAllUnwired()
        },
        {
          title: "4. Run Virtual Sim",
          detail: "Click ▶ Start Sim to watch live electron flow & LED glow.",
          check: () => Boolean(sim?.isRunning),
          assist: () => document.getElementById("btn-run-sim")?.click()
        }
      ]
    },
    {
      id: "tut-agarbatti",
      label: "🪔 2. Agarbatti Smoke Alarm",
      desc: "Build and test a complete smoke alarm with virtual Agarbatti & buzzer audio.",
      steps: [
        {
          title: "1. Add MQ-2 & Agarbatti",
          detail: "Add MQ-2 gas sensor + Agarbatti stick (or Quick-Place starter).",
          check: (p) => p.components.some((c) => c.type === "mq2") && p.components.some((c) => c.type === "agarbatti"),
          assist: () => {
            const p = getActiveProject();
            if (!p.components.some((c) => c.type === "mq2")) addComponent("mq2");
            if (!p.components.some((c) => c.type === "agarbatti")) addComponent("agarbatti");
          }
        },
        {
          title: "2. Add Piezo Buzzer",
          detail: "Place a Piezo Buzzer so smoke plume sounds an audio tone.",
          check: (p) => p.components.some((c) => c.type === "buzzer"),
          assist: () => addComponent("buzzer")
        },
        {
          title: "3. Auto-Wire Circuit",
          detail: "Click ⚡ Auto-Wire Sensors to wire rails & GPIO pins cleanly.",
          check: (p) => (p.wires || []).length >= 4,
          assist: () => autoWireAllUnwired()
        },
        {
          title: "4. Light Agarbatti",
          detail: "Click 🪔 on Agarbatti in Inspector, then switch to 🧊 3D Circuit!",
          check: (p) => p.components.some((c) => (c.type === "agarbatti" && c.props?.lit) || (c.type === "mq2" && (c.props?.ppm || 0) >= 400)),
          assist: () => {
            const p = getActiveProject();
            const ag = p.components.find((c) => c.type === "agarbatti");
            if (ag) ag.props.lit = true;
            p.components.forEach((c) => { if (c.type === "mq2") { c.props.agarbatti = true; c.props.ppm = 820; } });
            sim.testBuzzerTone(1480, 160);
            saveState(true);
            renderAll();
          }
        }
      ]
    },
    {
      id: "tut-plant",
      label: "🪴 3. Plant + Water Jar",
      desc: "Test a capacitive soil monitor using the interactive virtual Water Jar.",
      steps: [
        {
          title: "1. Add Soil Probe",
          detail: "Place a Soil Moisture Probe from Sensors library.",
          check: (p) => p.components.some((c) => c.type === "soil"),
          assist: () => addComponent("soil")
        },
        {
          title: "2. Add I2C OLED",
          detail: "Place an I2C OLED to render soil moisture readings.",
          check: (p) => p.components.some((c) => c.type === "oled"),
          assist: () => addComponent("oled")
        },
        {
          title: "3. Wire Sensors",
          detail: "Connect 3V3, GND, SDA, SCL & AO via ⚡ Auto-Wire Sensors.",
          check: (p) => (p.wires || []).length >= 5,
          assist: () => autoWireAllUnwired()
        },
        {
          title: "4. Pour Water Jar",
          detail: "Click 🫗 Jar in the right panel & inspect the 3D glass jar fill.",
          check: (p) => p.components.some((c) => c.type === "soil" && (c.props?.moisture || 0) >= 55),
          assist: () => {
            const p = getActiveProject();
            const s = p.components.find((c) => c.type === "soil");
            if (s) s.props.moisture = 72;
            saveState(true);
            renderAll();
          }
        }
      ]
    },
    {
      id: "tut-fault",
      label: "🛡️ 4. Over-Voltage Fix",
      desc: "Practice spotting a real 5V vs 3.3V fault before it damages a real MCU.",
      steps: [
        {
          title: "1. Load Fault Demo",
          detail: "Ensure ESP32 + 5V HC-SR04/MQ-2 exist without divider.",
          check: (p) => p.boardId === "esp32" && p.components.some((c) => c.type === "ultrasonic" || c.type === "mq2"),
          assist: () => {
            const tpl = templates.find((t) => t.id === "tpl-smoke-agarbatti");
            if (tpl) createProjectFromTemplate(tpl);
          }
        },
        {
          title: "2. Check Risk Analyzer",
          detail: "View the bottom Safety & Fire Risk drawer for voltage warnings.",
          check: () => Boolean(document.getElementById("diagnostics-list")),
          assist: () => document.querySelector('[data-bottom-tab="diagnostics"]')?.click()
        },
        {
          title: "3. Keep Faults at 0",
          detail: "Verify divider resistors keep ADC voltage safely <= 3.3V.",
          check: (p, b) => {
            const d = sim.diagnoseCircuit ? sim.diagnoseCircuit(p, b) : [];
            return d.filter((x) => x.level === "err").length === 0;
          },
          assist: () => {
            const tpl = templates.find((t) => t.id === "tpl-smoke-agarbatti");
            if (tpl) createProjectFromTemplate(tpl);
          }
        }
      ]
    }
  ];

  let activeTutId = GUIDED_TUTORIALS[0].id;
  let tutOpen = false;

  function renderTutorialBar() {
    if (!elTutBar) return;
    elTutBar.classList.toggle("hidden", !tutOpen);
    elBtnTut?.classList.toggle("active", tutOpen);
    if (!tutOpen) return;

    const proj = getActiveProject();
    const board = getActiveBoard();
    const tut = GUIDED_TUTORIALS.find((t) => t.id === activeTutId) || GUIDED_TUTORIALS[0];
    const results = tut.steps.map((st) => Boolean(st.check(proj, board)));
    const firstPending = results.findIndex((done) => !done);
    const doneCount = results.filter(Boolean).length;

    elTutBar.innerHTML = `
      <div class="tut-head-row">
        <div class="tut-tabs">
          ${GUIDED_TUTORIALS.map((t) => `<button type="button" class="tut-tab ${t.id === tut.id ? "active" : ""}" data-tut-id="${t.id}">${t.label}</button>`).join("")}
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:11.5px;font-weight:700;color:var(--accent-teal);">${doneCount} / ${tut.steps.length} complete</span>
          <button type="button" id="btn-close-tut" class="btn btn-ghost btn-xs">✕ Hide</button>
        </div>
      </div>
      <div style="font-size:11.5px;color:var(--text-muted);">${tut.desc}</div>
      <div class="tut-steps-track">
        ${tut.steps.map((st, idx) => {
          const done = results[idx];
          const isCur = idx === firstPending;
          return `
            <div class="tut-step-card ${done ? "done" : ""} ${isCur ? "current" : ""}">
              <div class="tut-step-head">
                <span>${st.title}</span>
                <span class="tut-step-badge">${done ? "Done ✓" : isCur ? "Next" : "Step " + (idx + 1)}</span>
              </div>
              <div style="color:var(--text-muted);line-height:1.35;">${st.detail}</div>
              ${!done ? `<button type="button" class="btn btn-secondary btn-xs" data-tut-assist="${idx}" style="align-self:flex-start;margin-top:2px;">✨ Quick-Do Step</button>` : ""}
            </div>
          `;
        }).join("")}
      </div>
    `;

    elTutBar.querySelectorAll("[data-tut-id]").forEach((b) => {
      b.onclick = () => { activeTutId = b.dataset.tutId; renderTutorialBar(); };
    });
    document.getElementById("btn-close-tut")?.addEventListener("click", () => {
      tutOpen = false;
      renderTutorialBar();
    });
    elTutBar.querySelectorAll("[data-tut-assist]").forEach((b) => {
      b.onclick = () => {
        const idx = Number(b.dataset.tutAssist);
        tut.steps[idx]?.assist?.();
        setTimeout(renderTutorialBar, 60);
      };
    });
  }

  function updateProbeTelemetry() {
    if (!elProbePill) return;
    const proj = getActiveProject();
    const board = getActiveBoard();
    if (!proj || !board) return;
    const vRaw = String(board.voltage || "3.3V");
    const vLogic = vRaw.endsWith("V") ? vRaw : `${vRaw}V`;
    const comps = proj.components.length;
    const wires = (proj.wires || []).length;
    const ag = proj.components.find((c) => c.type === "agarbatti");
    const mq2 = proj.components.find((c) => c.type === "mq2");
    const soil = proj.components.find((c) => c.type === "soil");
    let extra = "";
    if (ag?.props?.lit) extra = ` · 🪔 Smoke ${ag.props.smokePpm || 780} ppm`;
    else if (mq2 && (mq2.props?.ppm || 0) >= 350) extra = ` · ⚠ Smoke ${mq2.props.ppm}`;
    else if (soil) extra = ` · Soil ${soil.props?.moisture ?? 28}%`;
    elProbePill.textContent = sim?.isRunning
      ? `⚡ Live Bench: ${vLogic} · ${comps} parts · ${wires} wires${extra}`
      : `⚡ Virtual Bench: ${vLogic} · ${comps} parts · ${wires} wires${extra}`;
  }

  elBtnTut?.addEventListener("click", () => {
    tutOpen = !tutOpen;
    renderTutorialBar();
  });

  elBtnRun?.addEventListener("click", () => {
    setTimeout(() => { renderTutorialBar(); updateProbeTelemetry(); }, 100);
  });
  elBtnStop?.addEventListener("click", () => {
    setTimeout(() => { renderTutorialBar(); updateProbeTelemetry(); }, 60);
  });

  const _origRenderAllForTut = renderAll;
  renderAll = function () {
    _origRenderAllForTut();
    renderTutorialBar();
    updateProbeTelemetry();
  };

  scene3d.init(elViewport3D, elHotspotLayer, {
    onSelectMicro: (id) => {
      selectedMicroId = id;
      selectedCompId = null;
      switchStudioTab("anatomy");
      renderAnatomy();
    },
    onHoverMicro: (name) => {
      if (name) {
        elHoverBadge.textContent = `🔍 ${name} — Click to inspect`;
        elHoverBadge.classList.remove("hidden");
      } else {
        elHoverBadge.classList.add("hidden");
      }
    },
    onSelectComp: (cid) => {
      selectedCompId = cid;
      selectedWireId = null;
      if (workbench) {
        workbench.selectedCompIds = new Set([cid]);
        workbench.renderScene();
      }
      switchStudioTab("components");
      renderSelectedInspector();
      scene3d?.setSelectedComp?.(cid);
    },
    onHoverComp: (name) => {
      if (name) {
        elHoverBadge.textContent = `🧩 ${name} — Click for pins & controls`;
        elHoverBadge.classList.remove("hidden");
      } else {
        elHoverBadge.classList.add("hidden");
      }
    }
  }).then(() => {
    scene3d.syncProject(getActiveProject(), getActiveBoard());
    scene3d.resetCamera();
  });

  const urlParams = new URLSearchParams(window.location.search);
  const requestedTemplateId = urlParams.get("template");
  const requestedMode = urlParams.get("mode");
  const requestedTut = urlParams.get("tutorial");
  if (requestedTut) tutOpen = true;
  const requestedTemplate = templates.find((tpl) => tpl.id === requestedTemplateId);
  if (requestedTemplate) {
    createProjectFromTemplate(requestedTemplate);
    window.history.replaceState(null, "", window.location.pathname);
  } else {
    renderAll();
  }
  const activeProjNow = getActiveProject();
  if (requestedMode === "explore") {
    setViewMode("explore");
    switchStudioTab("anatomy");
  } else if (requestedTemplate || (activeProjNow && activeProjNow.components.length > 0)) {
    setViewMode(requestedMode === "bb" ? "bb" : "3d");
    switchStudioTab("components");
  } else {
    setViewMode(requestedMode || "bb");
    switchStudioTab("components");
  }
  logSerial("Ready! Explore the board in 3D, select a labeled part to learn about it, or switch to Wiring to build a circuit. Simulation is simplified for learning.", "sys");
  appendChatMessage("bot", "Hi! I match requests to fixed circuit recipes and simulator sketches. This is a guided builder, not generative AI, and its sketches are not board-ready C++ firmware. Try *Smart Plant Watering*, *Ultrasonic Parking*, or *RFID Lock*.");
})();
