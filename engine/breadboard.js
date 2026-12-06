/**
 * 830-Point Solderless Breadboard Coordinate, Snapping, Collision & Netlist Engine
 * Exact 2.54mm (0.1") pitch -> 18 SVG units per pitch.
 *
 * Layout:
 *  - Power rails (top +, top -, bottom +, bottom -): 50 holes each in 10 groups of 5 (200 holes)
 *  - Terminal strips: 63 columns (1..63), Top rows a..e (gy 4..8), 7.62mm DIP gap (gy 9..10), Bottom rows f..j (gy 11..15) = 630 holes
 *  - Total holes: 830
 */
(function () {
  const PITCH = 18;
  const COLS = 63;
  const BB_ORIGIN_X = 480;
  const BB_ORIGIN_Y = 260;

  const MAIN_ROWS = [
    { row: "a", gy: 4, bank: "top" },
    { row: "b", gy: 5, bank: "top" },
    { row: "c", gy: 6, bank: "top" },
    { row: "d", gy: 7, bank: "top" },
    { row: "e", gy: 8, bank: "top" },
    { row: "f", gy: 11, bank: "bot" },
    { row: "g", gy: 12, bank: "bot" },
    { row: "h", gy: 13, bank: "bot" },
    { row: "i", gy: 14, bank: "bot" },
    { row: "j", gy: 15, bank: "bot" }
  ];

  const RAIL_ROWS = [
    { prefix: "tp", label: "+", rail: "top_plus", polarity: "+", gy: 0 },
    { prefix: "tn", label: "-", rail: "top_minus", polarity: "-", gy: 1 },
    { prefix: "bp", label: "+", rail: "bot_plus", polarity: "+", gy: 18 },
    { prefix: "bn", label: "-", rail: "bot_minus", polarity: "-", gy: 19 }
  ];

  // Standard 10 groups of 5 holes = 50 holes per power rail across 63 columns
  const RAIL_GROUP_STARTS = [1, 7, 13, 19, 25, 33, 39, 45, 51, 57];

  class BreadboardEngine {
    constructor() {
      this.PITCH = PITCH;
      this.COLS = COLS;
      this.originX = BB_ORIGIN_X;
      this.originY = BB_ORIGIN_Y;
      this.holes = [];
      this.byId = new Map();
      this.byGrid = new Map();
      this._buildHoles();
    }

    _buildHoles() {
      this.holes = [];
      this.byId.clear();
      this.byGrid.clear();

      // 200 Power Rail Holes
      for (const rail of RAIL_ROWS) {
        let holeNum = 1;
        for (const startGx of RAIL_GROUP_STARTS) {
          for (let i = 0; i < 5; i++) {
            const gx = startGx + i;
            const gy = rail.gy;
            const id = `${rail.prefix}${holeNum}`;
            const hole = {
              id,
              ep: `bb:${id}`,
              kind: "rail",
              rail: rail.rail,
              polarity: rail.polarity,
              netKey: `rail:${rail.rail}`,
              col: gx + 1,
              row: rail.prefix,
              gx,
              gy,
              x: this.originX + gx * PITCH,
              y: this.originY + gy * PITCH
            };
            this.holes.push(hole);
            this.byId.set(id, hole);
            this.byGrid.set(`${gx},${gy}`, hole);
            holeNum++;
          }
        }
      }

      // 630 Main Terminal Strip Holes (63 cols x 10 rows)
      for (let c = 1; c <= COLS; c++) {
        const gx = c - 1;
        for (const r of MAIN_ROWS) {
          const id = `${r.row}${c}`;
          const hole = {
            id,
            ep: `bb:${id}`,
            kind: "main",
            bank: r.bank,
            netKey: `strip:${r.bank}:${c}`,
            col: c,
            row: r.row,
            gx,
            gy: r.gy,
            x: this.originX + gx * PITCH,
            y: this.originY + r.gy * PITCH
          };
          this.holes.push(hole);
          this.byId.set(id, hole);
          this.byGrid.set(`${gx},${r.gy}`, hole);
        }
      }
    }

    getBoardRect() {
      const padX = 28;
      const padY = 26;
      const width = (COLS - 1) * PITCH + padX * 2;
      const height = 19 * PITCH + padY * 2;
      return {
        x: this.originX - padX,
        y: this.originY - padY,
        width,
        height,
        padX,
        padY,
        gapTopY: this.originY + 8 * PITCH + PITCH * 0.6,
        gapBotY: this.originY + 11 * PITCH - PITCH * 0.6
      };
    }

    getHole(idOrEp) {
      if (!idOrEp) return null;
      const key = idOrEp.startsWith("bb:") ? idOrEp.slice(3) : idOrEp;
      return this.byId.get(key) || null;
    }

    getHoleAtGrid(gx, gy) {
      return this.byGrid.get(`${Math.round(gx)},${Math.round(gy)}`) || null;
    }

    worldToGrid(wx, wy) {
      return {
        gx: Math.round((wx - this.originX) / PITCH),
        gy: Math.round((wy - this.originY) / PITCH)
      };
    }

    gridToWorld(gx, gy) {
      return {
        x: this.originX + gx * PITCH,
        y: this.originY + gy * PITCH
      };
    }

    findNearestHole(wx, wy, maxDist = PITCH * 0.72) {
      const approx = this.worldToGrid(wx, wy);
      let best = null;
      let bestD2 = maxDist * maxDist;
      for (let dx = -2; dx <= 2; dx++) {
        for (let dy = -2; dy <= 2; dy++) {
          const h = this.getHoleAtGrid(approx.gx + dx, approx.gy + dy);
          if (!h) continue;
          const d2 = (h.x - wx) ** 2 + (h.y - wy) ** 2;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = h;
          }
        }
      }
      return best;
    }

    rotateOffset(dx, dy, rotDeg) {
      const r = ((rotDeg % 360) + 360) % 360;
      if (r === 90) return { dx: -dy, dy: dx };
      if (r === 180) return { dx: -dx, dy: -dy };
      if (r === 270) return { dx: dy, dy: -dx };
      return { dx, dy };
    }

    getOccupiedHolesSet(project, board, excludeCompId = null, excludeBoard = false) {
      const occupied = new Map();
      if (project && Array.isArray(project.components)) {
        for (const c of project.components) {
          if (c.id === excludeCompId) continue;
          if (c.placement && c.placement.mode === "breadboard" && c.placement.holes) {
            for (const [pinId, holeId] of Object.entries(c.placement.holes)) {
              if (holeId) occupied.set(holeId, `${c.id}:${pinId}`);
            }
          }
        }
      }
      if (!excludeBoard && project?.boardPlacement?.mode === "breadboard" && project.boardPlacement.holes) {
        for (const [pinId, holeId] of Object.entries(project.boardPlacement.holes)) {
          if (holeId) occupied.set(holeId, `board:${pinId}`);
        }
      }
      return occupied;
    }

    /**
     * Compute pin-to-hole mapping & validity for a component at anchor grid (gx, gy) with rotation rot.
     */
    getFootprintBox(def, gx, gy, rot, spanOverride = null) {
      const pins = def.pins || [];
      let minDx = 0, maxDx = 0, minDy = 0, maxDy = 0;
      pins.forEach((pin, idx) => {
        let lx = pin.dx ?? idx;
        const ly = pin.dy ?? 0;
        if (spanOverride && def.type === "resistor" && idx === 1) lx = spanOverride;
        minDx = Math.min(minDx, lx);
        maxDx = Math.max(maxDx, lx);
        minDy = Math.min(minDy, ly);
        maxDy = Math.max(maxDy, ly);
      });

      const pinSpanW = maxDx - minDx + 1;
      const fpW = Math.ceil(def.footprint?.size?.[0] || pinSpanW);
      const fpH = Math.ceil(def.footprint?.size?.[1] || 1);
      const hasSideProp = ["mq2", "mq135", "soil", "flame_sensor", "thermistor"].includes(def.type);
      const isInline = ["resistor", "capacitor", "transistor", "led", "rgb_led", "switch", "ldr", "ir_receiver"].includes(def.type);

      let padLeft = 0;
      let padRight = 0;
      let padUp = 0;
      let padDown = 0;

      if (def.footprint?.straddlesCenter) {
        padLeft = 1;
        padRight = 1;
        padUp = 1;
        padDown = 1;
      } else if (isInline) {
        padLeft = 0;
        padRight = 0;
        padUp = def.type === "resistor" || def.type === "switch" ? 0 : 1;
        padDown = 0;
      } else {
        const bodyW = Math.max(pinSpanW, fpW) + (hasSideProp ? 2 : 1);
        const extraW = Math.max(0, bodyW - pinSpanW);
        padLeft = Math.floor(extraW / 2);
        padRight = Math.ceil(extraW / 2) + (hasSideProp ? 1 : 0);
        // Modules stand/extend above their pin header row in both 2D & 3D
        padUp = Math.max(2, Math.min(5, fpH));
        padDown = 0;
      }

      const localCorners = [
        { x: minDx - padLeft, y: minDy - padUp },
        { x: maxDx + padRight, y: minDy - padUp },
        { x: minDx - padLeft, y: maxDy + padDown },
        { x: maxDx + padRight, y: maxDy + padDown }
      ];
      let rx1 = Infinity, rx2 = -Infinity, ry1 = Infinity, ry2 = -Infinity;
      for (const c of localCorners) {
        const off = this.rotateOffset(c.x, c.y, rot || 0);
        rx1 = Math.min(rx1, off.dx);
        rx2 = Math.max(rx2, off.dx);
        ry1 = Math.min(ry1, off.dy);
        ry2 = Math.max(ry2, off.dy);
      }
      const agx = Math.round(gx);
      const agy = Math.round(gy);
      return {
        x1: agx + rx1,
        x2: agx + rx2,
        y1: agy + ry1,
        y2: agy + ry2
      };
    }

    getExistingOccupiedBoxes(project, board, excludeCompId = null) {
      const boxes = [];
      if (project?.boardPlacement?.mode === "breadboard" && board?.pluggable) {
        const bp = project.boardPlacement;
        const leftCount = board.pins.filter((p) => p.side === "left").length;
        const span = board.breadboardSpanRows || 9;
        boxes.push({
          id: "board",
          x1: (bp.gx ?? 2) - 2,
          x2: (bp.gx ?? 2) + Math.max(10, leftCount - 1) + 2,
          y1: Math.max(0, (bp.gy ?? 5) - 1),
          y2: Math.min(19, (bp.gy ?? 5) + span + 1)
        });
      }
      if (project && Array.isArray(project.components)) {
        const defs = window.CIRCUIT_COMPONENTS || {};
        for (const c of project.components) {
          if (c.id === excludeCompId) continue;
          if (c.placement?.mode !== "breadboard") continue;
          const d = defs[c.type];
          if (!d) continue;
          const box = this.getFootprintBox(d, c.placement.gx, c.placement.gy, c.placement.rot || 0, c.props?.span);
          boxes.push({ id: c.id, ...box });
        }
      }
      return boxes;
    }

    evaluateComponentPlacement(def, gx, gy, rot, project, board, excludeCompId = null, spanOverride = null) {
      const occupied = this.getOccupiedHolesSet(project, board, excludeCompId, false);
      const existingBoxes = this.getExistingOccupiedBoxes(project, board, excludeCompId);
      const candidateBox = this.getFootprintBox(def, gx, gy, rot, spanOverride);
      const pinTargets = [];
      let allValid = true;
      let reason = "";
      const banksSeen = new Set();

      // Snap anchor onto valid grid rows cleanly: if DIP straddling center at 0/180 deg, bias gy=8 (row e) when cursor near gap
      let anchorGx = Math.round(gx);
      let anchorGy = Math.round(gy);
      if (def.footprint?.straddlesCenter && ((rot % 180) === 0)) {
        if (anchorGy >= 8 && anchorGy <= 11) {
          anchorGy = rot === 180 ? 11 : 8;
        }
      }

      for (let i = 0; i < def.pins.length; i++) {
        const pin = def.pins[i];
        let lx = pin.dx ?? i;
        let ly = pin.dy ?? 0;
        if (spanOverride && def.type === "resistor" && i === 1) lx = spanOverride;
        const off = this.rotateOffset(lx, ly, rot);
        const px = anchorGx + off.dx;
        const py = anchorGy + off.dy;
        const hole = this.getHoleAtGrid(px, py);

        let valid = true;
        let err = "";
        if (!hole) {
          valid = false;
          err = "Pin outside breadboard hole";
        } else if (occupied.has(hole.id)) {
          valid = false;
          err = `Hole ${hole.id} occupied`;
        } else if (pinTargets.some((t) => t.hole && t.hole.id === hole.id)) {
          valid = false;
          err = "Pin overlap";
        }

        if (hole && def.footprint?.straddlesCenter) {
          if (hole.kind !== "main") {
            valid = false;
            err = "DIP parts must sit on main strips";
          } else {
            banksSeen.add(`${pin.group || i}:${hole.bank}`);
          }
        }

        if (!valid) {
          allValid = false;
          if (!reason) reason = err;
        }

        const world = hole ? { x: hole.x, y: hole.y } : this.gridToWorld(px, py);
        pinTargets.push({
          pinId: pin.id,
          label: pin.label,
          gx: px,
          gy: py,
          x: world.x,
          y: world.y,
          hole,
          valid
        });
      }

      // Check DIP center ravine spanning when straddlesCenter is true (groups 'a' and 'b' should be on opposite banks)
      if (allValid && def.footprint?.straddlesCenter) {
        const groupBanks = new Map();
        for (let i = 0; i < def.pins.length; i++) {
          const pin = def.pins[i];
          const t = pinTargets[i];
          if (t.hole && pin.group) {
            if (!groupBanks.has(pin.group)) groupBanks.set(pin.group, new Set());
            groupBanks.get(pin.group).add(t.hole.bank);
          }
        }
        if (groupBanks.has("a") && groupBanks.has("b")) {
          const ba = [...groupBanks.get("a")][0];
          const bb = [...groupBanks.get("b")][0];
          if (ba === bb) {
            allValid = false;
            reason = "Bridge DIP component across the center gap";
            pinTargets.forEach((t) => { t.valid = false; });
          }
        }
      }

      // Check physical body overlap against adjacent components or plugged MCU!
      if (allValid) {
        for (const box of existingBoxes) {
          const overlapsX = candidateBox.x1 <= box.x2 && candidateBox.x2 >= box.x1;
          const overlapsY = candidateBox.y1 <= box.y2 && candidateBox.y2 >= box.y1;
          if (overlapsX && overlapsY) {
            allValid = false;
            reason = "Keep spacing clear of nearby board/sensor";
            pinTargets.forEach((t) => { t.valid = false; });
            break;
          }
        }
      }

      const holes = {};
      pinTargets.forEach((t) => {
        if (t.hole) holes[t.pinId] = t.hole.id;
      });

      return {
        valid: allValid,
        reason,
        gx: anchorGx,
        gy: anchorGy,
        rot: ((rot % 360) + 360) % 360,
        pinTargets,
        holes
      };
    }

    /**
     * Evaluate snapping a pluggable MCU board (ESP32, ESP8266, Pico) directly onto breadboard holes!
     */
    evaluateBoardPlacement(board, gx, gy, rot, project) {
      if (!board || !board.pluggable) {
        return { valid: false, reason: "This board sits beside the breadboard", pinTargets: [], holes: {} };
      }
      const leftPins = board.pins.filter((p) => p.side === "left");
      const rightPins = board.pins.filter((p) => p.side === "right");
      const span = board.breadboardSpanRows || 9;
      const occupied = this.getOccupiedHolesSet(project, board, null, true);

      let anchorGx = Math.round(gx);
      let anchorGy = Math.round(gy);
      // Keep top row in upper main bank so bottom row lands in lower main bank across the DIP gap!
      if (rot === 0 || rot === 180) {
        if (anchorGy < 4) anchorGy = 4;
        if (anchorGy + span > 15) anchorGy = 15 - span;
        if (anchorGy > 8) anchorGy = 8;
      }

      const pinTargets = [];
      let allValid = true;
      let reason = "";

      const addRow = (pins, localY) => {
        pins.forEach((pin, i) => {
          const off = this.rotateOffset(i, localY, rot);
          const px = anchorGx + off.dx;
          const py = anchorGy + off.dy;
          const hole = this.getHoleAtGrid(px, py);
          let valid = true;
          let err = "";
          if (!hole || hole.kind !== "main") {
            valid = false;
            err = "Board pins must land in main strips";
          } else if (occupied.has(hole.id)) {
            valid = false;
            err = `Hole ${hole.id} occupied`;
          }
          if (!valid) {
            allValid = false;
            if (!reason) reason = err;
          }
          const world = hole ? { x: hole.x, y: hole.y } : this.gridToWorld(px, py);
          pinTargets.push({ pinId: pin.id, label: pin.label, gx: px, gy: py, x: world.x, y: world.y, hole, valid });
        });
      };

      addRow(leftPins, 0);
      addRow(rightPins, span);

      const holes = {};
      pinTargets.forEach((t) => { if (t.hole) holes[t.pinId] = t.hole.id; });

      return {
        valid: allValid,
        reason,
        gx: anchorGx,
        gy: anchorGy,
        rot: ((rot % 360) + 360) % 360,
        pinTargets,
        holes
      };
    }

    /**
     * Find a clean open spot on the 830-point breadboard for auto-insertion (click-to-add or migration).
     * Alternates safely between top bank (rows c/d) and bottom bank (rows i/j) so tall modules never cross the center gap.
     */
    findAutoSlot(def, project, board, preferredCol = 12, excludeCompId = null) {
      const fpH = Math.ceil(def.footprint?.size?.[1] || 1);
      const isTall = fpH >= 3 && !def.footprint?.straddlesCenter;
      const rowTry = def.footprint?.straddlesCenter
        ? [8]
        : isTall
          ? [7, 15, 6, 14, 8, 13]
          : [6, 14, 7, 15, 5, 13, 4, 12];
      const rotTry = def.footprint?.rotatable === false ? [0] : [0, 180, 90, 270];

      // First pass: clean spacing (step 2 -> 1) at default orientation (0 deg)
      for (const rot of rotTry) {
        const rows = rot === 180 ? [11, 4, 12, 5] : rowTry;
        for (const step of [2, 1]) {
          for (let colOffset = 0; colOffset < 59; colOffset += step) {
            const gx = ((preferredCol + colOffset - 1) % 59) + 1;
            for (const gy of rows) {
              const res = this.evaluateComponentPlacement(def, gx, gy, rot, project, board, excludeCompId);
              if (res.valid) return res;
            }
          }
        }
      }
      return null;
    }

    /**
     * Detect and cleanly re-align any overlapping breadboard components without touching already-valid placements.
     */
    repackOverlappingComponents(project, board) {
      if (!project || !Array.isArray(project.components)) return false;
      const defs = window.CIRCUIT_COMPONENTS || {};
      const prefStart = board?.pluggable && project.boardPlacement?.mode === "breadboard" ? 19 : 3;
      let changed = false;

      for (const comp of project.components) {
        const def = defs[comp.type];
        if (!def) continue;
        if (comp.placement?.mode !== "breadboard") continue;
        const evalCur = this.evaluateComponentPlacement(
          def,
          comp.placement.gx,
          comp.placement.gy,
          comp.placement.rot || 0,
          project,
          board,
          comp.id,
          comp.props?.span
        );
        if (!evalCur.valid) {
          const slot = this.findAutoSlot(def, project, board, prefStart, comp.id);
          if (slot) {
            comp.placement = { mode: "breadboard", gx: slot.gx, gy: slot.gy, rot: slot.rot, holes: slot.holes };
            const w = this.gridToWorld(slot.gx, slot.gy);
            comp.x = w.x;
            comp.y = w.y;
            changed = true;
          }
        }
      }
      return changed;
    }

    /**
     * Union-Find Breadboard Netlist Solver.
     * Merges:
     *   - Breadboard strips & rails (strip:top:col, strip:bot:col, rail:top_plus, ...)
     *   - Wires (wire.from <-> wire.to)
     *   - Pluggable MCU pins seated in breadboard holes (board:<pinId> <-> bb:<holeId>)
     *   - Component pins seated in breadboard holes (compId:pinId <-> bb:<holeId>)
     *   - Closed buttons/switches (if props.pressed / props.on)
     * Also tracks resistive bridges (resistor components) for simplified current/LED protection checks.
     */
    buildNetlist(project, board) {
      const parent = new Map();
      const find = (x) => {
        if (!parent.has(x)) parent.set(x, x);
        let root = x;
        while (parent.get(root) !== root) root = parent.get(root);
        let cur = x;
        while (cur !== root) {
          const nxt = parent.get(cur);
          parent.set(cur, root);
          cur = nxt;
        }
        return root;
      };
      const union = (a, b) => {
        if (!a || !b) return;
        const ra = find(a);
        const rb = find(b);
        if (ra !== rb) parent.set(rb, ra);
      };

      // Map hole eps into their strip/rail net
      if (project && Array.isArray(project.components)) {
        for (const comp of project.components) {
          if (comp.placement?.mode === "breadboard" && comp.placement.holes) {
            for (const [pinId, holeId] of Object.entries(comp.placement.holes)) {
              const h = this.getHole(holeId);
              if (h) {
                union(`${comp.id}:${pinId}`, h.netKey);
                union(`${comp.id}:${pinId}`, `bb:${h.id}`);
              }
            }
          }
          // Internal short on closed tactile button / slide switch
          if (comp.type === "button") {
            union(`${comp.id}:sig`, `${comp.id}:sig2`);
            union(`${comp.id}:gnd`, `${comp.id}:gnd2`);
            if (comp.props?.pressed) {
              union(`${comp.id}:sig`, `${comp.id}:gnd`);
            }
          } else if (comp.type === "switch") {
            if (comp.props?.on) union(`${comp.id}:out`, `${comp.id}:vcc`);
            else union(`${comp.id}:out`, `${comp.id}:gnd`);
          }
        }
      }

      // Pluggable board holes
      if (project?.boardPlacement?.mode === "breadboard" && project.boardPlacement.holes) {
        for (const [pinId, holeId] of Object.entries(project.boardPlacement.holes)) {
          const h = this.getHole(holeId);
          if (h) {
            union(`board:${pinId}`, h.netKey);
            union(`board:${pinId}`, `bb:${h.id}`);
          }
        }
      }

      // Wires
      if (project && Array.isArray(project.wires)) {
        for (const w of project.wires) {
          const fHole = w.from.startsWith("bb:") ? this.getHole(w.from) : null;
          const tHole = w.to.startsWith("bb:") ? this.getHole(w.to) : null;
          if (fHole) union(w.from, fHole.netKey);
          if (tHole) union(w.to, tHole.netKey);
          union(w.from, w.to);
        }
      }

      // Passive resistor edges (series bridge)
      const resistorBridges = [];
      if (project && Array.isArray(project.components)) {
        for (const comp of project.components) {
          if (comp.type === "resistor") {
            resistorBridges.push({
              compId: comp.id,
              ohms: Math.max(1, Number(comp.props?.ohms || 220)),
              ep1: `${comp.id}:p1`,
              ep2: `${comp.id}:p2`
            });
          }
        }
      }

      // Collect members per net root
      const membersByRoot = new Map();
      for (const node of parent.keys()) {
        const r = find(node);
        if (!membersByRoot.has(r)) membersByRoot.set(r, []);
        membersByRoot.get(r).push(node);
      }

      const getConnectedBoardPins = (ep) => {
        const root = find(ep);
        const list = membersByRoot.get(root) || [];
        const out = [];
        for (const m of list) {
          if (m.startsWith("board:") && board) {
            const pid = m.slice(6);
            const bp = board.pins.find((p) => p.id === pid);
            if (bp) out.push(bp);
          }
        }
        return out;
      };

      /**
       * Traverse resistor bridges to see reachable board pins + total series resistance.
       */
      const resolveWithResistors = (ep) => {
        const directPins = getConnectedBoardPins(ep);
        if (directPins.length > 0) {
          return directPins.map((pin) => ({ pin, seriesOhms: 0 }));
        }
        const results = [];
        const visitedRoots = new Set([find(ep)]);
        const queue = [{ root: find(ep), ohms: 0 }];
        while (queue.length > 0) {
          const { root, ohms } = queue.shift();
          for (const br of resistorBridges) {
            const r1 = find(br.ep1);
            const r2 = find(br.ep2);
            let nextRoot = null;
            if (r1 === root && !visitedRoots.has(r2)) nextRoot = r2;
            else if (r2 === root && !visitedRoots.has(r1)) nextRoot = r1;
            if (nextRoot) {
              visitedRoots.add(nextRoot);
              const nextOhms = ohms + br.ohms;
              const bps = (membersByRoot.get(nextRoot) || [])
                .filter((m) => m.startsWith("board:") && board)
                .map((m) => board.pins.find((p) => p.id === m.slice(6)))
                .filter(Boolean);
              if (bps.length > 0) {
                bps.forEach((pin) => results.push({ pin, seriesOhms: nextOhms }));
              } else {
                queue.push({ root: nextRoot, ohms: nextOhms });
              }
            }
          }
        }
        return results;
      };

      const getRailStates = (simPinStates) => {
        const railStates = {};
        if (!board) return railStates;
        for (const rail of RAIL_ROWS) {
          const rKey = `rail:${rail.rail}`;
          const bps = getConnectedBoardPins(rKey);
          let status = "floating";
          let label = "";
          const hasGnd = bps.some((p) => p.type === "gnd");
          const hasPwr = bps.some((p) => p.type === "pwr");
          const highGpio = bps.find((p) => p.gpio !== undefined && simPinStates?.[String(p.gpio)]?.value > 0);
          if (hasGnd && hasPwr) {
            status = "short";
            label = "SHORT (+ / GND)";
          } else if (hasPwr) {
            const pwrPin = bps.find((p) => p.type === "pwr");
            status = "pwr";
            label = `${pwrPin.voltage || board.voltage}V`;
          } else if (hasGnd) {
            status = "gnd";
            label = "GND (0V)";
          } else if (highGpio) {
            status = "high";
            label = `${board.voltage}V`;
          }
          railStates[rail.rail] = { status, label };
        }
        return railStates;
      };

      return {
        find,
        membersByRoot,
        getConnectedBoardPins,
        resolveWithResistors,
        getRailStates
      };
    }

    /**
     * Compute clean orthogonal Manhattan SVG polyline points avoiding MCU chips and component bodies.
     */
    computeOrthogonalPath(p1, p2, laneIdx = 0, obstacles = []) {
      const segHitsBox = (a, b, box) => {
        const minX = Math.min(a.x, b.x);
        const maxX = Math.max(a.x, b.x);
        const minY = Math.min(a.y, b.y);
        const maxY = Math.max(a.y, b.y);
        return maxX > box.x + 3 && minX < box.x + box.w - 3 && maxY > box.y + 3 && minY < box.y + box.h - 3;
      };

      const scorePath = (pts) => {
        let hits = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          for (const box of obstacles) {
            if (segHitsBox(pts[i], pts[i + 1], box)) hits++;
          }
        }
        return hits;
      };

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const straight = [{ x: p1.x, y: p1.y }, { x: p2.x, y: p2.y }];
      if ((Math.abs(dx) < 2 || Math.abs(dy) < 2) && scorePath(straight) === 0) {
        return straight;
      }

      const laneOffset = ((laneIdx % 7) - 3) * 6;
      const midX = (p1.x + p2.x) / 2 + laneOffset;
      const midY = (p1.y + p2.y) / 2 + laneOffset;
      const outerYTop = this.originY - 34 - (laneIdx % 6) * 7;
      const outerYBot = this.originY + 19 * PITCH + 34 + (laneIdx % 6) * 7;
      const gapY = this.originY + 9.5 * PITCH + ((laneIdx % 3) - 1) * 4;
      const outerXLeft = this.originX - 38 - (laneIdx % 4) * 7;
      const outerXRight = this.originX + (COLS - 1) * PITCH + 38 + (laneIdx % 4) * 7;

      const candidates = [
        [{ x: p1.x, y: p1.y }, { x: midX, y: p1.y }, { x: midX, y: p2.y }, { x: p2.x, y: p2.y }],
        [{ x: p1.x, y: p1.y }, { x: p1.x, y: midY }, { x: p2.x, y: midY }, { x: p2.x, y: p2.y }],
        [{ x: p1.x, y: p1.y }, { x: p1.x, y: outerYTop }, { x: p2.x, y: outerYTop }, { x: p2.x, y: p2.y }],
        [{ x: p1.x, y: p1.y }, { x: p1.x, y: outerYBot }, { x: p2.x, y: outerYBot }, { x: p2.x, y: p2.y }],
        [{ x: p1.x, y: p1.y }, { x: p1.x, y: gapY }, { x: p2.x, y: gapY }, { x: p2.x, y: p2.y }],
        [{ x: p1.x, y: p1.y }, { x: outerXLeft, y: p1.y }, { x: outerXLeft, y: p2.y }, { x: p2.x, y: p2.y }],
        [{ x: p1.x, y: p1.y }, { x: outerXRight, y: p1.y }, { x: outerXRight, y: p2.y }, { x: p2.x, y: p2.y }]
      ];

      // Add explicit perimeter detours around any obstacle intersecting direct span
      const spanMinX = Math.min(p1.x, p2.x);
      const spanMaxX = Math.max(p1.x, p2.x);
      const spanMinY = Math.min(p1.y, p2.y);
      const spanMaxY = Math.max(p1.y, p2.y);
      for (const box of obstacles) {
        if (spanMaxX > box.x && spanMinX < box.x + box.w && spanMaxY > box.y && spanMinY < box.y + box.h) {
          const topClear = box.y - 12 - (laneIdx % 4) * 6;
          const botClear = box.y + box.h + 12 + (laneIdx % 4) * 6;
          const leftClear = box.x - 12 - (laneIdx % 4) * 6;
          const rightClear = box.x + box.w + 12 + (laneIdx % 4) * 6;
          candidates.push(
            [{ x: p1.x, y: p1.y }, { x: p1.x, y: topClear }, { x: p2.x, y: topClear }, { x: p2.x, y: p2.y }],
            [{ x: p1.x, y: p1.y }, { x: p1.x, y: botClear }, { x: p2.x, y: botClear }, { x: p2.x, y: p2.y }],
            [{ x: p1.x, y: p1.y }, { x: leftClear, y: p1.y }, { x: leftClear, y: p2.y }, { x: p2.x, y: p2.y }],
            [{ x: p1.x, y: p1.y }, { x: rightClear, y: p1.y }, { x: rightClear, y: p2.y }, { x: p2.x, y: p2.y }]
          );
        }
      }

      const pathLength = (pts) => pts.slice(1).reduce((sum, p, i) => sum + Math.abs(p.x - pts[i].x) + Math.abs(p.y - pts[i].y), 0);
      const scored = candidates.map((pts) => ({
        pts,
        s: scorePath(pts) * 100000 + pathLength(pts)
      }));
      scored.sort((a, b) => a.s - b.s);
      return scored[0].pts;
    }
  }

  window.circuitBreadboard = new BreadboardEngine();
})();
