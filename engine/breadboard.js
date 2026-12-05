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
        const off = this.rotateOffset(lx, ly, rot);
        minDx = Math.min(minDx, off.dx);
        maxDx = Math.max(maxDx, off.dx);
        minDy = Math.min(minDy, off.dy);
        maxDy = Math.max(maxDy, off.dy);
      });
      // Include physical sensor module width/height padding in grid units so sensor housings never collide!
      const isCompact = ["resistor", "capacitor", "transistor", "led", "button", "switch", "ldr"].includes(def.type);
      const bodyW = Math.max(maxDx - minDx + 1, Math.ceil((def.footprint?.size?.[0] || 2) * 0.85));
      const padLeft = isCompact ? 0 : Math.floor((bodyW - (maxDx - minDx + 1)) / 2);
      const padRight = isCompact ? 0 : Math.ceil((bodyW - (maxDx - minDx + 1)) / 2);
      const padUp = isCompact ? 0 : 1;
      const padDown = isCompact ? 0 : 1;
      return {
        x1: Math.round(gx) + minDx - padLeft,
        x2: Math.round(gx) + maxDx + padRight,
        y1: Math.round(gy) + minDy - padUp,
        y2: Math.round(gy) + maxDy + padDown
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
          x1: (bp.gx ?? 2) - 1,
          x2: (bp.gx ?? 2) + Math.max(10, leftCount),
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
     */
    findAutoSlot(def, project, board, preferredCol = 12) {
      const rowTry = def.footprint?.straddlesCenter ? [8] : [6, 13, 5, 14, 7, 12];
      // Sweep well-spaced columns first (step 3) so sensors breathe cleanly without crowding, then fine scan
      for (const step of [3, 1]) {
        for (let colOffset = 0; colOffset < 56; colOffset += step) {
          const gx = ((preferredCol + colOffset - 1) % 55) + 2;
          for (const gy of rowTry) {
            const res = this.evaluateComponentPlacement(def, gx, gy, 0, project, board);
            if (res.valid) return res;
          }
        }
      }
      // Emergency pin-only check if breadboard is very dense
      return null;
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
     * Compute clean orthogonal Manhattan SVG polyline points avoiding component bodies where possible.
     */
    computeOrthogonalPath(p1, p2, laneIdx = 0, obstacles = []) {
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      if (Math.abs(dx) < 2 || Math.abs(dy) < 2) {
        return [{ x: p1.x, y: p1.y }, { x: p2.x, y: p2.y }];
      }

      const laneOffset = ((laneIdx % 7) - 3) * 8;
      // Candidate L/Z routes: Z-horizontal-first, Z-vertical-first, or outside-route if blocked
      const midX = (p1.x + p2.x) / 2 + laneOffset;
      const midY = (p1.y + p2.y) / 2 + laneOffset;

      const zH = [
        { x: p1.x, y: p1.y },
        { x: midX, y: p1.y },
        { x: midX, y: p2.y },
        { x: p2.x, y: p2.y }
      ];
      const zV = [
        { x: p1.x, y: p1.y },
        { x: p1.x, y: midY },
        { x: p2.x, y: midY },
        { x: p2.x, y: p2.y }
      ];

      const segHitsBox = (a, b, box) => {
        const minX = Math.min(a.x, b.x);
        const maxX = Math.max(a.x, b.x);
        const minY = Math.min(a.y, b.y);
        const maxY = Math.max(a.y, b.y);
        return maxX > box.x + 4 && minX < box.x + box.w - 4 && maxY > box.y + 4 && minY < box.y + box.h - 4;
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

      const hHits = scorePath(zH);
      const vHits = scorePath(zV);
      const pathLength = (pts) => pts.slice(1).reduce((sum, p, i) => sum + Math.abs(p.x - pts[i].x) + Math.abs(p.y - pts[i].y), 0);
      const directRoutes = [
        { pts: zH, score: hHits * 100000 + pathLength(zH) },
        { pts: zV, score: vHits * 100000 + pathLength(zV) }
      ].sort((a, b) => a.score - b.score);
      if (directRoutes[0].score < 100000) return directRoutes[0].pts;

      // Try routing above/below top or bottom rails cleanly
      const outerYTop = this.originY - 36 - (laneIdx % 5) * 9;
      const outerYBot = this.originY + 19 * PITCH + 36 + (laneIdx % 5) * 9;
      const zTop = [
        { x: p1.x, y: p1.y },
        { x: p1.x, y: outerYTop },
        { x: p2.x, y: outerYTop },
        { x: p2.x, y: p2.y }
      ];
      const zBot = [
        { x: p1.x, y: p1.y },
        { x: p1.x, y: outerYBot },
        { x: p2.x, y: outerYBot },
        { x: p2.x, y: p2.y }
      ];

      const candidates = [
        { pts: zH, s: hHits * 100000 + pathLength(zH) },
        { pts: zV, s: vHits * 100000 + pathLength(zV) },
        { pts: zTop, s: scorePath(zTop) * 100000 + pathLength(zTop) },
        { pts: zBot, s: scorePath(zBot) * 100000 + pathLength(zBot) }
      ].sort((a, b) => a.s - b.s);

      return candidates[0].pts;
    }
  }

  window.circuitBreadboard = new BreadboardEngine();
})();
