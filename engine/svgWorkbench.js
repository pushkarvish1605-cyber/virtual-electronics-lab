/**
 * Tinkercad-Style Interactive SVG Breadboard & Circuit Workbench Engine
 * Supports:
 *  - Exact 830-point 2.54mm breadboard hole interaction & net highlights
 *  - rAF-smooth drag-and-drop placement (from palette or on-canvas), ghost previews, valid/invalid hole highlights
 *  - 90° Rotation (R / Shift+R) with DIP central gap validation
 *  - Pluggable boards (ESP32, ESP8266, Pico) onto breadboard + side boards (Arduino Uno, RPi 4B)
 *  - Click or drag orthogonal jumper wires with magnetic hole/pin snapping & endpoint re-dragging
 *  - Zoom-to-cursor, background/middle-drag Pan, Touch pinch/pan, Fit-to-Screen
 *  - Selection, Shift multi-select, marquee box select, context menu, Delete, Duplicate, Undo/Redo
 *  - Realistic layered SVG hardware components & state-linked rAF sensor animations
 */
(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  function svgEl(tag, attrs = {}, parent = null) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) el.setAttribute(k, String(v));
    }
    if (parent) parent.appendChild(el);
    return el;
  }

  function svgText(text, attrs = {}, parent = null) {
    const el = svgEl("text", attrs, parent);
    el.textContent = text;
    return el;
  }

  // Compute accurate 4-band IEC resistor colors from Ohms value
  function getResistorBands(ohmsRaw) {
    const DIGIT_COLORS = [
      "#1c1917", // 0 Black
      "#78350f", // 1 Brown
      "#dc2626", // 2 Red
      "#ea580c", // 3 Orange
      "#eab308", // 4 Yellow
      "#16a34a", // 5 Green
      "#2563eb", // 6 Blue
      "#9333ea", // 7 Violet
      "#64748b", // 8 Grey
      "#f8fafc"  // 9 White
    ];
    let ohms = Math.max(1, Math.round(Number(ohmsRaw) || 220));
    let mult = 0;
    while (ohms >= 100 && mult < 7) {
      ohms = Math.round(ohms / 10);
      mult++;
    }
    if (ohms < 10) {
      ohms *= 10;
      mult = Math.max(0, mult - 1);
    }
    const d1 = Math.floor(ohms / 10) % 10;
    const d2 = ohms % 10;
    return [DIGIT_COLORS[d1], DIGIT_COLORS[d2], DIGIT_COLORS[mult] || "#78350f", "#d4af37"];
  }

  function formatOhms(ohms) {
    const v = Number(ohms) || 0;
    if (v >= 1e6) return `${+(v / 1e6).toFixed(2)} MΩ`;
    if (v >= 1e3) return `${+(v / 1e3).toFixed(2)} kΩ`;
    return `${v} Ω`;
  }

  class SvgWorkbench {
    constructor() {
      this.container = null;
      this.svg = null;
      this.worldG = null;
      this.bbLayer = null;
      this.wireLayer = null;
      this.compLayer = null;
      this.ghostLayer = null;
      this.uiLayer = null;
      this.tooltipEl = null;
      this.statusEl = null;
      this.ctxMenuEl = null;

      this.cam = { x: 40, y: 40, zoom: 0.78 };
      this.project = null;
      this.board = null;
      this.callbacks = {};

      // Selection
      this.selectedCompIds = new Set();
      this.selectedWireId = null;
      this.selectedBoard = false;

      // Active interaction mode: null | 'pan' | 'drag-comp' | 'drag-board' | 'drag-palette' | 'wire-draw' | 'wire-reend' | 'marquee'
      this.mode = null;
      this.dragState = null;
      this.wirePreview = null;
      this.pendingWireFrom = null;
      this.activeWireColor = "#eab308";

      // Cached pin & hole DOM elements for O(1) hover / pulse updates
      this.holeEls = new Map();
      this.railStripeEls = new Map();
      this.wireHitEls = [];
      this.animNodes = [];
      this._rafDirty = false;
      this._animRafId = null;
      this._pinPosCache = new Map();
    }

    init(container, callbacks = {}) {
      this.container = container;
      this.callbacks = callbacks;
      this.container.innerHTML = "";
      this.container.style.position = "relative";
      this.container.style.overflow = "hidden";
      this.container.style.userSelect = "none";
      this.container.style.touchAction = "none";

      this.svg = svgEl("svg", {
        class: "wb-svg",
        width: "100%",
        height: "100%"
      }, this.container);

      const defs = svgEl("defs", {}, this.svg);
      const gridPat = svgEl("pattern", {
        id: "wb-grid-pat",
        width: "36",
        height: "36",
        patternUnits: "userSpaceOnUse"
      }, defs);
      svgEl("path", {
        d: "M 36 0 L 0 0 0 36",
        fill: "none",
        stroke: "rgba(148, 163, 184, 0.16)",
        "stroke-width": "1"
      }, gridPat);
      svgEl("circle", { cx: "18", cy: "18", r: "0.9", fill: "rgba(148, 163, 184, 0.25)" }, gridPat);

      const dropShadow = svgEl("filter", { id: "wb-shadow", x: "-20%", y: "-20%", width: "140%", height: "140%" }, defs);
      svgEl("feDropShadow", { dx: "0", dy: "3", stdDeviation: "3.2", "flood-color": "#000000", "flood-opacity": "0.22" }, dropShadow);

      this.worldG = svgEl("g", { class: "wb-world" }, this.svg);
      svgEl("rect", { x: "-4000", y: "-4000", width: "9000", height: "9000", fill: "url(#wb-grid-pat)", class: "wb-bg-hit" }, this.worldG);

      this.bbLayer = svgEl("g", { class: "wb-breadboard-layer" }, this.worldG);
      this.boardLayer = svgEl("g", { class: "wb-mcu-layer" }, this.worldG);
      this.compLayer = svgEl("g", { class: "wb-comp-layer" }, this.worldG);
      this.wireLayer = svgEl("g", { class: "wb-wire-layer" }, this.worldG);
      this.ghostLayer = svgEl("g", { class: "wb-ghost-layer", "pointer-events": "none" }, this.worldG);
      this.uiLayer = svgEl("g", { class: "wb-ui-layer", "pointer-events": "none" }, this.worldG);

      // Hover HUD tooltip
      this.tooltipEl = document.createElement("div");
      this.tooltipEl.className = "wb-tooltip hidden";
      this.container.appendChild(this.tooltipEl);

      // Context menu
      this.ctxMenuEl = document.createElement("div");
      this.ctxMenuEl.className = "wb-context-menu hidden";
      this.container.appendChild(this.ctxMenuEl);

      this._bindEvents();
      this._startAnimLoop();
      this.applyCamera();
    }

    screenToWorld(clientX, clientY) {
      const rect = this.svg.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - this.cam.x) / this.cam.zoom,
        y: (sy - this.cam.y) / this.cam.zoom
      };
    }

    applyCamera() {
      if (!this.worldG) return;
      this.worldG.setAttribute("transform", `translate(${this.cam.x.toFixed(2)}, ${this.cam.y.toFixed(2)}) scale(${this.cam.zoom.toFixed(4)})`);
    }

    fitToScreen() {
      const rect = this.svg?.getBoundingClientRect();
      if (!rect || rect.width < 50) return;
      const bb = window.circuitBreadboard.getBoardRect();
      // Bounding box covers board beside breadboard + breadboard itself
      const minX = (this.project?.boardPos?.x ?? 90) - 40;
      const minY = Math.min(this.project?.boardPos?.y ?? 140, bb.y) - 55;
      const maxX = bb.x + bb.width + 60;
      const maxY = Math.max((this.project?.boardPos?.y ?? 140) + 380, bb.y + bb.height + 55);
      const spanW = maxX - minX;
      const spanH = maxY - minY;
      const zoom = Math.max(0.28, Math.min(1.35, Math.min(rect.width / spanW, rect.height / spanH) * 0.92));
      this.cam.zoom = zoom;
      this.cam.x = (rect.width - spanW * zoom) / 2 - minX * zoom;
      this.cam.y = (rect.height - spanH * zoom) / 2 - minY * zoom;
      this.applyCamera();
    }

    zoomBy(factor, clientX = null, clientY = null) {
      const rect = this.svg.getBoundingClientRect();
      const sx = clientX !== null ? clientX - rect.left : rect.width / 2;
      const sy = clientY !== null ? clientY - rect.top : rect.height / 2;
      const wx = (sx - this.cam.x) / this.cam.zoom;
      const wy = (sy - this.cam.y) / this.cam.zoom;
      const nextZoom = Math.max(0.24, Math.min(3.4, this.cam.zoom * factor));
      this.cam.zoom = nextZoom;
      this.cam.x = sx - wx * nextZoom;
      this.cam.y = sy - wy * nextZoom;
      this.applyCamera();
    }

    setWireColor(color) {
      this.activeWireColor = color;
    }

    markJustInserted(cid) {
      this._justInsertedId = cid;
      setTimeout(() => {
        if (this._justInsertedId === cid) this._justInsertedId = null;
      }, 260);
    }

    setProject(project, board) {
      this.project = project;
      this.board = board;
      this.renderStaticBreadboard();
      this.renderScene();
    }

    /**
     * Start dragging a new component straight from the left palette onto the breadboard!
     */
    beginPaletteDrag(type, clientX, clientY) {
      const def = window.CIRCUIT_COMPONENTS[type];
      if (!def || !this.svg) return;
      this.hideContextMenu();
      this.mode = "drag-palette";
      const wpt = this.screenToWorld(clientX, clientY);
      this.dragState = {
        type,
        def,
        rot: def.footprint?.defaultRot || 0,
        worldX: wpt.x,
        worldY: wpt.y,
        evalResult: null
      };
      this._updateGhost(wpt);
    }

    rotateSelectedOrGhost(deltaDeg = 90) {
      if (this.mode === "drag-palette" || this.mode === "drag-comp") {
        this.dragState.rot = (((this.dragState.rot || 0) + deltaDeg) % 360 + 360) % 360;
        this._updateGhost({ x: this.dragState.worldX, y: this.dragState.worldY });
        return true;
      }
      if (this.mode === "drag-board" && this.dragState) {
        this.dragState.rot = (((this.dragState.rot || 0) + deltaDeg) % 360 + 360) % 360;
        this._updateBoardGhost({ x: this.dragState.worldX, y: this.dragState.worldY });
        return true;
      }
      if (this.selectedCompIds.size === 1 && this.project) {
        const cid = [...this.selectedCompIds][0];
        const comp = this.project.components.find((c) => c.id === cid);
        if (!comp) return false;
        const def = window.CIRCUIT_COMPONENTS[comp.type];
        if (!def) return false;
        const nextRot = (((comp.placement?.rot || 0) + deltaDeg) % 360 + 360) % 360;
        if (comp.placement?.mode === "breadboard") {
          const bb = window.circuitBreadboard;
          const res = bb.evaluateComponentPlacement(def, comp.placement.gx, comp.placement.gy, nextRot, this.project, this.board, comp.id, comp.props?.span);
          if (!res.valid) {
            this._notify(`Cannot rotate here: ${res.reason}`);
            return false;
          }
          this.callbacks.onPushHistory?.();
          comp.placement = { mode: "breadboard", gx: res.gx, gy: res.gy, rot: res.rot, holes: res.holes };
        } else {
          this.callbacks.onPushHistory?.();
          comp.placement = { ...(comp.placement || { mode: "free", gx: 0, gy: 0 }), rot: nextRot };
        }
        this.callbacks.onStateMutated?.();
        return true;
      }
      return false;
    }

    deleteSelected() {
      if (!this.project) return false;
      if (this.selectedWireId) {
        this.callbacks.onPushHistory?.();
        this.project.wires = this.project.wires.filter((w) => w.id !== this.selectedWireId);
        this.selectedWireId = null;
        this.callbacks.onStateMutated?.();
        return true;
      }
      if (this.selectedCompIds.size > 0) {
        this.callbacks.onPushHistory?.();
        const delSet = new Set(this.selectedCompIds);
        this.project.components = this.project.components.filter((c) => !delSet.has(c.id));
        this.project.wires = this.project.wires.filter((w) => {
          const o1 = w.from.split(":")[0];
          const o2 = w.to.split(":")[0];
          return !delSet.has(o1) && !delSet.has(o2);
        });
        this.selectedCompIds.clear();
        this.callbacks.onSelectionChange?.([], null);
        this.callbacks.onStateMutated?.();
        return true;
      }
      return false;
    }

    duplicateSelected() {
      if (!this.project || this.selectedCompIds.size === 0) return false;
      const bb = window.circuitBreadboard;
      this.callbacks.onPushHistory?.();
      const newIds = [];
      for (const cid of this.selectedCompIds) {
        const orig = this.project.components.find((c) => c.id === cid);
        const def = orig && window.CIRCUIT_COMPONENTS[orig.type];
        if (!orig || !def) continue;
        const copyId = `c_${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 4)}`;
        let placement;
        if (orig.placement?.mode === "breadboard") {
          const slot = bb.findAutoSlot(def, this.project, this.board, (orig.placement.gx || 10) + 4)
            || bb.findAutoSlot(def, this.project, this.board, 2);
          if (slot) {
            placement = { mode: "breadboard", gx: slot.gx, gy: slot.gy, rot: orig.placement.rot || 0, holes: slot.holes };
          }
        }
        if (!placement) {
          placement = { mode: "free", rot: orig.placement?.rot || 0 };
        }
        const clone = {
          id: copyId,
          type: orig.type,
          x: (orig.x ?? 480) + 36,
          y: (orig.y ?? 120) + 36,
          placement,
          props: JSON.parse(JSON.stringify(orig.props || def.defaultProps))
        };
        this.project.components.push(clone);
        newIds.push(copyId);
      }
      if (newIds.length > 0) {
        this.selectedCompIds = new Set(newIds);
        this.callbacks.onSelectionChange?.(newIds, null);
        this.callbacks.onStateMutated?.();
        this._notify(`Duplicated ${newIds.length} component(s)`);
        return true;
      }
      return false;
    }

    /**
     * Render the physical 830-point Breadboard SVG once (only updates rail colors/hole states dynamically).
     */
    renderStaticBreadboard() {
      if (!this.bbLayer) return;
      this.bbLayer.innerHTML = "";
      this.holeEls.clear();
      this.railStripeEls.clear();

      const bb = window.circuitBreadboard;
      const P = bb.PITCH;
      const r = bb.getBoardRect();

      const g = svgEl("g", { class: "wb-bb-body" }, this.bbLayer);

      // Crisp ABS white breadboard housing (Tinkercad style)
      svgEl("rect", {
        x: r.x, y: r.y, width: r.width, height: r.height, rx: 8,
        fill: "#ffffff", stroke: "#cbd5e1", "stroke-width": 1.8,
        filter: "url(#wb-shadow)"
      }, g);
      svgEl("rect", {
        x: r.x + 6, y: r.y + 6, width: r.width - 12, height: r.height - 12, rx: 5,
        fill: "#ffffff", stroke: "#e2e8f0", "stroke-width": 1
      }, g);

      // Snap-fit notches along top & bottom edge
      [r.x + r.width * 0.28, r.x + r.width * 0.72].forEach((nx) => {
        svgEl("rect", { x: nx - 12, y: r.y - 3, width: 24, height: 6, rx: 2, fill: "#f1f5f9", stroke: "#cbd5e1", "stroke-width": 1 }, g);
        svgEl("rect", { x: nx - 12, y: r.y + r.height - 3, width: 24, height: 6, rx: 2, fill: "#f1f5f9", stroke: "#cbd5e1", "stroke-width": 1 }, g);
      });

      // Central DIP ravine trench (7.62mm gap)
      svgEl("rect", {
        x: r.x + 12, y: r.gapTopY, width: r.width - 24, height: r.gapBotY - r.gapTopY, rx: 3,
        fill: "#f1f5f9", stroke: "#e2e8f0", "stroke-width": 1
      }, g);
      svgEl("line", {
        x1: r.x + 14, y1: r.gapTopY + 3, x2: r.x + r.width - 14, y2: r.gapTopY + 3,
        stroke: "rgba(15,23,42,0.06)", "stroke-width": 2
      }, g);

      // Red & Blue power rail bus lines
      const railStripes = [
        { key: "top_plus", y: bb.originY - 11, color: "#dc2626", sym: "+", symY: bb.originY + 3 },
        { key: "top_minus", y: bb.originY + P + 11, color: "#2563eb", sym: "-", symY: bb.originY + P + 4 },
        { key: "bot_plus", y: bb.originY + 18 * P - 11, color: "#dc2626", sym: "+", symY: bb.originY + 18 * P + 3 },
        { key: "bot_minus", y: bb.originY + 19 * P + 11, color: "#2563eb", sym: "-", symY: bb.originY + 19 * P + 4 }
      ];
      railStripes.forEach((rs) => {
        const line = svgEl("line", {
          x1: bb.originX + 4, y1: rs.y,
          x2: bb.originX + (bb.COLS - 1) * P - 4, y2: rs.y,
          stroke: rs.color, "stroke-width": 2.4, "stroke-linecap": "round", opacity: 0.85
        }, g);
        this.railStripeEls.set(rs.key, line);
        svgText(rs.sym, {
          x: bb.originX - 13, y: rs.symY,
          "font-size": 12, "font-weight": 800, "font-family": "monospace",
          fill: rs.color, "text-anchor": "middle"
        }, g);
        svgText(rs.sym, {
          x: bb.originX + (bb.COLS - 1) * P + 13, y: rs.symY,
          "font-size": 12, "font-weight": 800, "font-family": "monospace",
          fill: rs.color, "text-anchor": "middle"
        }, g);
      });

      // Rail dividers between top/bottom power strips and main terminal area
      svgEl("line", { x1: r.x + 12, y1: bb.originY + 2.5 * P, x2: r.x + r.width - 12, y2: bb.originY + 2.5 * P, stroke: "#e2e8f0", "stroke-width": 1.2 }, g);
      svgEl("line", { x1: r.x + 12, y1: bb.originY + 16.5 * P, x2: r.x + r.width - 12, y2: bb.originY + 16.5 * P, stroke: "#e2e8f0", "stroke-width": 1.2 }, g);

      // Row letters (a..e, f..j) on left and right edges
      const rowLabels = [
        { lbl: "a", gy: 4 }, { lbl: "b", gy: 5 }, { lbl: "c", gy: 6 }, { lbl: "d", gy: 7 }, { lbl: "e", gy: 8 },
        { lbl: "f", gy: 11 }, { lbl: "g", gy: 12 }, { lbl: "h", gy: 13 }, { lbl: "i", gy: 14 }, { lbl: "j", gy: 15 }
      ];
      rowLabels.forEach((rl) => {
        const y = bb.originY + rl.gy * P + 3.5;
        svgText(rl.lbl, { x: bb.originX - 14, y, "font-size": 9.5, "font-weight": 700, "font-family": "monospace", fill: "#64748b", "text-anchor": "middle" }, g);
        svgText(rl.lbl, { x: bb.originX + (bb.COLS - 1) * P + 14, y, "font-size": 9.5, "font-weight": 700, "font-family": "monospace", fill: "#64748b", "text-anchor": "middle" }, g);
      });

      // Column numbers (1, 5, 10 ... 60, 63)
      for (let c = 1; c <= bb.COLS; c++) {
        if (c === 1 || c % 5 === 0 || c === bb.COLS) {
          const x = bb.originX + (c - 1) * P;
          svgText(String(c), { x, y: bb.originY + 3.35 * P, "font-size": 8.5, "font-weight": 700, "font-family": "monospace", fill: "#64748b", "text-anchor": "middle" }, g);
          svgText(String(c), { x, y: bb.originY + 16.1 * P, "font-size": 8.5, "font-weight": 700, "font-family": "monospace", fill: "#64748b", "text-anchor": "middle" }, g);
        }
      }

      // Render all 830 individual holes with metallic spring clip center
      const holeLayer = svgEl("g", { class: "wb-holes" }, this.bbLayer);
      for (const h of bb.holes) {
        const hg = svgEl("g", { class: "wb-hole-wrap", "data-ep": h.ep, transform: `translate(${h.x},${h.y})` }, holeLayer);
        // Chamfer recess
        svgEl("rect", { x: -4.8, y: -4.8, width: 9.6, height: 9.6, rx: 1.5, fill: "#e2e8f0" }, hg);
        // Dark socket cavity
        svgEl("rect", { x: -3.5, y: -3.5, width: 7, height: 7, rx: 1.0, fill: "#1e293b", class: "wb-hole-core" }, hg);
        // Subtle metallic spring glint
        svgEl("rect", { x: -1.6, y: -1.6, width: 3.2, height: 1.1, fill: "rgba(203, 213, 225, 0.35)", "pointer-events": "none" }, hg);
        // Connection/Hover ring (hidden until occupied or hovered)
        const ring = svgEl("circle", { cx: 0, cy: 0, r: 6.2, fill: "none", stroke: "transparent", "stroke-width": 2, class: "wb-hole-ring", "pointer-events": "none" }, hg);
        // Transparent click/drag hit circle
        svgEl("circle", { cx: 0, cy: 0, r: 7.5, fill: "transparent", class: "wb-hole-hit", "data-ep": h.ep }, hg);
        this.holeEls.set(h.id, { group: hg, ring });
      }
    }

    /**
     * Refresh scene entities (board, components, orthogonal wires, live hole/rail states).
     */
    renderScene() {
      if (!this.project || !this.board || !this.worldG) return;
      this._pinPosCache.clear();
      this.animNodes = [];

      // Populate live pin endpoint position map
      const bb = window.circuitBreadboard;
      this.renderBoardNode();
      this.renderComponents();
      this.renderWires();
      this.updateLiveStates();
    }

    _getEndpointWorldPos(ep) {
      if (this._pinPosCache.has(ep)) return this._pinPosCache.get(ep);
      if (ep.startsWith("bb:")) {
        const h = window.circuitBreadboard.getHole(ep);
        if (h) return { x: h.x, y: h.y };
      }
      return null;
    }

    /**
     * Render either a pluggable MCU board (ESP32, ESP8266, Pico) onto breadboard holes or off-board beside it,
     * OR Uno / RPi 4B beside the breadboard with 2.54mm grid pin headers.
     */
    renderBoardNode() {
      this.boardLayer.innerHTML = "";
      const proj = this.project;
      const board = this.board;
      const bb = window.circuitBreadboard;
      const P = bb.PITCH;

      const leftPins = board.pins.filter((p) => p.side === "left");
      const rightPins = board.pins.filter((p) => p.side === "right");
      const maxRows = Math.max(leftPins.length, rightPins.length);

      let originX, originY, rot = 0, seatedOnBb = false;
      let pinPositions = [];

      if (board.pluggable && proj.boardPlacement?.mode === "breadboard") {
        const bp = proj.boardPlacement;
        const res = bb.evaluateBoardPlacement(board, bp.gx, bp.gy, bp.rot || 0, proj);
        rot = res.rot;
        seatedOnBb = true;
        pinPositions = res.pinTargets.map((t) => {
          const pinObj = board.pins.find((p) => p.id === t.pinId);
          return { ...pinObj, x: t.x, y: t.y, hole: t.hole };
        });
        const firstLeft = pinPositions.find((p) => p.id === leftPins[0]?.id);
        originX = firstLeft ? firstLeft.x : (proj.boardPos?.x ?? 120);
        originY = firstLeft ? firstLeft.y : (proj.boardPos?.y ?? 200);
      } else {
        originX = proj.boardPos?.x ?? 90;
        originY = proj.boardPos?.y ?? 230;
        if (board.pluggable) {
          const spanPx = (board.breadboardSpanRows || 9) * P;
          leftPins.forEach((pin, i) => {
            pinPositions.push({ ...pin, x: originX + i * P, y: originY });
          });
          rightPins.forEach((pin, i) => {
            pinPositions.push({ ...pin, x: originX + i * P, y: originY + spanPx });
          });
        } else {
          // Arduino Uno or RPi 4B oriented cleanly beside breadboard with 2.54mm pin spacing
          const rowGap = board.id === "rpi4" ? 18 : 196;
          if (board.id === "rpi4") {
            leftPins.forEach((pin, i) => pinPositions.push({ ...pin, x: originX + 54 + i * P * 0.85, y: originY + 26 }));
            rightPins.forEach((pin, i) => pinPositions.push({ ...pin, x: originX + 54 + i * P * 0.85, y: originY + 11 }));
          } else {
            // Arduino Uno top digital pins (D13..D2), bottom power/analog pins
            rightPins.forEach((pin, i) => pinPositions.push({ ...pin, x: originX + 95 + i * P, y: originY + 16 }));
            leftPins.forEach((pin, i) => pinPositions.push({ ...pin, x: originX + 112 + i * P, y: originY + rowGap }));
          }
        }
      }

      // Register board pin world coordinates for wiring
      pinPositions.forEach((p) => {
        this._pinPosCache.set(`board:${p.id}`, { x: p.x, y: p.y, pin: p });
      });

      const bgGroup = svgEl("g", {
        class: `wb-board-group ${this.selectedBoard ? "selected" : ""}`,
        "data-board": board.id
      }, this.boardLayer);

      if (board.pluggable) {
        const span = board.breadboardSpanRows || 9;
        const first = pinPositions[0] || { x: originX, y: originY };
        const boardGroup = svgEl("g", {
          transform: `translate(${first.x}, ${first.y}) rotate(${rot})`
        }, bgGroup);

        const bw = (maxRows - 1) * P + 54;
        const bh = span * P + 24;
        const bx = -36;
        const by = -12;

        // PCB silhouette
        svgEl("rect", {
          x: bx, y: by, width: bw, height: bh, rx: 6,
          fill: board.pcbColor || "#141a24", stroke: "#475569", "stroke-width": 1.6,
          filter: "url(#wb-shadow)", class: "wb-board-drag"
        }, boardGroup);

        if (board.id === "esp32" || board.id === "esp8266") {
          // Gold meander antenna on left end
          svgEl("rect", { x: bx + 4, y: by + 28, width: 22, height: bh - 56, rx: 2, fill: "#0f172a" }, boardGroup);
          svgEl("path", {
            d: `M${bx + 8} ${by + 36} h14 v10 h-14 v10 h14 v10 h-14 v10 h14`,
            fill: "none", stroke: "#eab308", "stroke-width": 2.2
          }, boardGroup);
          // Brushed nickel RF shield
          svgEl("rect", {
            x: bx + 32, y: by + 24, width: 78, height: bh - 48, rx: 4,
            fill: "#cbd5e1", stroke: "#64748b", "stroke-width": 1.4
          }, boardGroup);
          svgText(board.id === "esp32" ? "ESP-WROOM-32" : "ESP-12E", {
            x: bx + 71, y: by + bh / 2 + 3, "font-size": 8.5, "font-weight": 800,
            "font-family": "monospace", fill: "#334155", "text-anchor": "middle"
          }, boardGroup);
          // Micro-USB port on right end
          svgEl("rect", {
            x: bx + bw - 22, y: by + bh / 2 - 17, width: 24, height: 34, rx: 2,
            fill: "#e2e8f0", stroke: "#475569", "stroke-width": 1.3
          }, boardGroup);
          // CP2102 IC & Regulator & Buttons
          svgEl("rect", { x: bx + bw - 56, y: by + bh / 2 - 12, width: 20, height: 24, rx: 2, fill: "#1e293b", stroke: "#475569" }, boardGroup);
          svgEl("rect", { x: bx + 122, y: by + 28, width: 24, height: 16, rx: 2, fill: "#1e293b", stroke: "#64748b" }, boardGroup);
          svgEl("rect", { x: bx + bw - 52, y: by + 22, width: 12, height: 12, rx: 2, fill: "#e2e8f0" }, boardGroup);
          svgEl("rect", { x: bx + bw - 52, y: by + bh - 34, width: 12, height: 12, rx: 2, fill: "#e2e8f0" }, boardGroup);
          // Silkscreen name
          svgText(board.shortName, {
            x: bx + bw - 74, y: by + bh - 24, "font-size": 8, "font-weight": 700,
            "font-family": "monospace", fill: "#94a3b8"
          }, boardGroup);
          // Onboard User LED & Power LED
          svgEl("circle", { cx: bx + 132, cy: by + bh - 30, r: 3.4, fill: "#ef4444", class: "wb-board-pwr-led" }, boardGroup);
          const uLed = svgEl("circle", { cx: bx + 118, cy: by + bh - 30, r: 3.8, fill: "#1e293b", stroke: "#38bdf8", "stroke-width": 0.8, class: "wb-board-user-led" }, boardGroup);
          this.animNodes.push({ kind: "board_led", el: uLed, pin: board.defaultLedPin, color: "#38bdf8" });
        } else {
          // Raspberry Pi Pico RP2040
          svgEl("rect", {
            x: bx + bw - 22, y: by + bh / 2 - 16, width: 24, height: 32, rx: 2,
            fill: "#e2e8f0", stroke: "#475569", "stroke-width": 1.3
          }, boardGroup);
          svgEl("rect", {
            x: bx + bw / 2 - 22, y: by + bh / 2 - 22, width: 44, height: 44, rx: 3,
            fill: "#111827", stroke: "#64748b", "stroke-width": 1.2
          }, boardGroup);
          svgText("RP2040", {
            x: bx + bw / 2, y: by + bh / 2 + 3, "font-size": 8, "font-weight": 800,
            "font-family": "monospace", fill: "#e2e8f0", "text-anchor": "middle"
          }, boardGroup);
          // White BOOTSEL button
          svgEl("rect", { x: bx + bw - 62, y: by + 26, width: 16, height: 14, rx: 2, fill: "#f8fafc", stroke: "#64748b" }, boardGroup);
          svgText("BOOTSEL", { x: bx + bw - 54, y: by + 50, "font-size": 6.5, fill: "#cbd5e1", "text-anchor": "middle", "font-family": "monospace" }, boardGroup);
          const uLed = svgEl("circle", { cx: bx + bw - 34, cy: by + 24, r: 3.8, fill: "#14532d", stroke: "#22c55e", "stroke-width": 0.8 }, boardGroup);
          this.animNodes.push({ kind: "board_led", el: uLed, pin: board.defaultLedPin, color: "#22c55e" });
        }
      } else if (board.id === "arduino_uno") {
        const bw = 344;
        const bh = 216;
        const bg = svgEl("g", { transform: `translate(${originX},${originY})` }, bgGroup);
        svgEl("rect", { x: 0, y: 0, width: bw, height: bh, rx: 8, fill: "#0c5a78", stroke: "#073b4f", "stroke-width": 2, filter: "url(#wb-shadow)", class: "wb-board-drag" }, bg);
        // USB Type-B & Barrel Jack on left
        svgEl("rect", { x: -12, y: 26, width: 52, height: 42, rx: 2, fill: "#cbd5e1", stroke: "#475569", "stroke-width": 1.4 }, bg);
        svgEl("rect", { x: -10, y: 144, width: 54, height: 36, rx: 3, fill: "#18181b", stroke: "#3f3f46", "stroke-width": 1.4 }, bg);
        // Reset Button
        svgEl("rect", { x: 14, y: 12, width: 16, height: 16, rx: 2, fill: "#e2e8f0", stroke: "#475569" }, bg);
        svgEl("circle", { cx: 22, cy: 20, r: 4.5, fill: "#dc2626" }, bg);
        // ATmega328P DIP-28 socketed IC
        svgEl("rect", { x: 142, y: 118, width: 146, height: 36, rx: 3, fill: "#1c2026", stroke: "#334155", "stroke-width": 1.4 }, bg);
        svgText("ATmega328P-PU", { x: 215, y: 139, "font-size": 10, "font-weight": 700, "font-family": "monospace", fill: "#cbd5e1", "text-anchor": "middle" }, bg);
        // 16MHz Crystal & Filter Caps
        svgEl("rect", { x: 88, y: 82, width: 32, height: 14, rx: 7, fill: "#e2e8f0", stroke: "#64748b" }, bg);
        svgEl("circle", { cx: 66, cy: 132, r: 12, fill: "#d4d4d8", stroke: "#52525b", "stroke-width": 1.4 }, bg);
        svgEl("circle", { cx: 96, cy: 132, r: 12, fill: "#d4d4d8", stroke: "#52525b", "stroke-width": 1.4 }, bg);
        // UNO Silkscreen
        svgText("ARDUINO UNO R3", { x: 185, y: 78, "font-size": 14, "font-weight": 800, fill: "#f8fafc", "font-family": "sans-serif" }, bg);
        // Female header plastic strips
        svgEl("rect", { x: 86, y: 7, width: 226, height: 18, rx: 2, fill: "#1c1917" }, bg);
        svgEl("rect", { x: 103, y: 187, width: 208, height: 18, rx: 2, fill: "#1c1917" }, bg);
        // Power & Pin 13 L LED
        svgEl("circle", { cx: 298, cy: 52, r: 4, fill: "#22c55e" }, bg);
        const uLed = svgEl("circle", { cx: 145, cy: 52, r: 4.5, fill: "#451a03", stroke: "#f59e0b", "stroke-width": 0.9 }, bg);
        this.animNodes.push({ kind: "board_led", el: uLed, pin: 13, color: "#f59e0b" });
      } else {
        // Raspberry Pi 4B
        const bw = 390;
        const bh = 230;
        const bg = svgEl("g", { transform: `translate(${originX},${originY})` }, bgGroup);
        svgEl("rect", { x: 0, y: 0, width: bw, height: bh, rx: 8, fill: "#0f7b3e", stroke: "#064e26", "stroke-width": 2, filter: "url(#wb-shadow)", class: "wb-board-drag" }, bg);
        // 40-pin black shroud
        svgEl("rect", { x: 46, y: 5, width: 312, height: 28, rx: 2, fill: "#1c1917" }, bg);
        // Broadcom BCM2711 IHS & RAM
        svgEl("rect", { x: 122, y: 84, width: 64, height: 64, rx: 4, fill: "#d1d5db", stroke: "#64748b", "stroke-width": 1.5 }, bg);
        svgText("BCM2711", { x: 154, y: 119, "font-size": 8.5, "font-weight": 800, "font-family": "monospace", fill: "#1e293b", "text-anchor": "middle" }, bg);
        svgEl("rect", { x: 200, y: 92, width: 42, height: 50, rx: 3, fill: "#1c2026" }, bg);
        // Ethernet & USB 3.0 cages
        svgEl("rect", { x: 336, y: 38, width: 62, height: 54, rx: 2, fill: "#cbd5e1", stroke: "#475569", "stroke-width": 1.3 }, bg);
        svgEl("rect", { x: 338, y: 102, width: 60, height: 48, rx: 2, fill: "#2563eb", stroke: "#1d4ed8", "stroke-width": 1.3 }, bg);
        svgEl("rect", { x: 338, y: 158, width: 60, height: 48, rx: 2, fill: "#cbd5e1", stroke: "#475569", "stroke-width": 1.3 }, bg);
        svgText("Raspberry Pi 4B", { x: 116, y: 174, "font-size": 12, "font-weight": 800, fill: "#f8fafc" }, bg);
        const uLed = svgEl("circle", { cx: 28, cy: 202, r: 4, fill: "#22c55e" }, bg);
        this.animNodes.push({ kind: "board_led", el: uLed, pin: 17, color: "#22c55e" });
      }

      // Draw interactive pin sockets/tips + crisp always-visible pin labels for ALL board pins
      pinPositions.forEach((p) => {
        const ep = `board:${p.id}`;
        const col = p.type === "pwr" ? "#ef4444" : p.type === "gnd" ? "#1c1917" : "#eab308";
        const pg = svgEl("g", {
          class: `wb-pin-wrap ${this.pendingWireFrom === ep ? "wire-src" : ""}`,
          "data-ep": ep,
          "data-pin-label": `${p.label}${p.hole ? ` · bb:${p.hole.id}` : ""}`,
          transform: `translate(${p.x},${p.y})`
        }, bgGroup);
        svgEl("circle", { cx: 0, cy: 0, r: 4.3, fill: col, stroke: "#ffffff", "stroke-width": 1.2 }, pg);

        // Readable silkscreen pin name tag right next to pin so manual breadboard wiring is effortless
        const isTop = p.side === "left" ? (board.id !== "arduino_uno") : (board.id === "arduino_uno");
        const lblOffset = seatedOnBb ? (p.side === "left" ? 13 : -13) : (isTop ? 13 : -13);
        const tag = svgText(p.id.replace(/GND\d/, "GND"), {
          x: 0, y: lblOffset,
          "font-size": 6.4, "font-weight": 800, "font-family": "monospace",
          fill: seatedOnBb ? "#e2e8f0" : "#f8fafc",
          "text-anchor": "middle", "pointer-events": "none"
        }, pg);
        if (board.id === "rpi4") tag.setAttribute("font-size", "5.2");

        svgEl("circle", { cx: 0, cy: 0, r: 7.5, fill: "transparent", class: "wb-pin-hit", "data-ep": ep, "data-pin-label": `${p.label}${p.hole ? ` · bb:${p.hole.id}` : ""}` }, pg);
      });
    }

    /**
     * Render all placed electronic components with realistic layered physical hardware graphics.
     */
    renderComponents() {
      this.compLayer.innerHTML = "";
      const bb = window.circuitBreadboard;
      const P = bb.PITCH;

      for (const comp of this.project.components) {
        const def = window.CIRCUIT_COMPONENTS[comp.type];
        if (!def) continue;

        const rot = comp.placement?.rot || 0;
        let anchorX = comp.x ?? 480;
        let anchorY = comp.y ?? 120;
        let pinWorlds = [];

        if (comp.placement?.mode === "breadboard" && comp.placement.holes) {
          const evalRes = bb.evaluateComponentPlacement(def, comp.placement.gx, comp.placement.gy, rot, this.project, this.board, comp.id, comp.props?.span);
          const p0 = evalRes.pinTargets[0];
          if (p0) {
            anchorX = p0.x;
            anchorY = p0.y;
          }
          pinWorlds = evalRes.pinTargets.map((t) => ({
            id: t.pinId,
            label: t.label,
            x: t.x,
            y: t.y,
            hole: t.hole
          }));
        } else {
          // Off-breadboard fallback positioning
          def.pins.forEach((p, idx) => {
            const off = bb.rotateOffset(p.dx ?? idx, p.dy ?? 0, rot);
            pinWorlds.push({
              id: p.id,
              label: p.label,
              x: anchorX + off.dx * P,
              y: anchorY + off.dy * P,
              hole: null
            });
          });
        }

        // Cache exact pin world coords
        pinWorlds.forEach((pw) => {
          this._pinPosCache.set(`${comp.id}:${pw.id}`, { x: pw.x, y: pw.y, label: pw.label, compId: comp.id });
        });

        const isNew = this._justInsertedId === comp.id;
        const cg = svgEl("g", {
          class: `wb-comp-group ${this.selectedCompIds.has(comp.id) ? "selected" : ""}`,
          "data-comp-id": comp.id,
          transform: `translate(${anchorX},${anchorY})`
        }, this.compLayer);

        // Selection halo
        if (this.selectedCompIds.has(comp.id)) {
          svgEl("circle", { cx: 0, cy: 0, r: 10, fill: "rgba(2, 132, 199, 0.14)", stroke: "#0284c7", "stroke-width": 1.5, "stroke-dasharray": "3 2", class: "wb-select-ring" }, cg);
        }

        // Rotated hardware art container around local (0,0) = Pin 0
        const art = svgEl("g", { transform: `rotate(${rot})`, class: `wb-comp-art ${isNew ? "wb-just-inserted" : ""}` }, cg);
        this._drawComponentArtwork(art, comp, def, P, false);

        // Interactive pin overlays in world offsets relative to component anchor
        pinWorlds.forEach((pw) => {
          const ep = `${comp.id}:${pw.id}`;
          const rx = pw.x - anchorX;
          const ry = pw.y - anchorY;
          const isConnected = Boolean(pw.hole) || this.project.wires.some((w) => w.from === ep || w.to === ep);
          const pg = svgEl("g", {
            class: `wb-comp-pin ${isConnected ? "connected" : "unconnected"} ${this.pendingWireFrom === ep ? "wire-src" : ""}`,
            transform: `translate(${rx},${ry})`,
            "data-ep": ep,
            "data-pin-label": `${def.name} · ${pw.label}${pw.hole ? ` (${pw.hole.id})` : ""}`
          }, cg);
          svgEl("circle", {
            cx: 0, cy: 0, r: 3.1,
            fill: isConnected ? "#eab308" : "#cbd5e1",
            stroke: "#1c1917", "stroke-width": 0.9
          }, pg);
          // Crisp readable pin tag (VCC, DATA, GND, TRIG, ECHO, +, -) right below each pin
          if (!["resistor", "capacitor"].includes(comp.type)) {
            const shortPin = pw.label.split(" ")[0].replace("AN(+)", "+").replace("CAT(-)", "−").replace("SIG(+)", "+").replace("GND(-)", "−").slice(0, 5);
            svgText(shortPin, {
              x: 0, y: 11,
              "font-size": 6.0, "font-weight": 800, "font-family": "monospace",
              fill: "#334155", "text-anchor": "middle", "pointer-events": "none"
            }, pg);
          }
          svgEl("circle", {
            cx: 0, cy: 0, r: 7.2, fill: "transparent",
            class: "wb-pin-hit",
            "data-ep": ep,
            "data-pin-label": `${def.name} · ${pw.label}${pw.hole ? ` (${pw.hole.id})` : ""}`
          }, pg);
        });
      }
    }

    /**
     * Draw physical Tinkercad-grade layered SVG graphics for every electronic component.
     * Local (0,0) is Pin 0; units match 2.54mm grid (`P = 18`).
     */
    _drawComponentArtwork(g, comp, def, P, isGhost = false) {
      const p = comp.props || def.defaultProps || {};

      // Draw metallic leads first underneath body
      def.pins.forEach((pin, idx) => {
        let px = (pin.dx ?? idx) * P;
        const py = (pin.dy ?? 0) * P;
        if (def.type === "resistor" && idx === 1 && p.span) px = p.span * P;
        svgEl("circle", { cx: px, cy: py, r: 2.3, fill: "#cbd5e1", stroke: "#475569", "stroke-width": 0.7 }, g);
      });

      if (comp.type === "resistor") {
        const spanPx = (p.span || 3) * P;
        const bands = getResistorBands(p.ohms || 220);
        svgEl("line", { x1: 0, y1: 0, x2: spanPx, y2: 0, stroke: "#94a3b8", "stroke-width": 2.4, "stroke-linecap": "round" }, g);
        const bw = 28;
        const bx = spanPx / 2 - bw / 2;
        svgEl("rect", { x: bx, y: -5.5, width: bw, height: 11, rx: 4, fill: "#e6ccb2", stroke: "#b08968", "stroke-width": 1.1 }, g);
        [0, 1, 2, 3].forEach((bi) => {
          const rx = bx + 5 + bi * (bi === 3 ? 6 : 5);
          svgEl("rect", { x: rx, y: -5.2, width: 3.2, height: 10.4, fill: bands[bi] }, g);
        });
        svgEl("rect", { x: bx + 2, y: -4.2, width: bw - 4, height: 2.2, rx: 1, fill: "rgba(255,255,255,0.35)" }, g);
        if (!isGhost) {
          svgText(formatOhms(p.ohms || 220), { x: spanPx / 2, y: -9, "font-size": 8, "font-weight": 700, "font-family": "monospace", fill: "#57534e", "text-anchor": "middle" }, g);
        }

      } else if (comp.type === "capacitor") {
        const spanPx = 2 * P;
        svgEl("line", { x1: 0, y1: 0, x2: spanPx, y2: 0, stroke: "#94a3b8", "stroke-width": 2.2 }, g);
        if ((p.kind || "electrolytic") === "ceramic") {
          svgEl("ellipse", { cx: spanPx / 2, cy: -14, rx: 9, ry: 10, fill: "#d97706", stroke: "#92400e", "stroke-width": 1.1 }, g);
          svgText("104", { x: spanPx / 2, y: -12, "font-size": 7, "font-weight": 700, fill: "#1c1917", "text-anchor": "middle" }, g);
        } else {
          svgEl("rect", { x: spanPx / 2 - 11, y: -26, width: 22, height: 24, rx: 4, fill: "#1e3a8a", stroke: "#0f172a", "stroke-width": 1.1 }, g);
          svgEl("rect", { x: spanPx / 2 + 4, y: -25.5, width: 6, height: 23, rx: 1.5, fill: "#cbd5e1" }, g);
          svgText("−", { x: spanPx / 2 + 7, y: -12, "font-size": 10, "font-weight": 900, fill: "#1e293b", "text-anchor": "middle" }, g);
          svgText(`${p.uF || 100}µF`, { x: spanPx / 2 - 3, y: -12, "font-size": 6.5, "font-weight": 700, fill: "#f8fafc", "text-anchor": "middle" }, g);
        }

      } else if (comp.type === "transistor") {
        // E(0), B(P), C(2P) into TO-92 black epoxy body
        svgEl("path", { d: `M 0 0 L 0 -10 L 6 -16 M ${P} 0 L ${P} -16 M ${2 * P} 0 L ${2 * P} -10 L ${2 * P - 6} -16`, fill: "none", stroke: "#94a3b8", "stroke-width": 2 }, g);
        svgEl("path", { d: `M ${P - 13} -14 A 13 12 0 0 1 ${P + 13} -14 L ${P + 13} -26 L ${P - 13} -26 Z`, fill: "#1c1917", stroke: "#3f3f46", "stroke-width": 1.1 }, g);
        svgText("2N2222", { x: P, y: -19, "font-size": 6.2, "font-weight": 700, "font-family": "monospace", fill: "#cbd5e1", "text-anchor": "middle" }, g);
        svgText("E   B   C", { x: P, y: -6, "font-size": 6.2, "font-weight": 700, "font-family": "monospace", fill: "#57534e", "text-anchor": "middle" }, g);

      } else if (comp.type === "led") {
        const col = p.color || "#dc2626";
        const bright = (p.brightness || 0) / 255;
        // Leads: longer anode at 0, shorter cathode at P
        svgEl("path", { d: `M 0 0 L 2 -14 M ${P} 0 L ${P - 2} -14`, stroke: "#94a3b8", "stroke-width": 2.1, fill: "none" }, g);
        // Epoxy rim + dome above center
        const cx = P / 2;
        const cy = -24;
        svgEl("circle", { cx, cy, r: 11.5, fill: col, opacity: 0.28 + bright * 0.72, stroke: "#1c1917", "stroke-width": 1.1 }, g);
        svgEl("circle", { cx, cy, r: 8.5, fill: col, opacity: 0.45 + bright * 0.55 }, g);
        // Internal anvil & die silhouette for physical realism
        svgEl("rect", { x: cx - 4.5, y: cy - 3, width: 3.5, height: 6, fill: "#94a3b8", opacity: 0.6 }, g);
        svgEl("rect", { x: cx + 1, y: cy - 3, width: 3.5, height: 6, fill: "#94a3b8", opacity: 0.6 }, g);
        if (bright > 0.05) {
          svgEl("circle", { cx, cy, r: 15, fill: col, opacity: bright * 0.25, "pointer-events": "none" }, g);
        }
        // Highlight crescent
        svgEl("path", { d: `M ${cx - 5} ${cy - 4} A 6 6 0 0 1 ${cx + 2} ${cy - 7}`, fill: "none", stroke: "rgba(255,255,255,0.65)", "stroke-width": 1.6, "stroke-linecap": "round" }, g);
        if (p.overCurrent) {
          svgText("! No R", { x: cx, y: cy - 15, "font-size": 7.5, "font-weight": 800, fill: "#dc2626", "text-anchor": "middle" }, g);
        }

      } else if (comp.type === "rgb_led") {
        const cx = 1.5 * P;
        const cy = -24;
        [0, 1, 2, 3].forEach((i) => svgEl("line", { x1: i * P, y1: 0, x2: cx + (i - 1.5) * 4, y2: -13, stroke: "#94a3b8", "stroke-width": 1.8 }, g));
        const hasCol = p.r > 0 || p.g > 0 || p.b > 0;
        const fillCol = hasCol ? `rgb(${p.r || 0},${p.g || 0},${p.b || 0})` : "#f1f5f9";
        svgEl("circle", { cx, cy, r: 12, fill: fillCol, opacity: hasCol ? 0.92 : 0.72, stroke: "#334155", "stroke-width": 1.2 }, g);

      } else if (comp.type === "button") {
        // 4-pin DIP tactile switch bridging dy=0 to dy=3P (3*18 = 54)
        const w = 2 * P;
        const h = 3 * P;
        // Metal bracket base centered over DIP ravine
        svgEl("rect", { x: -4, y: h / 2 - 17, width: w + 8, height: 34, rx: 4, fill: "#d4d4d8", stroke: "#52525b", "stroke-width": 1.4, filter: "url(#wb-shadow)" }, g);
        // 4 corner brass rivets
        [[-1, h / 2 - 14], [w + 1, h / 2 - 14], [-1, h / 2 + 14], [w + 1, h / 2 + 14]].forEach(([rx, ry]) => {
          svgEl("circle", { cx: rx, cy: ry, r: 2.2, fill: "#71717a" }, g);
        });
        // Tactile plunger (interactive press target)
        const plunger = svgEl("circle", {
          cx: w / 2, cy: h / 2 + (p.pressed ? 1.5 : 0),
          r: p.pressed ? 10 : 11,
          fill: p.pressed ? "#be123c" : "#1c1917",
          stroke: "#52525b", "stroke-width": 1.4,
          class: "wb-interactive-control",
          "data-action": "button-press",
          "data-comp-id": comp.id
        }, g);
        if (p.pressed) plunger.setAttribute("opacity", "0.9");

      } else if (comp.type === "switch") {
        const w = 2 * P;
        svgEl("rect", { x: -5, y: -16, width: w + 10, height: 18, rx: 3, fill: "#334155", stroke: "#1c1917", "stroke-width": 1.2 }, g);
        svgEl("rect", {
          x: p.on ? w - 6 : -1, y: -14, width: 12, height: 14, rx: 2,
          fill: p.on ? "#22c55e" : "#94a3b8", stroke: "#0f172a",
          class: "wb-interactive-control", "data-action": "switch-toggle", "data-comp-id": comp.id
        }, g);

      } else if (comp.type === "pot") {
        const cx = P;
        const cy = -24;
        [0, 1, 2].forEach((i) => svgEl("line", { x1: i * P, y1: 0, x2: i * P, y2: -10, stroke: "#94a3b8", "stroke-width": 2 }, g));
        svgEl("rect", { x: cx - 20, y: cy - 18, width: 40, height: 34, rx: 6, fill: "#1e3a8a", stroke: "#0f172a", "stroke-width": 1.3 }, g);
        svgEl("circle", { cx, cy, r: 14, fill: "#e2e8f0", stroke: "#475569", "stroke-width": 1.2 }, g);
        const angle = ((p.value ?? 50) / 100) * 270 - 135;
        const knob = svgEl("g", {
          transform: `translate(${cx},${cy}) rotate(${angle})`,
          class: "wb-interactive-control", "data-action": "pot-click", "data-comp-id": comp.id
        }, g);
        svgEl("circle", { cx: 0, cy: 0, r: 10, fill: "#1c1917" }, knob);
        svgEl("line", { x1: 0, y1: 0, x2: 0, y2: -9, stroke: "#f8fafc", "stroke-width": 2.4, "stroke-linecap": "round" }, knob);
        if (!isGhost) {
          svgText(`${p.value ?? 50}%`, { x: cx, y: cy + 24, "font-size": 7.5, "font-weight": 700, "font-family": "monospace", fill: "#f8fafc", "text-anchor": "middle" }, g);
        }

      } else if (comp.type === "dht11" || comp.type === "dht22") {
        const isDht11 = comp.type === "dht11";
        const spanCols = def.pins.length - 1;
        const w = Math.max(54, spanCols * P + 14);
        const h = 58;
        const bx = (spanCols * P) / 2 - w / 2;
        const by = -h - 8;
        def.pins.forEach((_, i) => svgEl("rect", { x: i * P - 1.5, y: -10, width: 3, height: 11, fill: "#cbd5e1" }, g));
        svgEl("rect", {
          x: bx, y: by, width: w, height: h, rx: 4,
          fill: isDht11 ? "#0284c7" : "#f8fafc",
          stroke: isDht11 ? "#075985" : "#94a3b8", "stroke-width": 1.4,
          filter: isGhost ? undefined : "url(#wb-shadow)"
        }, g);
        // Perforated vent grille
        const ventFill = isDht11 ? "#0369a1" : "#cbd5e1";
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            svgEl("rect", { x: bx + 8 + c * 10, y: by + 8 + r * 8, width: 6.5, height: 4.5, rx: 1, fill: ventFill }, g);
          }
        }
        svgText(isDht11 ? "DHT11" : "DHT22", { x: bx + w / 2, y: by + h - 13, "font-size": 8.5, "font-weight": 800, "font-family": "monospace", fill: isDht11 ? "#f8fafc" : "#1e293b", "text-anchor": "middle" }, g);
        if (!isGhost) {
          const badge = svgText(`${Number(p.temp).toFixed(1)}°C ${Number(p.humidity).toFixed(0)}%`, { x: bx + w / 2, y: by + h - 3.5, "font-size": 7, "font-weight": 700, "font-family": "monospace", fill: isDht11 ? "#bae6fd" : "#00878f", "text-anchor": "middle" }, g);
          this.animNodes.push({ kind: "dht", el: badge, comp });
        }

      } else if (comp.type === "ultrasonic") {
        // HC-SR04 4-pin module: pins at 0, P, 2P, 3P
        const w = 152;
        const h = 66;
        const bx = 1.5 * P - w / 2;
        const by = -h - 8;
        [0, 1, 2, 3].forEach((i) => svgEl("rect", { x: i * P - 1.5, y: -10, width: 3, height: 11, fill: "#eab308" }, g));
        svgEl("rect", { x: bx, y: by, width: w, height: h, rx: 4, fill: "#0369a1", stroke: "#0c4a6e", "stroke-width": 1.5, filter: isGhost ? undefined : "url(#wb-shadow)" }, g);
        // 4.000 MHz crystal between transducers
        svgEl("rect", { x: bx + w / 2 - 10, y: by + 8, width: 20, height: 7, rx: 3, fill: "#cbd5e1", stroke: "#64748b" }, g);
        // Left & Right ultrasonic mesh transducers
        [bx + 34, bx + w - 34].forEach((tx, ti) => {
          svgEl("circle", { cx: tx, cy: by + h / 2, r: 23, fill: "#e2e8f0", stroke: "#64748b", "stroke-width": 1.8 }, g);
          svgEl("circle", { cx: tx, cy: by + h / 2, r: 17, fill: "#1e293b", stroke: "#94a3b8", "stroke-width": 1.2 }, g);
          svgEl("circle", { cx: tx, cy: by + h / 2, r: 8, fill: "#475569" }, g);
          svgText(ti === 0 ? "T" : "R", { x: tx + (ti === 0 ? -25 : 22), y: by + h - 6, "font-size": 8, "font-weight": 800, fill: "#bae6fd" }, g);
        });
        svgText("HC-SR04", { x: bx + w / 2, y: by + h - 10, "font-size": 8, "font-weight": 800, "font-family": "monospace", fill: "#ffffff", "text-anchor": "middle" }, g);
        if (!isGhost) {
          // Ultrasonic TX/Echo waves linked to simulated distance
          const waveG = svgEl("g", { class: "wb-us-waves", "pointer-events": "none" }, g);
          for (let wIdx = 0; wIdx < 3; wIdx++) {
            svgEl("path", {
              d: `M ${bx + 26} ${by - 6} Q ${bx + w / 2} ${by - 18 - wIdx * 9} ${bx + w - 26} ${by - 6}`,
              fill: "none", stroke: "#38bdf8", "stroke-width": 1.6, "stroke-dasharray": "4 3", opacity: 0.7
            }, waveG);
          }
          const distLbl = svgText(`${p.distance ?? 42} cm`, { x: bx + w / 2, y: by - 4, "font-size": 8, "font-weight": 700, "font-family": "monospace", fill: "#0284c7", "text-anchor": "middle" }, g);
          this.animNodes.push({ kind: "ultrasonic", waveG, distLbl, comp });
        }

      } else if (comp.type === "ldr") {
        [0, 1, 2].forEach((i) => svgEl("rect", { x: i * P - 1.5, y: -10, width: 3, height: 11, fill: "#eab308" }, g));
        svgEl("rect", { x: -8, y: -44, width: 2 * P + 16, height: 36, rx: 3, fill: "#1e3a8a", stroke: "#0f172a", "stroke-width": 1.2 }, g);
        const luxNorm = Math.min(1, (p.lux ?? 500) / 1000);
        svgEl("circle", { cx: P, cy: -26, r: 10.5, fill: "#f59e0b", stroke: "#92400e", "stroke-width": 1.1 }, g);
        svgEl("path", { d: `M ${P - 6} -30 h12 M ${P - 6} -26 h12 M ${P - 6} -22 h12`, stroke: "#991b1b", "stroke-width": 1.6 }, g);
        if (luxNorm > 0.1) {
          svgEl("circle", { cx: P, cy: -26, r: 13 + luxNorm * 5, fill: "#fef08a", opacity: luxNorm * 0.25 }, g);
        }

      } else if (["bmp280", "rain_sensor", "water_level", "thermistor"].includes(comp.type)) {
        const spanCols = def.pins.length - 1;
        const w = Math.max(60, spanCols * P + 18);
        const h = comp.type === "rain_sensor" || comp.type === "water_level" ? 52 : 44;
        const bx = spanCols * P / 2 - w / 2;
        const by = -h - 8;
        const pcb = comp.type === "water_level" ? "#0f766e" : comp.type === "rain_sensor" ? "#15803d" : "#1d4ed8";
        def.pins.forEach((pin, i) => {
          svgEl("rect", { x: i * P - 2, y: -12, width: 4, height: 13, rx: 1, fill: pin.id === "gnd" ? "#64748b" : pin.id === "vcc" ? "#dc2626" : "#d5a83a" }, g);
          svgText(pin.label, { x: i * P, y: 8, "font-size": 5.5, "font-weight": 700, "font-family": "monospace", fill: "#475569", "text-anchor": "middle" }, g);
        });
        svgEl("rect", { x: bx, y: by, width: w, height: h, rx: 4, fill: pcb, stroke: "#0f172a", "stroke-width": 1.2, filter: isGhost ? undefined : "url(#wb-shadow)" }, g);
        if (comp.type === "bmp280") {
          svgEl("rect", { x: bx + w / 2 - 10, y: by + 10, width: 20, height: 18, rx: 2, fill: "#111827", stroke: "#64748b" }, g);
          svgText("BME / BMP", { x: bx + w / 2, y: by + 38, "font-size": 7, "font-weight": 800, "font-family": "monospace", fill: "#e2e8f0", "text-anchor": "middle" }, g);
          svgEl("circle", { cx: bx + w - 11, cy: by + 9, r: 4, fill: "#0f172a", stroke: "#94a3b8" }, g);
        } else if (comp.type === "rain_sensor") {
          for (let i = 0; i < 5; i++) svgEl("path", { d: `M ${bx + 6} ${by + 8 + i * 6} h${w - 12}`, stroke: "#d6ad50", "stroke-width": 2, opacity: .9 }, g);
          svgText("WETNESS PLATE", { x: bx + w / 2, y: by + h - 3, "font-size": 6, "font-weight": 800, "font-family": "monospace", fill: "#f0fdf4", "text-anchor": "middle" }, g);
        } else if (comp.type === "water_level") {
          for (let i = 0; i < 4; i++) svgEl("path", { d: `M ${bx + 9 + i * 9} ${by + 5} v${h - 13}`, stroke: "#d6ad50", "stroke-width": 2.5 }, g);
          svgText("LEVEL PROBE", { x: bx + w / 2, y: by + h - 3, "font-size": 6, "font-weight": 800, "font-family": "monospace", fill: "#f0fdfa", "text-anchor": "middle" }, g);
        } else {
          svgEl("circle", { cx: bx + w / 2, cy: by + 15, r: 8, fill: "#dbe4e8", stroke: "#64748b" }, g);
          svgText("NTC TEMP", { x: bx + w / 2, y: by + h - 4, "font-size": 7, "font-weight": 800, "font-family": "monospace", fill: "#eff6ff", "text-anchor": "middle" }, g);
        }
        if (!isGhost) {
          const value = comp.type === "bmp280" ? `${p.temp}°C · ${p.pressure} hPa` : comp.type === "rain_sensor" ? `${p.wetness}% wet` : comp.type === "water_level" ? `${p.level}% full` : `${p.temp}°C`;
          svgText(value, { x: bx + w / 2, y: by - 3, "font-size": 7, "font-weight": 700, "font-family": "monospace", fill: "#0284c7", "text-anchor": "middle" }, g);
        }

      } else if (comp.type === "agarbatti") {
        const bx = -12;
        const by = -46;
        const w = P + 24;
        const h = 54;
        svgEl("rect", { x: bx, y: by, width: w, height: h, rx: 6, fill: "#fef3c7", stroke: "#b45309", "stroke-width": 1.3, filter: isGhost ? undefined : "url(#wb-shadow)" }, g);
        svgEl("ellipse", { cx: P * 0.5, cy: by + h - 10, rx: 14, ry: 5, fill: "#d97706", stroke: "#78350f", "stroke-width": 1.2 }, g);
        svgEl("line", { x1: P * 0.5, y1: by + h - 12, x2: P * 0.5 + 8, y2: by + 20, stroke: "#92400e", "stroke-width": 2.4, "stroke-linecap": "round" }, g);
        svgEl("line", { x1: P * 0.5 + 3, y1: by + 28, x2: P * 0.5 + 8, y2: by + 17, stroke: "#475569", "stroke-width": 3.4, "stroke-linecap": "round" }, g);
        if (p.lit) {
          svgEl("circle", { cx: P * 0.5 + 8, cy: by + 16, r: 3.2, fill: "#f97316" }, g);
          svgEl("path", { d: `M ${P * 0.5 + 8} ${by + 13} q -4 -6 2 -11 t -2 -10`, fill: "none", stroke: "#64748b", "stroke-width": 1.5, opacity: 0.72, "stroke-linecap": "round" }, g);
        }
        svgText("AGARBATTI", { x: P * 0.5, y: by + h - 2, "font-size": 6, "font-weight": 800, "font-family": "monospace", fill: "#78350f", "text-anchor": "middle" }, g);
        if (!isGhost) {
          svgText(p.lit ? `🪔 LIT (${p.smokePpm || 780})` : "🪔 Unlit", { x: P * 0.5, y: by - 3, "font-size": 7, "font-weight": 700, "font-family": "monospace", fill: p.lit ? "#dc2626" : "#64748b", "text-anchor": "middle" }, g);
        }

      } else if (comp.type === "ir_receiver") {
        [0, 1, 2].forEach((i) => svgEl("rect", { x: i * P - 1.5, y: -10, width: 3, height: 11, fill: "#cbd5e1" }, g));
        svgEl("rect", { x: -4, y: -38, width: 2 * P + 8, height: 28, rx: 3, fill: "#1c1917", stroke: "#475569", "stroke-width": 1.2 }, g);
        svgEl("circle", { cx: P, cy: -25, r: 9, fill: "#0f172a", stroke: "#334155" }, g);
        const irLed = svgEl("circle", { cx: P + 13, cy: -33, r: 2.5, fill: (p.activity > Date.now()) ? "#ef4444" : "#3f3f46" }, g);
        svgText("TSOP", { x: P, y: -13, "font-size": 6.5, "font-family": "monospace", fill: "#94a3b8", "text-anchor": "middle" }, g);
        this.animNodes.push({ kind: "ir_rx", el: irLed, comp });

      } else if (comp.type === "servo") {
        [0, 1, 2].forEach((i) => svgEl("rect", { x: i * P - 1.5, y: -10, width: 3, height: 11, fill: ["#78350f", "#dc2626", "#f97316"][i] }, g));
        svgEl("rect", { x: -16, y: -64, width: 78, height: 48, rx: 5, fill: "#1d6ec2", stroke: "#1e3a8a", "stroke-width": 1.4, filter: isGhost ? undefined : "url(#wb-shadow)" }, g);
        svgEl("rect", { x: -24, y: -48, width: 94, height: 16, rx: 2, fill: "#2563eb" }, g);
        svgText("SG90", { x: 8, y: -37, "font-size": 9, "font-weight": 800, fill: "#f8fafc", "text-anchor": "middle" }, g);
        const hcx = 40;
        const hcy = -40;
        svgEl("circle", { cx: hcx, cy: hcy, r: 12, fill: "#1e40af", stroke: "#93c5fd", "stroke-width": 1 }, g);
        const horn = svgEl("g", { transform: `translate(${hcx},${hcy}) rotate(${(p.angle ?? 90) - 90})` }, g);
        svgEl("rect", { x: -4, y: -4, width: 30, height: 8, rx: 4, fill: "#f8fafc", stroke: "#64748b", "stroke-width": 1 }, horn);
        svgEl("circle", { cx: 0, cy: 0, r: 5, fill: "#e2e8f0" }, horn);
        this.animNodes.push({ kind: "servo", horn, hcx, hcy, comp });

      } else if (comp.type === "dcmotor") {
        [0, 1, 2].forEach((i) => svgEl("rect", { x: i * P - 1.5, y: -10, width: 3, height: 11, fill: "#eab308" }, g));
        svgEl("circle", { cx: P, cy: -40, r: 24, fill: "#cbd5e1", stroke: "#475569", "stroke-width": 1.5, filter: isGhost ? undefined : "url(#wb-shadow)" }, g);
        const rotor = svgEl("g", { transform: `translate(${P},-40)` }, g);
        for (let b = 0; b < 3; b++) {
          svgEl("rect", { x: -4, y: -22, width: 8, height: 22, rx: 3, fill: "#ea580c", transform: `rotate(${b * 120})` }, rotor);
        }
        svgEl("circle", { cx: 0, cy: 0, r: 5, fill: "#1c1917" }, rotor);
        this.animNodes.push({ kind: "dcmotor", rotor, cx: P, cy: -40, angle: 0, comp });

      } else if (comp.type === "oled" || comp.type === "lcd1602" || comp.type === "tft") {
        const w = comp.type === "lcd1602" ? 170 : comp.type === "tft" ? 124 : 92;
        const h = comp.type === "tft" ? 96 : 74;
        const midX = ((def.pins.length - 1) * P) / 2;
        const bx = midX - w / 2;
        const by = -h - 8;
        def.pins.forEach((_, i) => svgEl("rect", { x: i * P - 1.5, y: -10, width: 3, height: 11, fill: "#eab308" }, g));
        const pcbCol = comp.type === "lcd1602" ? "#15803d" : comp.type === "tft" ? "#b91c1c" : "#172554";
        svgEl("rect", { x: bx, y: by, width: w, height: h, rx: 5, fill: pcbCol, stroke: "#1c1917", "stroke-width": 1.3, filter: isGhost ? undefined : "url(#wb-shadow)" }, g);
        const scrCol = comp.type === "lcd1602" ? "#84cc16" : "#020617";
        const txtCol = comp.type === "lcd1602" ? "#142605" : "#38bdf8";
        svgEl("rect", { x: bx + 8, y: by + 10, width: w - 16, height: h - 22, rx: 2, fill: scrCol, stroke: "#334155" }, g);
        if (comp.type === "oled") {
          const lines = p.lines || ["OLED", "Ready", ""];
          svgText(String(lines[0] || "").slice(0, 15), { x: bx + 12, y: by + 26, "font-size": 8, "font-family": "monospace", fill: txtCol }, g);
          svgText(String(lines[1] || "").slice(0, 15), { x: bx + 12, y: by + 39, "font-size": 8, "font-family": "monospace", fill: txtCol }, g);
          svgText(String(lines[2] || "").slice(0, 15), { x: bx + 12, y: by + 52, "font-size": 8, "font-family": "monospace", fill: txtCol }, g);
        } else if (comp.type === "lcd1602") {
          svgText(String(p.row1 || "").slice(0, 16), { x: bx + 14, y: by + 32, "font-size": 10.5, "font-weight": 700, "font-family": "monospace", fill: txtCol }, g);
          svgText(String(p.row2 || "").slice(0, 16), { x: bx + 14, y: by + 48, "font-size": 10.5, "font-weight": 700, "font-family": "monospace", fill: txtCol }, g);
        } else {
          svgText(String(p.title || "TFT 2.4\""), { x: bx + 14, y: by + 30, "font-size": 9.5, "font-weight": 700, "font-family": "monospace", fill: "#facc15" }, g);
          svgText(String(p.value || "240x320"), { x: bx + 14, y: by + 48, "font-size": 10, "font-family": "monospace", fill: "#38bdf8" }, g);
          svgEl("rect", { x: bx + 14, y: by + 58, width: ((w - 28) * (p.bar || 50)) / 100, height: 10, rx: 2, fill: "#22c55e" }, g);
        }

      } else if (comp.type === "buzzer") {
        [0, 1].forEach((i) => svgEl("rect", { x: i * 2 * P - 1.5, y: -10, width: 3, height: 11, fill: "#cbd5e1" }, g));
        svgEl("circle", { cx: P, cy: -28, r: 19, fill: "#1c1917", stroke: "#475569", "stroke-width": 1.3 }, g);
        svgEl("circle", { cx: P, cy: -28, r: 4.5, fill: "#cbd5e1" }, g);
        if (p.active) svgEl("circle", { cx: P, cy: -28, r: 23, fill: "none", stroke: "#38bdf8", "stroke-width": 1.6, "stroke-dasharray": "4 3" }, g);

      } else if (comp.type === "neopixel") {
        def.pins.forEach((_, i) => svgEl("rect", { x: i * P - 1.5, y: -10, width: 3, height: 11, fill: "#eab308" }, g));
        svgEl("rect", { x: -6, y: -32, width: 156, height: 22, rx: 3, fill: "#1c1917", stroke: "#475569", "stroke-width": 1.2 }, g);
        (p.pixels || Array(8).fill("#1a1a1a")).forEach((col, i) => {
          svgEl("rect", { x: 2 + i * 18, y: -27, width: 12, height: 12, rx: 2, fill: "#f8fafc" }, g);
          svgEl("circle", { cx: 8 + i * 18, cy: -21, r: 4.2, fill: col }, g);
        });

      } else {
        // High-clarity PCB breakout module for specialized sensors & new sensors
        const spanCols = Math.max(2, def.pins.length - 1);
        const w = Math.max(54, spanCols * P + 20);
        const h = 48;
        const bx = (spanCols * P) / 2 - w / 2;
        const by = -h - 8;
        def.pins.forEach((_, i) => svgEl("rect", { x: i * P - 1.5, y: -10, width: 3, height: 11, fill: "#eab308" }, g));
        const pcbColors = {
          relay: "#b91c1c", mq2: "#b91c1c", mq135: "#1e3a8a", soil: "#991b1b", pir: "#15803d",
          rfid: "#1e40af", mpu6050: "#1e3a8a", ir_sensor: "#1d4ed8", sevenseg: "#1c1917", encoder: "#1c1917",
          flame_sensor: "#7f1d1d", sound_sensor: "#b91c1c", hall_sensor: "#0f766e", ds18b20: "#1e293b", ina219: "#1d4ed8"
        };
        svgEl("rect", { x: bx, y: by, width: w, height: h, rx: 4, fill: pcbColors[comp.type] || "#334155", stroke: "#0f172a", "stroke-width": 1.2, filter: isGhost ? undefined : "url(#wb-shadow)" }, g);
        if (comp.type === "pir") {
          svgEl("circle", { cx: bx + w / 2, cy: by + 24, r: 17, fill: p.motion ? "#fecaca" : "#f8fafc", stroke: "#cbd5e1", "stroke-width": 1.5 }, g);
        } else if (comp.type === "mq2" || comp.type === "mq135") {
          svgEl("circle", { cx: bx + w / 2, cy: by + 23, r: 15, fill: "#cbd5e1", stroke: "#475569", "stroke-width": 1.4 }, g);
        } else if (comp.type === "flame_sensor") {
          svgEl("circle", { cx: bx + w / 2, cy: by + 16, r: 9, fill: p.flame ? "#f97316" : "#09090b", stroke: "#cbd5e1", "stroke-width": 1.2 }, g);
          if (!isGhost && p.flame) svgEl("circle", { cx: bx + w / 2, cy: by + 16, r: 13, fill: "#fb923c", opacity: 0.32 }, g);
        } else if (comp.type === "sound_sensor") {
          svgEl("circle", { cx: bx + w / 2, cy: by + 19, r: 11, fill: "#d1d5db", stroke: "#334155", "stroke-width": 1.2 }, g);
          svgEl("circle", { cx: bx + w / 2, cy: by + 19, r: 5, fill: "#1e293b" }, g);
        } else if (comp.type === "hall_sensor") {
          svgEl("rect", { x: bx + w / 2 - 8, y: by + 9, width: 16, height: 14, rx: 2, fill: p.magnetic ? "#38bdf8" : "#111827", stroke: "#cbd5e1" }, g);
        } else if (comp.type === "ds18b20") {
          svgEl("rect", { x: bx + w / 2 - 7, y: by + 6, width: 14, height: 26, rx: 6, fill: "#cbd5e1", stroke: "#475569" }, g);
        } else if (comp.type === "ina219") {
          svgEl("rect", { x: bx + w / 2 - 11, y: by + 10, width: 22, height: 14, rx: 2, fill: "#111827", stroke: "#eab308" }, g);
          svgText("R100", { x: bx + w / 2, y: by + 20, "font-size": 6, "font-weight": 800, "font-family": "monospace", fill: "#e2e8f0", "text-anchor": "middle" }, g);
        } else if (comp.type === "sevenseg") {
          svgText(p.digit || "0", { x: bx + w / 2, y: by + 35, "font-size": 28, "font-weight": 800, "font-family": "monospace", fill: "#ef4444", "text-anchor": "middle" }, g);
        } else if (comp.type === "relay") {
          svgEl("rect", { x: bx + 8, y: by + 7, width: w - 16, height: 24, rx: 2, fill: "#2563eb", stroke: "#1e40af" }, g);
          svgEl("circle", { cx: bx + w - 9, cy: by + h - 8, r: 3, fill: p.energized ? "#22c55e" : "#450a0a" }, g);
        }
        svgText(def.name.slice(0, 12), { x: bx + w / 2, y: by + h - 4, "font-size": 7.5, "font-weight": 700, "font-family": "monospace", fill: "#f8fafc", "text-anchor": "middle" }, g);
      }
    }

    /**
     * Render all jumper wires with smooth orthogonal Manhattan routing avoiding MCU chips and components.
     */
    renderWires() {
      this.wireLayer.innerHTML = "";
      this.wireHitEls = [];
      const bb = window.circuitBreadboard;

      // Accurate world bounding boxes for components + MCU PCB core so wires route around chips
      const obstacles = (this.project.components || []).map((c) => {
        const def = window.CIRCUIT_COMPONENTS[c.type];
        if (!def) return null;
        if (c.placement?.mode === "breadboard" && c.placement.gx !== undefined) {
          const box = bb.getFootprintBox(def, c.placement.gx, c.placement.gy, c.placement.rot || 0, c.props?.span);
          const tl = bb.gridToWorld(box.x1, box.y1);
          const br = bb.gridToWorld(box.x2, box.y2);
          return { x: tl.x - 4, y: tl.y - 4, w: Math.max(24, br.x - tl.x + 8), h: Math.max(20, br.y - tl.y + 8) };
        }
        const p0 = this._pinPosCache.get(`${c.id}:${def?.pins[0]?.id}`);
        if (!p0) return null;
        const wPx = Math.max(48, (def?.footprint?.size?.[0] || 3) * bb.PITCH);
        return { x: p0.x - 16, y: p0.y - 52, w: wPx, h: 56 };
      }).filter(Boolean);

      // Add MCU core PCB box (inset from pin header rows so wires attach to pins cleanly without crossing the chip)
      if (this.board) {
        const leftPins = this.board.pins.filter((p) => p.side === "left");
        const firstLeft = this._pinPosCache.get(`board:${leftPins[0]?.id}`);
        const lastLeft = this._pinPosCache.get(`board:${leftPins[leftPins.length - 1]?.id}`);
        if (this.board.pluggable && firstLeft && lastLeft) {
          const spanPx = (this.board.breadboardSpanRows || 9) * bb.PITCH;
          obstacles.push({
            x: Math.min(firstLeft.x, lastLeft.x) - 18,
            y: Math.min(firstLeft.y, lastLeft.y) + 10,
            w: Math.abs(lastLeft.x - firstLeft.x) + 36,
            h: Math.max(40, spanPx - 20)
          });
        } else if (!this.board.pluggable) {
          const bx = this.project.boardPos?.x ?? 90;
          const by = this.project.boardPos?.y ?? 230;
          obstacles.push({ x: bx + 16, y: by + 28, w: 310, h: 152 });
        }
      }

      this.project.wires.forEach((wire, laneIdx) => {
        const p1 = this._getEndpointWorldPos(wire.from);
        const p2 = this._getEndpointWorldPos(wire.to);
        if (!p1 || !p2) return;

        const pts = bb.computeOrthogonalPath(p1, p2, laneIdx, obstacles);
        const pathD = this._roundedPolylineD(pts, 7);
        const isSel = this.selectedWireId === wire.id;
        const wireCol = wire.color || "#eab308";

        const wg = svgEl("g", { class: `wb-wire-group ${isSel ? "selected" : ""}`, "data-wire-id": wire.id }, this.wireLayer);
        // Subtle insulation shadow & contrast halo for dense wire clarity
        svgEl("path", { d: pathD, fill: "none", stroke: "rgba(0,0,0,0.22)", "stroke-width": isSel ? 6.8 : 4.8, "stroke-linecap": "round", "stroke-linejoin": "round", transform: "translate(0, 2)" }, wg);
        svgEl("path", { d: pathD, fill: "none", stroke: "rgba(255,255,255,0.45)", "stroke-width": isSel ? 5.6 : 4.2, "stroke-linecap": "round", "stroke-linejoin": "round" }, wg);
        // Wire jacket + glossy PVC highlight
        svgEl("path", {
          d: pathD, fill: "none",
          stroke: wireCol,
          "stroke-width": isSel ? 4.2 : 3.1,
          "stroke-linecap": "round", "stroke-linejoin": "round"
        }, wg);
        svgEl("path", {
          d: pathD, fill: "none",
          stroke: "rgba(255,255,255,0.28)",
          "stroke-width": 0.9,
          "stroke-linecap": "round", "stroke-linejoin": "round"
        }, wg);
        // Selection outline
        if (isSel) {
          svgEl("path", { d: pathD, fill: "none", stroke: "#38bdf8", "stroke-width": 1.3, "stroke-dasharray": "5 3" }, wg);
        }
        // Wide invisible hit path
        svgEl("path", { d: pathD, fill: "none", stroke: "transparent", "stroke-width": 13, class: "wb-wire-hit", "data-wire-id": wire.id }, wg);

        // DuPont molded black collar + metallic pin ferrule at each endpoint
        [
          { pt: p1, endKey: "from", ep: wire.from },
          { pt: p2, endKey: "to", ep: wire.to }
        ].forEach((end) => {
          svgEl("rect", {
            x: end.pt.x - 4.2, y: end.pt.y - 4.2, width: 8.4, height: 8.4, rx: 1.8,
            fill: isSel ? "#0284c7" : "#18181b",
            stroke: "#f8fafc", "stroke-width": 0.9,
            "pointer-events": "none"
          }, wg);
          svgEl("circle", {
            cx: end.pt.x, cy: end.pt.y, r: isSel ? 4.6 : 2.3,
            fill: isSel ? "#38bdf8" : "#eab308",
            stroke: "#ffffff", "stroke-width": 0.8,
            class: "wb-wire-end-handle",
            "data-wire-id": wire.id,
            "data-wire-end": end.endKey
          }, wg);
        });
      });
    }

    _roundedPolylineD(pts, radius = 7) {
      if (pts.length < 2) return "";
      if (pts.length === 2) return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;
      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length - 1; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const next = pts[i + 1];
        const dx1 = curr.x - prev.x;
        const dy1 = curr.y - prev.y;
        const dx2 = next.x - curr.x;
        const dy2 = next.y - curr.y;
        const l1 = Math.hypot(dx1, dy1);
        const l2 = Math.hypot(dx2, dy2);
        const r = Math.min(radius, l1 * 0.4, l2 * 0.4);
        if (r < 1) {
          d += ` L ${curr.x} ${curr.y}`;
        } else {
          const sx = curr.x - (dx1 / l1) * r;
          const sy = curr.y - (dy1 / l1) * r;
          const ex = curr.x + (dx2 / l2) * r;
          const ey = curr.y + (dy2 / l2) * r;
          d += ` L ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${curr.x} ${curr.y} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
        }
      }
      const last = pts[pts.length - 1];
      d += ` L ${last.x} ${last.y}`;
      return d;
    }

    /**
     * Lightweight live state updater (rail highlighting, connected hole indicators, component LED/display updates).
     */
    updateLiveStates() {
      if (!this.project || !this.board) return;
      const bb = window.circuitBreadboard;
      const sim = window.circuitSim;
      const net = bb.buildNetlist(this.project, this.board);
      const railStates = net.getRailStates(sim.pinStates);

      // Update power rail stripe highlights
      for (const [key, line] of this.railStripeEls.entries()) {
        const rs = railStates[key];
        if (!rs || rs.status === "floating") {
          line.setAttribute("stroke-width", "2.4");
          line.setAttribute("opacity", "0.75");
        } else if (rs.status === "short") {
          line.setAttribute("stroke", "#ef4444");
          line.setAttribute("stroke-width", "4.2");
          line.setAttribute("opacity", "1");
        } else {
          line.setAttribute("stroke-width", "3.4");
          line.setAttribute("opacity", "1");
        }
      }

      // Mark occupied holes with crisp teal/amber indicators
      const occupied = bb.getOccupiedHolesSet(this.project, this.board, null, false);
      const wireHoleEps = new Set();
      (this.project.wires || []).forEach((w) => {
        if (w.from.startsWith("bb:")) wireHoleEps.add(w.from.slice(3));
        if (w.to.startsWith("bb:")) wireHoleEps.add(w.to.slice(3));
      });

      for (const [hid, entry] of this.holeEls.entries()) {
        const isComp = occupied.has(hid);
        const isWire = wireHoleEps.has(hid);
        if (isComp || isWire) {
          entry.ring.setAttribute("stroke", isWire ? "#00878f" : "#eab308");
          entry.ring.setAttribute("stroke-width", "1.5");
        } else {
          entry.ring.setAttribute("stroke", "transparent");
        }
      }

      // Update LEDs and lightweight DOM indicators
      this.animNodes.forEach((node) => {
        if (node.kind === "board_led") {
          const st = sim.pinStates[String(node.pin)];
          const on = Boolean(st && (st.value > 0 || st.pwm > 0));
          node.el.setAttribute("fill", on ? node.color : "#1e293b");
        } else if (node.kind === "dht") {
          const p = node.comp.props;
          node.el.textContent = `${Number(p.temp).toFixed(1)}°C ${Number(p.humidity).toFixed(0)}%`;
        } else if (node.kind === "ultrasonic") {
          node.distLbl.textContent = `${node.comp.props.distance ?? 42} cm`;
        } else if (node.kind === "ir_rx") {
          node.el.setAttribute("fill", (node.comp.props.activity > Date.now()) ? "#ef4444" : "#3f3f46");
        } else if (node.kind === "servo") {
          const ang = (node.comp.props.angle ?? 90) - 90;
          node.horn.setAttribute("transform", `translate(${node.hcx},${node.hcy}) rotate(${ang})`);
        }
      });
    }

    _startAnimLoop() {
      let lastT = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, (now - lastT) * 0.001);
        lastT = now;

        const visible = !document.hidden && !this.container.classList.contains("hidden") && this.container.offsetParent !== null;
        if (visible && this.animNodes.length > 0) {
          const simRunning = Boolean(window.circuitSim?.isRunning);
          for (const n of this.animNodes) {
            if (n.kind === "dcmotor") {
              const spd = n.comp.props.speed || 0;
              if (spd > 0) {
                n.angle = (n.angle + dt * spd * 9 * (n.comp.props.dir || 1)) % 360;
                n.rotor.setAttribute("transform", `translate(${n.cx},${n.cy}) rotate(${n.angle.toFixed(1)})`);
              }
            } else if (n.kind === "ultrasonic" && n.waveG) {
              if (!simRunning && n._idleSet) continue;
              const dist = Math.max(2, Math.min(400, Number(n.comp.props.distance ?? 42)));
              const pulse = simRunning ? (0.35 + 0.55 * Math.abs(Math.sin(now * 0.004))) : 0.28;
              const scale = Math.max(0.55, Math.min(1.3, 1.3 - dist / 450));
              n.waveG.setAttribute("opacity", pulse.toFixed(2));
              n.waveG.setAttribute("transform", `scale(1, ${scale.toFixed(2)})`);
              n._idleSet = !simRunning;
            }
          }
        }
        this._animRafId = requestAnimationFrame(tick);
      };
      this._animRafId = requestAnimationFrame(tick);
    }

    _updateGhost(wpt) {
      if (!this.dragState || !this.ghostLayer) return;
      this.ghostLayer.innerHTML = "";
      const bb = window.circuitBreadboard;
      const g = bb.worldToGrid(wpt.x, wpt.y);
      const { def, rot } = this.dragState;
      const excludeId = this.mode === "drag-comp" ? this.dragState.compId : null;
      const res = bb.evaluateComponentPlacement(def, g.gx, g.gy, rot, this.project, this.board, excludeId, this.dragState.span);
      this.dragState.evalResult = res;

      const p0 = res.pinTargets[0];
      const anchor = p0 ? { x: p0.x, y: p0.y } : bb.gridToWorld(res.gx, res.gy);

      // Highlight every target hole green (valid) or red (invalid)
      res.pinTargets.forEach((t) => {
        svgEl("circle", {
          cx: t.x, cy: t.y, r: 6.8,
          fill: t.valid ? "rgba(22, 163, 74, 0.3)" : "rgba(220, 38, 38, 0.35)",
          stroke: t.valid ? "#16a34a" : "#dc2626",
          "stroke-width": 2
        }, this.ghostLayer);
      });

      const ghostG = svgEl("g", {
        transform: `translate(${anchor.x},${anchor.y}) rotate(${res.rot})`,
        opacity: res.valid ? 0.68 : 0.42
      }, this.ghostLayer);
      this._drawComponentArtwork(ghostG, { type: def.type, props: this.dragState.props || def.defaultProps }, def, bb.PITCH, true);

      const holeList = res.pinTargets.map((t) => t.hole?.id || "×").join(", ");
      this._showTooltip(
        res.valid ? `${def.name} → Holes [${holeList}] (Press R to rotate)` : `Invalid: ${res.reason}`,
        anchor.x, anchor.y - 52, !res.valid
      );
    }

    _updateBoardGhost(wpt) {
      if (!this.dragState || !this.ghostLayer) return;
      this.ghostLayer.innerHTML = "";
      const bb = window.circuitBreadboard;
      const g = bb.worldToGrid(wpt.x, wpt.y);
      const res = bb.evaluateBoardPlacement(this.board, g.gx, g.gy, this.dragState.rot || 0, this.project);
      this.dragState.evalResult = res;

      res.pinTargets.forEach((t) => {
        svgEl("circle", {
          cx: t.x, cy: t.y, r: 5.5,
          fill: t.valid ? "rgba(22, 163, 74, 0.32)" : "rgba(220, 38, 38, 0.38)",
          stroke: t.valid ? "#16a34a" : "#dc2626",
          "stroke-width": 1.6
        }, this.ghostLayer);
      });

      const p0 = res.pinTargets[0];
      if (p0) {
        this._showTooltip(
          res.valid ? `Snap ${this.board.shortName} onto breadboard` : `${res.reason} (Drops beside breadboard)`,
          p0.x, p0.y - 24, !res.valid
        );
      }
    }

    _updateWirePreview(wpt) {
      this.ghostLayer.innerHTML = "";
      if (!this.wirePreview) return;
      const p1 = this._getEndpointWorldPos(this.wirePreview.from);
      if (!p1) return;

      // Magnetic nearest hole / pin snap
      const snap = this._findNearestEndpoint(wpt);
      const p2 = snap ? snap.pos : wpt;
      this.wirePreview.snapTarget = snap;

      const pts = window.circuitBreadboard.computeOrthogonalPath(p1, p2, 0, []);
      const d = this._roundedPolylineD(pts, 7);
      svgEl("path", { d, fill: "none", stroke: this.activeWireColor, "stroke-width": 3, "stroke-dasharray": "6 4", "stroke-linecap": "round" }, this.ghostLayer);
      if (snap) {
        svgEl("circle", { cx: p2.x, cy: p2.y, r: 7.5, fill: "rgba(22, 163, 74, 0.25)", stroke: "#16a34a", "stroke-width": 2 }, this.ghostLayer);
        this._showTooltip(`Connect → ${snap.label}`, p2.x, p2.y - 18, false);
      } else {
        this.hideTooltip();
      }
    }

    _findNearestEndpoint(wpt) {
      const bb = window.circuitBreadboard;
      let best = null;
      let bestD2 = (bb.PITCH * 0.85) ** 2;

      for (const [ep, pos] of this._pinPosCache.entries()) {
        if (this.wirePreview && ep === this.wirePreview.from) continue;
        const d2 = (pos.x - wpt.x) ** 2 + (pos.y - wpt.y) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = { ep, pos: { x: pos.x, y: pos.y }, label: pos.label || ep };
        }
      }

      const h = bb.findNearestHole(wpt.x, wpt.y, bb.PITCH * 0.72);
      if (h) {
        const d2 = (h.x - wpt.x) ** 2 + (h.y - wpt.y) ** 2;
        if (d2 < bestD2 && (!this.wirePreview || h.ep !== this.wirePreview.from)) {
          best = { ep: h.ep, pos: { x: h.x, y: h.y }, label: `${h.id} (${h.netKey})` };
        }
      }
      return best;
    }

    _showTooltip(text, worldX, worldY, isErr = false) {
      if (!this.tooltipEl) return;
      const sx = worldX * this.cam.zoom + this.cam.x;
      const sy = worldY * this.cam.zoom + this.cam.y;
      this.tooltipEl.textContent = text;
      this.tooltipEl.style.left = `${sx}px`;
      this.tooltipEl.style.top = `${sy}px`;
      this.tooltipEl.classList.remove("hidden");
      this.tooltipEl.classList.toggle("err", isErr);
    }

    hideTooltip() {
      this.tooltipEl?.classList.add("hidden");
    }

    _highlightNetForEndpoint(ep) {
      if (!this.uiLayer) return;
      this.uiLayer.innerHTML = "";
      if (!ep) return;
      const bb = window.circuitBreadboard;
      let targetNetKey = null;
      if (ep.startsWith("bb:")) {
        targetNetKey = bb.getHole(ep)?.netKey;
      } else if (this.project) {
        const [owner, pid] = ep.split(":");
        if (owner === "board" && this.project.boardPlacement?.mode === "breadboard") {
          const hid = this.project.boardPlacement.holes?.[pid];
          if (hid) targetNetKey = bb.getHole(hid)?.netKey;
        } else {
          const comp = this.project.components.find((c) => c.id === owner);
          const hid = comp?.placement?.holes?.[pid];
          if (hid) targetNetKey = bb.getHole(hid)?.netKey;
        }
      }
      if (!targetNetKey) return;
      for (const h of bb.holes) {
        if (h.netKey === targetNetKey) {
          svgEl("circle", {
            cx: h.x, cy: h.y, r: 6.4,
            fill: "rgba(22, 163, 74, 0.16)", stroke: "#16a34a", "stroke-width": 1.4
          }, this.uiLayer);
        }
      }
    }

    hideContextMenu() {
      this.ctxMenuEl?.classList.add("hidden");
    }

    _showContextMenu(clientX, clientY, compId, wireId = null) {
      if (!this.ctxMenuEl) return;
      const rect = this.container.getBoundingClientRect();
      this.ctxMenuEl.style.left = `${Math.min(rect.width - 170, Math.max(8, clientX - rect.left))}px`;
      this.ctxMenuEl.style.top = `${Math.min(rect.height - 150, Math.max(8, clientY - rect.top))}px`;
      if (wireId) {
        this.ctxMenuEl.innerHTML = `<button data-ctx="del">🗑 Delete Wire (Del)</button>`;
      } else {
        this.ctxMenuEl.innerHTML = `
          <button data-ctx="rot-cw">↻ Rotate +90° (R)</button>
          <button data-ctx="dup">⧉ Duplicate (Ctrl+D)</button>
          <button data-ctx="del" class="danger">🗑 Delete (Del)</button>
        `;
      }
      this.ctxMenuEl.classList.remove("hidden");
      this.ctxMenuEl.querySelectorAll("button").forEach((btn) => {
        btn.onclick = () => {
          const act = btn.dataset.ctx;
          this.hideContextMenu();
          if (act === "rot-cw") this.rotateSelectedOrGhost(90);
          else if (act === "dup") this.duplicateSelected();
          else if (act === "del") this.deleteSelected();
        };
      });
    }

    _notify(msg) {
      this.callbacks.onStatus?.(msg);
    }

    _bindEvents() {
      let pendingUpdate = false;
      let latestWpt = null;
      let latestPointer = null;

      // Wheel Zoom to Cursor
      this.svg.addEventListener("wheel", (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.11 : 0.9;
        this.zoomBy(factor, e.clientX, e.clientY);
      }, { passive: false });

      this.svg.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        const compEl = e.target.closest(".wb-comp-group");
        const wireEl = e.target.closest(".wb-wire-hit");
        if (compEl) {
          const cid = compEl.dataset.compId;
          if (!this.selectedCompIds.has(cid)) {
            this.selectedCompIds = new Set([cid]);
            this.selectedWireId = null;
            this.renderScene();
            this.callbacks.onSelectionChange?.([cid], null);
          }
          this._showContextMenu(e.clientX, e.clientY, cid, null);
        } else if (wireEl) {
          this.selectedWireId = wireEl.dataset.wireId;
          this.selectedCompIds.clear();
          this.renderScene();
          this._showContextMenu(e.clientX, e.clientY, null, this.selectedWireId);
        }
      });

      this.svg.addEventListener("pointerdown", (e) => {
        this.hideContextMenu();
        if (e.button === 2) return;
        const wpt = this.screenToWorld(e.clientX, e.clientY);
        latestPointer = { clientX: e.clientX, clientY: e.clientY };

        // Completing a click-click wire?
        if (this.pendingWireFrom) {
          const snap = this._findNearestEndpoint(wpt);
          const targetEp = snap ? snap.ep : e.target.closest("[data-ep]")?.dataset.ep;
          if (targetEp && targetEp !== this.pendingWireFrom) {
            this.callbacks.onPushHistory?.();
            this.project.wires.push({
              id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              from: this.pendingWireFrom,
              to: targetEp,
              color: this.activeWireColor
            });
            this.pendingWireFrom = null;
            this.wirePreview = null;
            this.ghostLayer.innerHTML = "";
            this.hideTooltip();
            this.callbacks.onStateMutated?.();
            this._notify("Wire connected!");
            return;
          } else {
            this.pendingWireFrom = null;
            this.wirePreview = null;
            this.ghostLayer.innerHTML = "";
            this.hideTooltip();
            this.renderScene();
            this._notify("Wiring cancelled.");
            return;
          }
        }

        // Direct interactive component actuation (Push Button / Slide Switch)
        const ctrlEl = e.target.closest(".wb-interactive-control");
        if (ctrlEl && e.button === 0) {
          const act = ctrlEl.dataset.action;
          const cid = ctrlEl.dataset.compId;
          const comp = this.project?.components.find((c) => c.id === cid);
          if (comp && act === "button-press") {
            e.stopPropagation();
            comp.props.pressed = true;
            this.renderComponents();
            this.updateLiveStates();
            window.circuitSim?.propagateOutputs(this.project, this.board);
            this.callbacks.onLiveActuation?.(comp);
            const release = () => {
              comp.props.pressed = false;
              this.renderComponents();
              this.updateLiveStates();
              window.circuitSim?.propagateOutputs(this.project, this.board);
              this.callbacks.onLiveActuation?.(comp);
              window.removeEventListener("pointerup", release);
            };
            window.addEventListener("pointerup", release);
            return;
          } else if (comp && act === "switch-toggle") {
            e.stopPropagation();
            this.callbacks.onPushHistory?.();
            comp.props.on = !comp.props.on;
            window.circuitSim?.propagateOutputs(this.project, this.board);
            this.callbacks.onStateMutated?.();
            return;
          }
        }

        // Pin hit (board pin, component pin, or breadboard hole) -> start wire draw
        const pinHit = e.target.closest(".wb-pin-hit, .wb-hole-hit");
        if (pinHit && e.button === 0) {
          const ep = pinHit.dataset.ep;
          this.mode = "wire-draw";
          this.pendingWireFrom = ep;
          this.wirePreview = { from: ep, startX: e.clientX, startY: e.clientY, dragged: false };
          this.renderScene();
          this._notify(`Wiring from ${pinHit.dataset.pinLabel || ep} — drag or click destination pin`);
          return;
        }

        // Wire endpoint drag to reconnect wire
        const endHandle = e.target.closest(".wb-wire-end-handle");
        if (endHandle && e.button === 0 && this.selectedWireId === endHandle.dataset.wireId) {
          const w = this.project.wires.find((x) => x.id === this.selectedWireId);
          if (w) {
            this.mode = "wire-reend";
            const fixedEp = endHandle.dataset.wireEnd === "from" ? w.to : w.from;
            this.dragState = { wireId: w.id, moveEnd: endHandle.dataset.wireEnd, fixedEp };
            this.wirePreview = { from: fixedEp };
            return;
          }
        }

        // Wire click selection
        const wireHit = e.target.closest(".wb-wire-hit");
        if (wireHit && e.button === 0) {
          this.selectedWireId = wireHit.dataset.wireId;
          this.selectedCompIds.clear();
          this.renderScene();
          this.callbacks.onSelectionChange?.([], this.selectedWireId);
          return;
        }

        // Component selection & drag-move
        const compEl = e.target.closest(".wb-comp-group");
        if (compEl && e.button === 0) {
          const cid = compEl.dataset.compId;
          const comp = this.project.components.find((c) => c.id === cid);
          const def = comp && window.CIRCUIT_COMPONENTS[comp.type];
          if (comp && def) {
            if (e.shiftKey) {
              if (this.selectedCompIds.has(cid)) this.selectedCompIds.delete(cid);
              else this.selectedCompIds.add(cid);
            } else if (!this.selectedCompIds.has(cid)) {
              this.selectedCompIds = new Set([cid]);
            }
            this.selectedWireId = null;
            this.mode = "drag-comp";
            this.dragState = {
              compId: cid,
              def,
              rot: comp.placement?.rot || 0,
              span: comp.props?.span,
              props: comp.props,
              startClientX: e.clientX,
              startClientY: e.clientY,
              worldX: wpt.x,
              worldY: wpt.y,
              moved: false,
              evalResult: null
            };
            this.renderScene();
            this.callbacks.onSelectionChange?.([...this.selectedCompIds], null);
            return;
          }
        }

        // Microcontroller Board drag-move (snap onto breadboard if pluggable, or position freely beside it)
        const boardEl = e.target.closest(".wb-board-group");
        if (boardEl && e.button === 0) {
          this.mode = "drag-board";
          this.selectedBoard = true;
          this.selectedCompIds.clear();
          this.selectedWireId = null;
          this.dragState = {
            startClientX: e.clientX,
            startClientY: e.clientY,
            origPos: { ...(this.project.boardPos || { x: 90, y: 230 }) },
            rot: this.project.boardPlacement?.rot || 0,
            worldX: wpt.x,
            worldY: wpt.y,
            moved: false
          };
          this.renderScene();
          this.callbacks.onSelectionChange?.([], null);
          return;
        }

        // Background click/drag -> Pan (or Shift+drag -> Marquee Select)
        if (e.button === 0 && e.shiftKey) {
          this.mode = "marquee";
          this.dragState = { startWpt: wpt, curWpt: wpt };
        } else {
          this.mode = "pan";
          this.selectedCompIds.clear();
          this.selectedWireId = null;
          this.selectedBoard = false;
          this.dragState = { startClientX: e.clientX, startClientY: e.clientY, origCamX: this.cam.x, origCamY: this.cam.y, moved: false };
          this.callbacks.onSelectionChange?.([], null);
          this.renderScene();
        }
      });

      const onPointerMove = (e) => {
        latestPointer = { clientX: e.clientX, clientY: e.clientY };
        const wpt = this.screenToWorld(e.clientX, e.clientY);
        latestWpt = wpt;

        // Hover tooltip when idle
        if (!this.mode) {
          if (this.pendingWireFrom) {
            this._updateWirePreview(wpt);
            const snap = this._findNearestEndpoint(wpt);
            this._highlightNetForEndpoint(snap?.ep || null);
            return;
          }
          const pinHit = e.target.closest?.(".wb-pin-hit, .wb-hole-hit");
          if (pinHit) {
            const ep = pinHit.dataset.ep;
            const label = pinHit.dataset.pinLabel || ep;
            const pos = this._getEndpointWorldPos(ep) || wpt;
            this._showTooltip(label, pos.x, pos.y - 18, false);
            this._highlightNetForEndpoint(ep);
          } else {
            this.hideTooltip();
            this._highlightNetForEndpoint(null);
          }
          return;
        }

        if (this.mode === "pan") {
          const dx = e.clientX - this.dragState.startClientX;
          const dy = e.clientY - this.dragState.startClientY;
          if (Math.hypot(dx, dy) > 2) this.dragState.moved = true;
          this.cam.x = this.dragState.origCamX + dx;
          this.cam.y = this.dragState.origCamY + dy;
          if (!pendingUpdate) {
            pendingUpdate = true;
            requestAnimationFrame(() => {
              pendingUpdate = false;
              this.applyCamera();
            });
          }
          return;
        }

        if (!pendingUpdate) {
          pendingUpdate = true;
          requestAnimationFrame(() => {
            pendingUpdate = false;
            if (!this.mode) return;
            if (this.mode === "drag-palette") {
              this.dragState.worldX = latestWpt.x;
              this.dragState.worldY = latestWpt.y;
              this._updateGhost(latestWpt);
            } else if (this.mode === "drag-comp") {
              const dist = Math.hypot(latestPointer.clientX - this.dragState.startClientX, latestPointer.clientY - this.dragState.startClientY);
              if (dist > 4) this.dragState.moved = true;
              if (this.dragState.moved) {
                this.dragState.worldX = latestWpt.x;
                this.dragState.worldY = latestWpt.y;
                this._updateGhost(latestWpt);
              }
            } else if (this.mode === "drag-board") {
              const dist = Math.hypot(latestPointer.clientX - this.dragState.startClientX, latestPointer.clientY - this.dragState.startClientY);
              if (dist > 4) this.dragState.moved = true;
              if (this.dragState.moved) {
                this.dragState.worldX = latestWpt.x;
                this.dragState.worldY = latestWpt.y;
                const bbRect = window.circuitBreadboard.getBoardRect();
                const overBb = latestWpt.x > bbRect.x && latestWpt.x < bbRect.x + bbRect.width && latestWpt.y > bbRect.y && latestWpt.y < bbRect.y + bbRect.height;
                if (this.board.pluggable && overBb) {
                  this._updateBoardGhost(latestWpt);
                } else {
                  this.ghostLayer.innerHTML = "";
                  this.hideTooltip();
                  this.dragState.evalResult = null;
                  const dx = (latestPointer.clientX - this.dragState.startClientX) / this.cam.zoom;
                  const dy = (latestPointer.clientY - this.dragState.startClientY) / this.cam.zoom;
                  this.project.boardPlacement = { mode: "free", rot: this.dragState.rot };
                  this.project.boardPos = { x: Math.round(this.dragState.origPos.x + dx), y: Math.round(this.dragState.origPos.y + dy) };
                  this.renderBoardNode();
                  this.renderWires();
                }
              }
            } else if (this.mode === "wire-draw" || this.mode === "wire-reend") {
              if (this.wirePreview && this.mode === "wire-draw") {
                const dist = Math.hypot(latestPointer.clientX - this.wirePreview.startX, latestPointer.clientY - this.wirePreview.startY);
                if (dist > 6) this.wirePreview.dragged = true;
              }
              this._updateWirePreview(latestWpt);
            } else if (this.mode === "marquee") {
              this.dragState.curWpt = latestWpt;
              const x = Math.min(this.dragState.startWpt.x, latestWpt.x);
              const y = Math.min(this.dragState.startWpt.y, latestWpt.y);
              const w = Math.abs(latestWpt.x - this.dragState.startWpt.x);
              const h = Math.abs(latestWpt.y - this.dragState.startWpt.y);
              this.ghostLayer.innerHTML = "";
              svgEl("rect", { x, y, width: w, height: h, fill: "rgba(0, 135, 143, 0.12)", stroke: "#00878f", "stroke-width": 1.4, "stroke-dasharray": "4 3" }, this.ghostLayer);
            }
          });
        }
      };

      const onPointerUp = (e) => {
        if (!this.mode) return;
        const wpt = this.screenToWorld(e.clientX, e.clientY);

        if (this.mode === "drag-palette") {
          const { type, def, evalResult } = this.dragState;
          this.ghostLayer.innerHTML = "";
          this.hideTooltip();
          if (evalResult && evalResult.valid) {
            this.callbacks.onPushHistory?.();
            const cid = `c_${Date.now().toString(36).slice(-4)}`;
            const newComp = {
              id: cid,
              type,
              x: Math.round(wpt.x),
              y: Math.round(wpt.y),
              placement: {
                mode: "breadboard",
                gx: evalResult.gx,
                gy: evalResult.gy,
                rot: evalResult.rot,
                holes: evalResult.holes
              },
              props: JSON.parse(JSON.stringify(def.defaultProps))
            };
            this.project.components.push(newComp);
            this.selectedCompIds = new Set([cid]);
            this.selectedWireId = null;
            this.markJustInserted(cid);
            this.callbacks.onSelectionChange?.([cid], null);
            this.callbacks.onStateMutated?.();
            this._notify(`Inserted ${def.name} into [${Object.values(evalResult.holes).join(", ")}]`);
          } else {
            this._notify("Cancelled insertion (drop on highlighted green holes to insert).");
          }
          this.mode = null;
          this.dragState = null;
          return;
        }

        if (this.mode === "drag-comp") {
          const { compId, moved, evalResult } = this.dragState;
          this.ghostLayer.innerHTML = "";
          this.hideTooltip();
          if (moved && evalResult) {
            if (evalResult.valid) {
              const comp = this.project.components.find((c) => c.id === compId);
              if (comp) {
                this.callbacks.onPushHistory?.();
                comp.placement = {
                  mode: "breadboard",
                  gx: evalResult.gx,
                  gy: evalResult.gy,
                  rot: evalResult.rot,
                  holes: evalResult.holes
                };
                comp.x = Math.round(wpt.x);
                comp.y = Math.round(wpt.y);
                this.callbacks.onStateMutated?.();
              }
            } else {
              this._notify(`Placement rejected: ${evalResult.reason}`);
            }
          }
          this.mode = null;
          this.dragState = null;
          return;
        }

        if (this.mode === "drag-board") {
          const { moved, evalResult } = this.dragState;
          this.ghostLayer.innerHTML = "";
          this.hideTooltip();
          if (moved) {
            this.callbacks.onPushHistory?.();
            if (evalResult && evalResult.valid) {
              this.project.boardPlacement = {
                mode: "breadboard",
                gx: evalResult.gx,
                gy: evalResult.gy,
                rot: evalResult.rot,
                holes: evalResult.holes
              };
              this._notify(`${this.board.shortName} snapped cleanly into breadboard!`);
            } else if (evalResult && !evalResult.valid) {
              this._notify(`Board placement invalid: ${evalResult.reason}`);
            }
            this.callbacks.onStateMutated?.();
          }
          this.mode = null;
          this.dragState = null;
          return;
        }

        if (this.mode === "wire-draw") {
          if (this.wirePreview?.dragged) {
            const snap = this._findNearestEndpoint(wpt);
            this.ghostLayer.innerHTML = "";
            this.hideTooltip();
            if (snap && snap.ep !== this.wirePreview.from) {
              this.callbacks.onPushHistory?.();
              this.project.wires.push({
                id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                from: this.wirePreview.from,
                to: snap.ep,
                color: this.activeWireColor
              });
              this.callbacks.onStateMutated?.();
              this._notify("Wire connected!");
            }
            this.pendingWireFrom = null;
            this.wirePreview = null;
          }
          // Otherwise stay in click-click mode (`pendingWireFrom` remains active until second click)
          this.mode = null;
          return;
        }

        if (this.mode === "wire-reend") {
          const snap = this._findNearestEndpoint(wpt);
          this.ghostLayer.innerHTML = "";
          this.hideTooltip();
          if (snap && snap.ep !== this.dragState.fixedEp) {
            const w = this.project.wires.find((x) => x.id === this.dragState.wireId);
            if (w) {
              this.callbacks.onPushHistory?.();
              w[this.dragState.moveEnd] = snap.ep;
              this.callbacks.onStateMutated?.();
              this._notify("Wire endpoint moved.");
            }
          }
          this.wirePreview = null;
          this.mode = null;
          this.dragState = null;
          return;
        }

        if (this.mode === "marquee") {
          this.ghostLayer.innerHTML = "";
          const minX = Math.min(this.dragState.startWpt.x, wpt.x);
          const maxX = Math.max(this.dragState.startWpt.x, wpt.x);
          const minY = Math.min(this.dragState.startWpt.y, wpt.y);
          const maxY = Math.max(this.dragState.startWpt.y, wpt.y);
          const hitIds = [];
          for (const comp of this.project.components) {
            const def = window.CIRCUIT_COMPONENTS[comp.type];
            const p0 = def && this._pinPosCache.get(`${comp.id}:${def.pins[0]?.id}`);
            if (p0 && p0.x >= minX && p0.x <= maxX && p0.y >= minY && p0.y <= maxY) {
              hitIds.push(comp.id);
            }
          }
          this.selectedCompIds = new Set(hitIds);
          this.callbacks.onSelectionChange?.(hitIds, null);
          this.renderScene();
          this.mode = null;
          this.dragState = null;
          return;
        }

        this.mode = null;
        this.dragState = null;
      };

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
    }
  }

  window.circuitSvgWorkbench = new SvgWorkbench();
})();
