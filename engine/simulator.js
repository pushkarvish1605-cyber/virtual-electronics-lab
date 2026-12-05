class CircuitSimulator {
  constructor() {
    this.isRunning = false;
    this.abortController = null;
    this.pinStates = {};
    this.audioCtx = null;
    this.oscillator = null;
    this.subOsc = null;
    this.filterNode = null;
    this.gainNode = null;
    this.muted = false;
    this.toneTimers = new Map();
    this._cachedNetlist = null;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) this.stopAudio();
  }

  /**
   * Synchronously unlock Web Audio inside a user click gesture so real buzzer sounds always play cleanly.
   */
  unlockAudio() {
    if (this.muted) return;
    try {
      if (!this.audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.audioCtx = new AC();
      }
      if (this.audioCtx && this.audioCtx.state === "suspended") {
        this.audioCtx.resume();
      }
    } catch (_) {}
  }

  testBuzzerTone(freq = 880, durationMs = 260) {
    if (this.muted) return;
    this.unlockAudio();
    this.updateBuzzerAudio(true, freq);
    setTimeout(() => {
      if (!this.isRunning) this.stopAudio();
    }, durationMs);
  }

  resetPins(board) {
    this.pinStates = {};
    this._cachedNetlist = null;
    if (!board) return;
    for (const pin of board.pins) {
      if (pin.gpio !== undefined) {
        this.pinStates[String(pin.gpio)] = {
          mode: "INPUT",
          value: 0,
          pwm: 0
        };
      }
    }
  }

  invalidateNetlist() {
    this._cachedNetlist = null;
  }

  getNetlist(project, board) {
    if (window.circuitBreadboard) {
      return window.circuitBreadboard.buildNetlist(project, board);
    }
    return null;
  }

  getPinByEndpoint(project, board, endpoint) {
    const [owner, pinId] = endpoint.split(":");
    if (owner === "board") {
      return { owner: "board", pin: board.pins.find((p) => p.id === pinId) };
    }
    if (owner === "bb") {
      return { owner: "bb", hole: window.circuitBreadboard?.getHole(pinId) };
    }
    const comp = project.components.find((c) => c.id === owner);
    return { owner, comp, pinId };
  }

  findConnectedBoardPins(project, board, compId, compPinId) {
    const net = this.getNetlist(project, board);
    const target = `${compId}:${compPinId}`;
    if (net) {
      const viaNet = net.getConnectedBoardPins(target);
      if (viaNet.length > 0) return viaNet;
    }
    const results = [];
    for (const wire of project.wires) {
      let other = null;
      if (wire.from === target) other = wire.to;
      else if (wire.to === target) other = wire.from;
      if (other && other.startsWith("board:")) {
        const boardPinId = other.split(":")[1];
        const bp = board.pins.find((p) => p.id === boardPinId);
        if (bp) results.push(bp);
      }
    }
    return results;
  }

  findComponentOnGpio(project, board, gpioKey, compType, preferredPinIds) {
    const net = this.getNetlist(project, board);
    for (const comp of project.components) {
      if (compType && comp.type !== compType) continue;
      for (const pinId of preferredPinIds) {
        const ep = `${comp.id}:${pinId}`;
        let connected = [];
        if (net) {
          connected = net.resolveWithResistors(ep).map((r) => r.pin);
        } else {
          connected = this.findConnectedBoardPins(project, board, comp.id, pinId);
        }
        if (connected.some((bp) => String(bp.gpio) === String(gpioKey))) {
          return comp;
        }
      }
    }
    return null;
  }

  analyzeCircuit(project, board) {
    const issues = [];
    const riskCompIds = new Set();
    const fireCompIds = new Set();
    if (!board || !project) return issues;

    const net = this.getNetlist(project, board);
    const is3v3Board = Number(board.voltage || 3.3) <= 3.6;
    const boardPinsFor = (endpoint) => net
      ? net.resolveWithResistors(endpoint).map((entry) => entry.pin)
      : this.findConnectedBoardPins(project, board, endpoint.split(":")[0], endpoint.split(":")[1]);

    // 1. Direct & breadboard rail short-circuit + voltage rail collision detection (FIRE / HEAT HAZARD)
    if (net) {
      for (const [, members] of net.membersByRoot.entries()) {
        const boardPins = members
          .filter((m) => m.startsWith("board:"))
          .map((m) => board.pins.find((p) => p.id === m.slice(6)))
          .filter(Boolean);
        const pwrPins = boardPins.filter((p) => p.type === "pwr");
        const hasGnd = boardPins.find((p) => p.type === "gnd");
        const gpios = boardPins.filter((p) => p.gpio !== undefined);

        if (pwrPins.length > 0 && hasGnd) {
          const hasPwr = pwrPins[0];
          issues.push({
            level: "err",
            risk: "FIRE / SHORT CIRCUIT",
            text: `🔥 CRITICAL SHORT RISK: ${hasPwr.label} (${hasPwr.voltage}V) is shorted directly to ${hasGnd.label}. Disconnect power before continuing; excessive current can overheat wires, traces, or the board.`
          });
          members.forEach((m) => { if (!m.startsWith("board:") && !m.startsWith("bb:")) fireCompIds.add(m.split(":")[0]); });
        }

        const distinctVoltages = new Set(pwrPins.map((p) => Number(p.voltage || 3.3)));
        if (distinctVoltages.size > 1) {
          issues.push({
            level: "err",
            risk: "RAIL COLLISION",
            text: `🔥 SUPPLY RAIL COLLISION: ${pwrPins.map((p) => p.label).join(" & ")} are joined together. Connecting different voltage rails can damage the board or connected components.`
          });
        }

        const highVoltPwr = pwrPins.find((p) => Number(p.voltage) >= 4.5);
        if (highVoltPwr && gpios.length > 0 && is3v3Board) {
          issues.push({
            level: "err",
            risk: "OVER-VOLTAGE BURN",
            text: `🔥 CHIP BURN RISK: ${highVoltPwr.label} (${highVoltPwr.voltage}V) is wired directly to 3.3V GPIO ${gpios[0].label}. Feeding >3.6V into a 3.3V microcontroller pin can cause permanent chip damage!`
          });
        } else if (pwrPins.length > 0 && gpios.length > 0) {
          issues.push({
            level: "warn",
            risk: "PIN SHORT RISK",
            text: `⚠ PIN CONTENTION RISK: ${pwrPins[0].label} is tied directly to ${gpios[0].label} without a series resistor — driving this GPIO LOW creates a supply short.`
          });
        }

        if (gpios.length > 1) {
          issues.push({
            level: "warn",
            risk: "GPIO CONTENTION",
            text: `⚠ BUS / GPIO CONTENTION: ${gpios.map((g) => g.label).join(" & ")} share the same breadboard net — output collisions can overheat GPIO drivers.`
          });
        }
      }
    }

    // 2. Per-component electrical, thermal, polarity & fire safety checks
    for (const comp of project.components) {
      const def = window.CIRCUIT_COMPONENTS[comp.type];
      if (!def) continue;

      const supplyPin = def.pins.find((p) => ["vcc", "vin", "supply"].includes(p.id));
      const supplyBoardPin = supplyPin && boardPinsFor(`${comp.id}:${supplyPin.id}`).find((p) => p.type === "pwr");
      const signalPins = def.pins.filter((p) => !["vcc", "vin", "supply", "gnd", "gnd2", "nc", "pos", "neg"].includes(p.id));

      if (is3v3Board && supplyBoardPin?.voltage >= 4.5) {
        const signalPaths = signalPins.flatMap((pin) => {
          const endpoint = `${comp.id}:${pin.id}`;
          return net
            ? net.resolveWithResistors(endpoint)
            : this.findConnectedBoardPins(project, board, comp.id, pin.id).map((connectedPin) => ({ pin: connectedPin, seriesOhms: 0 }));
        });
        const gpioPaths = signalPaths.filter((path) => path.pin.gpio !== undefined);
        const groundPaths = signalPaths.filter((path) => path.pin.type === "gnd");
        const hasDirectGpioSignal = gpioPaths.some((path) => path.seriesOhms === 0);
        const hasDividerPath = gpioPaths.some((gpio) => gpio.seriesOhms > 0 && groundPaths.some((gnd) => gnd.seriesOhms > gpio.seriesOhms));
        if (comp.type === "rfid") {
          riskCompIds.add(comp.id);
          fireCompIds.add(comp.id);
          issues.push({
            level: "err",
            risk: "OVER-VOLTAGE",
            text: `🔥 3.3V MODULE OVER-VOLTAGE: ${def.name} is strictly 3.3V — powering it from ${supplyBoardPin.label} (${supplyBoardPin.voltage}V) will burn the IC!`
          });
        } else if (hasDirectGpioSignal) {
          riskCompIds.add(comp.id);
          issues.push({
            level: "warn",
            risk: "OVER-VOLTAGE",
            text: `⚡ 5V → 3.3V SIGNAL RISK: ${def.name} is powered from ${supplyBoardPin.label} (${supplyBoardPin.voltage}V) and has a direct signal path to a 3.3V GPIO. Add a correctly sized divider or level shifter.`
          });
        } else if (gpioPaths.length > 0 && !hasDividerPath) {
          riskCompIds.add(comp.id);
          issues.push({
            level: "warn",
            risk: "OVER-VOLTAGE CHECK",
            text: `⚡ CHECK 5V SIGNAL SCALING: ${def.name} reaches a 3.3V GPIO through resistance, but a series resistor alone does not guarantee a safe logic voltage. Confirm a divider or level shifter is present.`
          });
        }
      }

      if (comp.type === "dcmotor" || comp.type === "stepper") {
        const signalToGpio = signalPins.some((pin) => boardPinsFor(`${comp.id}:${pin.id}`).some((p) => p.gpio !== undefined));
        if (signalToGpio && project.components.every((c) => c.type !== "transistor")) {
          riskCompIds.add(comp.id);
          issues.push({
            level: "warn",
            risk: "OVER-CURRENT / FLYBACK",
            text: `🌡️ MOTOR HEAT & FLYBACK RISK: ${def.name} draws heavy current + inductive spikes. Use a transistor/H-bridge driver + flyback diode instead of driving directly from GPIO.`
          });
        }
      }

      if (comp.type === "servo" && supplyPin) {
        const supplyIsBoardRail = boardPinsFor(`${comp.id}:${supplyPin.id}`).some((p) => p.type === "pwr" && p.voltage < 4.5);
        if (supplyIsBoardRail) {
          issues.push({
            level: "warn",
            risk: "BROWN-OUT HEAT",
            text: "🌡️ REGULATOR LOAD WARNING: Driving a servo motor from the 3.3V regulator rail can cause brownout resets or overheat the onboard LDO. Use 5V VIN/external supply with common GND."
          });
        }
      }

      // Resistor thermal wattage hazard check (1/4W = 250 mW limit)
      if (comp.type === "resistor") {
        const ohms = Math.max(1, Number(comp.props?.ohms || 220));
        const p1 = this.getEndpointVoltageLevel(project, board, comp.id, "p1");
        const p2 = this.getEndpointVoltageLevel(project, board, comp.id, "p2");
        if ((p1.isPwr && p2.isGnd) || (p2.isPwr && p1.isGnd)) {
          const v = Math.max(p1.supplyV || 3.3, p2.supplyV || 3.3);
          const powerMw = Math.round(((v * v) / ohms) * 1000);
          if (powerMw > 250) {
            riskCompIds.add(comp.id);
            fireCompIds.add(comp.id);
            issues.push({
              level: "err",
              risk: "THERMAL / FIRE RISK",
              text: `🔥 RESISTOR OVERHEAT (${powerMw} mW > 250 mW rating): ${ohms}Ω directly across ${v}V will smoke or burn! Use >= ${Math.ceil((v * v) / 0.25)}Ω.`
            });
          }
        }
      }

      // Electrolytic capacitor reverse polarity hazard
      if (comp.type === "capacitor" && (comp.props?.kind || "electrolytic") === "electrolytic") {
        const pos = this.getEndpointVoltageLevel(project, board, comp.id, "pos");
        const neg = this.getEndpointVoltageLevel(project, board, comp.id, "neg");
        if (pos.isGnd && neg.isPwr) {
          riskCompIds.add(comp.id);
          fireCompIds.add(comp.id);
          issues.push({
            level: "err",
            risk: "REVERSE POLARITY",
            text: `🔥 CAPACITOR POLARITY HAZARD: Electrolytic capacitor (${comp.id}) has (+) wired to GND and (−) to ${neg.supplyV}V, risking overheating and venting!`
          });
        }
      }

      if (net && comp.placement?.mode === "breadboard" && comp.placement.holes) {
        const pinEntries = Object.entries(comp.placement.holes);
        if (pinEntries.length === 2 && !["button", "switch"].includes(comp.type)) {
          const [p1, p2] = pinEntries;
          if (net.find(`${comp.id}:${p1[0]}`) === net.find(`${comp.id}:${p2[0]}`)) {
            riskCompIds.add(comp.id);
            issues.push({
              level: "err",
              risk: "SHORTED LEGS",
              text: `⚡ SHORTED LEGS: ${def.name} pins (${p1[1]} & ${p2[1]}) share the same vertical 5-hole breadboard strip — rotate (R) to span across columns!`
            });
          }
        }
      }

      const gndPin = def.pins.find((p) => p.id === "gnd" || p.id === "cat" || p.id === "neg");
      if (gndPin) {
        const ep = `${comp.id}:${gndPin.id}`;
        const gndResolved = net ? net.resolveWithResistors(ep) : this.findConnectedBoardPins(project, board, comp.id, gndPin.id).map((p) => ({ pin: p, seriesOhms: 0 }));
        const hasAnyConn = net
          ? (net.membersByRoot.get(net.find(ep))?.length || 0) > 1
          : gndResolved.length > 0;
        if (!hasAnyConn) {
          issues.push({ level: "warn", risk: "WIRING", text: `🔌 ${def.name} (${comp.id}) needs a GND (${gndPin.label}) return wire.` });
        }
      }

      if (comp.type === "led") {
        const an = this.getEndpointVoltageLevel(project, board, comp.id, "an");
        const cat = this.getEndpointVoltageLevel(project, board, comp.id, "cat");
        if (an.isGnd && cat.isPwr) {
          riskCompIds.add(comp.id);
          issues.push({ level: "warn", risk: "POLARITY", text: `↔ LED (${comp.id}) is wired backwards: swap Anode(+) and Cathode(−).` });
        } else if ((an.isPwr || an.maxPwm > 0) && (cat.isGnd || cat.connected)) {
          const totalSeries = an.minSeriesOhms + cat.minSeriesOhms;
          if (totalSeries === 0) {
            riskCompIds.add(comp.id);
            issues.push({
              level: "warn",
              risk: "OVER-CURRENT HEAT",
              text: `🌡️ OVER-CURRENT HEAT: LED (${comp.id}) lacks a 220Ω–330Ω series resistor (~65 mA surge heats LED & MCU pin).`
            });
          }
        }
      }
    }

    project._riskCompIds = Array.from(riskCompIds);
    project._fireCompIds = Array.from(fireCompIds);
    return issues;
  }

  getEndpointVoltageLevel(project, board, compId, compPinId) {
    const net = this.getNetlist(project, board);
    const ep = `${compId}:${compPinId}`;
    const resolved = net
      ? net.resolveWithResistors(ep)
      : this.findConnectedBoardPins(project, board, compId, compPinId).map((pin) => ({ pin, seriesOhms: 0 }));

    let maxPwm = 0;
    let isGnd = false;
    let isPwr = false;
    let supplyV = board?.voltage || 3.3;
    let minSeriesOhms = Infinity;

    for (const { pin: bp, seriesOhms } of resolved) {
      if (bp.type === "gnd") {
        isGnd = true;
        minSeriesOhms = Math.min(minSeriesOhms, seriesOhms);
      } else if (bp.type === "pwr") {
        isPwr = true;
        supplyV = bp.voltage || supplyV;
        minSeriesOhms = Math.min(minSeriesOhms, seriesOhms);
      } else if (bp.gpio !== undefined) {
        const state = this.pinStates[String(bp.gpio)];
        if (state && state.mode === "OUTPUT") {
          minSeriesOhms = Math.min(minSeriesOhms, seriesOhms);
          if (state.pwm > 0) maxPwm = Math.max(maxPwm, state.pwm);
          else if (state.value > 0) maxPwm = Math.max(maxPwm, 255);
        }
      }
    }

    return {
      maxPwm,
      isGnd,
      isPwr,
      supplyV,
      minSeriesOhms: Number.isFinite(minSeriesOhms) ? minSeriesOhms : 0,
      connected: resolved.length > 0
    };
  }

  propagateOutputs(project, board) {
    let anyBuzzerOn = false;
    let buzzerFreq = 880;
    const net = this.getNetlist(project, board);

    // Update NPN Transistor conduction state (Base HIGH + Emitter GND -> Collector pulls LOW)
    const transistorLowNets = new Set();
    for (const comp of project.components) {
      if (comp.type === "transistor") {
        const base = this.getEndpointVoltageLevel(project, board, comp.id, "b");
        const emitter = this.getEndpointVoltageLevel(project, board, comp.id, "e");
        const on = (base.isPwr || base.maxPwm > 40) && emitter.isGnd;
        comp.props.conducting = on;
        if (on && net) {
          transistorLowNets.add(net.find(`${comp.id}:c`));
        }
      }
    }

    for (const comp of project.components) {
      if (comp.type === "led") {
        const an = this.getEndpointVoltageLevel(project, board, comp.id, "an");
        const cat = this.getEndpointVoltageLevel(project, board, comp.id, "cat");
        const collectorSink = net && transistorLowNets.has(net.find(`${comp.id}:cat`));
        const hasReturn = cat.isGnd || collectorSink || (cat.connected && cat.maxPwm === 0);
        const activePwm = an.isPwr ? 255 : an.maxPwm;
        comp.props.brightness = hasReturn && activePwm > 0 ? activePwm : 0;

        if (comp.props.brightness > 0) {
          const vs = (an.supplyV || 3.3) * (comp.props.brightness / 255);
          const vf = 1.9;
          const r = an.minSeriesOhms + cat.minSeriesOhms;
          comp.props.currentMa = r > 0 ? Math.max(0.1, +(((vs - vf) / r) * 1000).toFixed(1)) : 65.0;
          comp.props.overCurrent = r === 0;
        } else {
          comp.props.currentMa = 0;
          comp.props.overCurrent = false;
        }
      } else if (comp.type === "rgb_led") {
        const gnd = this.getEndpointVoltageLevel(project, board, comp.id, "gnd");
        if (gnd.isGnd || gnd.connected) {
          const r = this.getEndpointVoltageLevel(project, board, comp.id, "r");
          const g = this.getEndpointVoltageLevel(project, board, comp.id, "g");
          const b = this.getEndpointVoltageLevel(project, board, comp.id, "b");
          comp.props.r = r.isPwr ? 255 : r.maxPwm;
          comp.props.g = g.isPwr ? 255 : g.maxPwm;
          comp.props.b = b.isPwr ? 255 : b.maxPwm;
        } else {
          comp.props.r = 0;
          comp.props.g = 0;
          comp.props.b = 0;
        }
      } else if (comp.type === "buzzer") {
        const pos = this.getEndpointVoltageLevel(project, board, comp.id, "pos");
        const neg = this.getEndpointVoltageLevel(project, board, comp.id, "neg");
        const active = (neg.isGnd || neg.connected) && (pos.isPwr || pos.maxPwm > 0);
        comp.props.active = active;
        if (active) {
          anyBuzzerOn = true;
          buzzerFreq = comp.props.freq || 880;
        }
      } else if (comp.type === "relay") {
        const sig = this.getEndpointVoltageLevel(project, board, comp.id, "in");
        const gnd = this.getEndpointVoltageLevel(project, board, comp.id, "gnd");
        comp.props.energized = gnd.isGnd && (sig.isPwr || sig.maxPwm > 127);
      } else if (comp.type === "dcmotor") {
        const in1 = this.getEndpointVoltageLevel(project, board, comp.id, "in1");
        const in2 = this.getEndpointVoltageLevel(project, board, comp.id, "in2");
        if (in1.maxPwm > in2.maxPwm) {
          comp.props.speed = Math.round(((in1.maxPwm - in2.maxPwm) / 255) * 100);
          comp.props.dir = 1;
        } else if (in2.maxPwm > in1.maxPwm) {
          comp.props.speed = Math.round(((in2.maxPwm - in1.maxPwm) / 255) * 100);
          comp.props.dir = -1;
        } else {
          comp.props.speed = 0;
        }
      }
    }

    this.updateBuzzerAudio(anyBuzzerOn && this.isRunning, buzzerFreq);
  }

  updateBuzzerAudio(active, freq) {
    if (this.muted) {
      this.stopAudio();
      return;
    }
    if (active) {
      try {
        const safeFreq = Math.max(40, Math.min(8000, Number(freq) || 880));
        this.unlockAudio();
        if (!this.audioCtx) return;
        const now = this.audioCtx.currentTime;
        if (!this.oscillator) {
          this.oscillator = this.audioCtx.createOscillator();
          this.subOsc = this.audioCtx.createOscillator();
          this.filterNode = this.audioCtx.createBiquadFilter();
          this.gainNode = this.audioCtx.createGain();

          // Piezoelectric disc timbre: square wave + warm overtone through resonant bandpass
          this.oscillator.type = "square";
          this.oscillator.frequency.setValueAtTime(safeFreq, now);
          this.subOsc.type = "triangle";
          this.subOsc.frequency.setValueAtTime(safeFreq * 2, now);

          this.filterNode.type = "bandpass";
          this.filterNode.frequency.setValueAtTime(Math.min(4500, Math.max(400, safeFreq * 1.4)), now);
          this.filterNode.Q.setValueAtTime(1.1, now);

          // Anti-click 8ms smooth gain envelope
          this.gainNode.gain.setValueAtTime(0.0001, now);
          this.gainNode.gain.exponentialRampToValueAtTime(0.075, now + 0.01);

          const subGain = this.audioCtx.createGain();
          subGain.gain.setValueAtTime(0.25, now);

          this.oscillator.connect(this.filterNode);
          this.subOsc.connect(subGain);
          subGain.connect(this.filterNode);
          this.filterNode.connect(this.gainNode);
          this.gainNode.connect(this.audioCtx.destination);

          this.oscillator.start(now);
          this.subOsc.start(now);
        } else {
          this.oscillator.frequency.setTargetAtTime(safeFreq, now, 0.008);
          if (this.subOsc) this.subOsc.frequency.setTargetAtTime(safeFreq * 2, now, 0.008);
          if (this.filterNode) this.filterNode.frequency.setTargetAtTime(Math.min(4500, Math.max(400, safeFreq * 1.4)), now, 0.01);
        }
      } catch (_) {}
    } else {
      this.stopAudio();
    }
  }

  stopAudio() {
    for (const tid of this.toneTimers.values()) clearTimeout(tid);
    this.toneTimers.clear();
    if (this.gainNode && this.audioCtx) {
      try {
        const now = this.audioCtx.currentTime;
        this.gainNode.gain.cancelScheduledValues(now);
        this.gainNode.gain.setTargetAtTime(0.0001, now, 0.006);
      } catch (_) {}
    }
    const osc = this.oscillator;
    const sub = this.subOsc;
    const filt = this.filterNode;
    const g = this.gainNode;
    this.oscillator = null;
    this.subOsc = null;
    this.filterNode = null;
    this.gainNode = null;
    setTimeout(() => {
      [osc, sub].forEach((o) => {
        if (o) {
          try { o.stop(); o.disconnect(); } catch (_) {}
        }
      });
      if (filt) try { filt.disconnect(); } catch (_) {}
      if (g) try { g.disconnect(); } catch (_) {}
    }, 24);
  }

  transpileArduinoSketch(rawCode) {
    let code = String(rawCode || "");
    code = code.replace(/^\s*#include\b[^\n]*$/gm, "// $&");
    code = code.replace(/^\s*#define\s+([A-Za-z_]\w*)\s+(.+)$/gm, "const $1 = $2;");
    code = code.replace(/\bvoid\s+setup\s*\(/g, "async function setup(");
    code = code.replace(/\bvoid\s+loop\s*\(/g, "async function loop(");
    code = code.replace(/\b(?:unsigned\s+)?(?:int|long|float|double|bool|boolean|byte|char|String)\s+([A-Za-z_]\w*\s*=)/g, "let $1");
    code = code.replace(/\b(?:unsigned\s+)?(?:int|long|float|double|bool|boolean|byte|char|String)\s+([A-Za-z_]\w*\s*;)/g, "let $1");
    code = code.replace(/(?<!await\s+)\bdelay\s*\(/g, "await delay(");
    return code;
  }

  async start(project, board, { onLog, onUpdate, onTx }) {
    if (this.isRunning) return;
    this.isRunning = true;
    this.abortController = new AbortController();
    const signal = this.abortController.signal;
    this.resetPins(board);

    const HIGH = 1;
    const LOW = 0;
    const OUTPUT = "OUTPUT";
    const INPUT = "INPUT";
    const INPUT_PULLUP = "INPUT_PULLUP";
    const LED_BUILTIN = board.defaultLedPin ?? 13;

    const Serial = {
      begin: () => {},
      println: (msg) => {
        if (onTx) onTx();
        onLog(String(msg), "normal");
      },
      print: (msg) => {
        if (onTx) onTx();
        onLog(String(msg), "normal");
      }
    };

    const delay = (ms) =>
      new Promise((resolve, reject) => {
        if (signal.aborted) return reject(new Error("STOPPED"));
        const timer = setTimeout(resolve, Math.max(10, Number(ms) || 10));
        signal.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            reject(new Error("STOPPED"));
          },
          { once: true }
        );
      });

    const pinMode = (pin, mode) => {
      const key = String(pin);
      if (!this.pinStates[key]) this.pinStates[key] = { mode, value: 0, pwm: 0 };
      this.pinStates[key].mode = mode;
      onUpdate();
    };

    const digitalWrite = (pin, val) => {
      const key = String(pin);
      if (!this.pinStates[key]) this.pinStates[key] = { mode: "OUTPUT", value: 0, pwm: 0 };
      this.pinStates[key].mode = "OUTPUT";
      this.pinStates[key].value = val ? 1 : 0;
      this.pinStates[key].pwm = val ? 255 : 0;
      this.propagateOutputs(project, board);
      onUpdate();
    };

    const analogWrite = (pin, duty) => {
      const key = String(pin);
      const clamped = Math.max(0, Math.min(255, Math.round(Number(duty) || 0)));
      if (!this.pinStates[key]) this.pinStates[key] = { mode: "OUTPUT", value: 0, pwm: 0 };
      this.pinStates[key].mode = "OUTPUT";
      this.pinStates[key].pwm = clamped;
      this.pinStates[key].value = clamped > 0 ? 1 : 0;
      this.propagateOutputs(project, board);
      onUpdate();
    };

    const tone = (pin, freq = 880, durationMs = 0) => {
      const key = String(pin);
      if (this.toneTimers.has(key)) {
        clearTimeout(this.toneTimers.get(key));
        this.toneTimers.delete(key);
      }
      const buz = this.findComponentOnGpio(project, board, key, "buzzer", ["pos"]);
      if (buz) buz.props.freq = Number(freq) || 880;
      digitalWrite(pin, HIGH);
      if (Number(durationMs) > 0) {
        const tid = setTimeout(() => {
          if (this.isRunning && !signal.aborted) {
            digitalWrite(pin, LOW);
          }
        }, Number(durationMs));
        this.toneTimers.set(key, tid);
      }
    };

    const noTone = (pin) => {
      const key = String(pin);
      if (this.toneTimers.has(key)) {
        clearTimeout(this.toneTimers.get(key));
        this.toneTimers.delete(key);
      }
      digitalWrite(pin, LOW);
    };

    const digitalRead = (pin) => {
      const key = String(pin);
      const btn = this.findComponentOnGpio(project, board, key, "button", ["sig", "sig2", "gnd", "gnd2"]);
      if (btn) {
        const mode = this.pinStates[key]?.mode;
        if (mode === "INPUT_PULLUP") return btn.props.pressed ? 0 : 1;
        return btn.props.pressed ? 1 : 0;
      }
      const sw = this.findComponentOnGpio(project, board, key, "switch", ["out", "vcc"]);
      if (sw) return sw.props.on ? 1 : 0;

      const pir = this.findComponentOnGpio(project, board, key, "pir", ["out"]);
      if (pir) return pir.props.motion ? 1 : 0;

      const ir = this.findComponentOnGpio(project, board, key, "ir_sensor", ["out"]);
      if (ir) return ir.props.detected ? 1 : 0;

      const activeIncenseDig = project.components.find((c) => c.type === "agarbatti" && c.props?.lit);
      const incensePpmDig = activeIncenseDig ? Number(activeIncenseDig.props?.smokePpm ?? 780) : 0;

      const mq2 = this.findComponentOnGpio(project, board, key, "mq2", ["do"]);
      if (mq2) return Math.max(mq2.props.ppm || 0, incensePpmDig) > 400 ? 1 : 0;

      const mq135 = this.findComponentOnGpio(project, board, key, "mq135", ["do"]);
      if (mq135) return Math.max(mq135.props.aqi || 0, incensePpmDig) > 180 ? 1 : 0;

      const flame = this.findComponentOnGpio(project, board, key, "flame_sensor", ["do"]);
      if (flame) return (flame.props.flame || flame.props.heatLevel > 55) ? 1 : 0;

      const sound = this.findComponentOnGpio(project, board, key, "sound_sensor", ["do"]);
      if (sound) return sound.props.db > 65 ? 1 : 0;

      const hall = this.findComponentOnGpio(project, board, key, "hall_sensor", ["out"]);
      if (hall) return hall.props.magnetic ? 1 : 0;

      const rainD = this.findComponentOnGpio(project, board, key, "rain_sensor", ["do"]);
      if (rainD) return rainD.props.wetness > 45 ? 1 : 0;

      const encSw = this.findComponentOnGpio(project, board, key, "encoder", ["sw"]);
      if (encSw) return encSw.props.pressed ? 1 : 0;

      return this.pinStates[key]?.value ? 1 : 0;
    };

    const analogRead = (pin) => {
      const key = String(pin);
      const pot = this.findComponentOnGpio(project, board, key, "pot", ["sig"]);
      if (pot) return Math.round((pot.props.value / 100) * 4095);

      const ldr = this.findComponentOnGpio(project, board, key, "ldr", ["ao"]);
      if (ldr) return Math.round((ldr.props.lux / 1000) * 4095);

      const soil = this.findComponentOnGpio(project, board, key, "soil", ["ao"]);
      if (soil) return Math.round((soil.props.moisture / 100) * 4095);

      const activeIncense = project.components.find((c) => c.type === "agarbatti" && c.props?.lit);
      const incensePpm = activeIncense ? Number(activeIncense.props?.smokePpm ?? 780) : 0;

      const mq2 = this.findComponentOnGpio(project, board, key, "mq2", ["ao"]);
      if (mq2) return Math.round((Math.max(mq2.props.ppm || 0, incensePpm) / 1000) * 4095);

      const mq135 = this.findComponentOnGpio(project, board, key, "mq135", ["ao"]);
      if (mq135) return Math.round(Math.min(1, Math.max(mq135.props.aqi || 0, incensePpm) / 500) * 4095);

      const agDirect = this.findComponentOnGpio(project, board, key, "agarbatti", ["smoke"]);
      if (agDirect) return agDirect.props?.lit ? Math.round((Math.min(1000, agDirect.props.smokePpm || 780) / 1000) * 4095) : 120;

      const flame = this.findComponentOnGpio(project, board, key, "flame_sensor", ["ao"]);
      if (flame) return Math.round((flame.props.heatLevel / 100) * 4095);

      const therm = this.findComponentOnGpio(project, board, key, "thermistor", ["ao"]);
      if (therm) return Math.round(Math.min(1, Math.max(0, therm.props.temp / 120)) * 4095);

      const rain = this.findComponentOnGpio(project, board, key, "rain_sensor", ["ao"]);
      if (rain) return Math.round((rain.props.wetness / 100) * 4095);

      const wl = this.findComponentOnGpio(project, board, key, "water_level", ["sig"]);
      if (wl) return Math.round((wl.props.level / 100) * 4095);

      const snd = this.findComponentOnGpio(project, board, key, "sound_sensor", ["ao"]);
      if (snd) return Math.round(Math.min(1, snd.props.db / 110) * 4095);

      return 0;
    };

    const servoWrite = (pin, angle) => {
      const key = String(pin);
      const clamped = Math.max(0, Math.min(180, Math.round(Number(angle) || 0)));
      const servo = this.findComponentOnGpio(project, board, key, "servo", ["sig"]);
      if (servo) servo.props.angle = clamped;
      if (!this.pinStates[key]) this.pinStates[key] = { mode: "OUTPUT", value: 1, pwm: 128 };
      this.pinStates[key].mode = "OUTPUT";
      this.pinStates[key].pwm = Math.round((clamped / 180) * 255);
      onUpdate();
    };

    const motorWrite = (in1Pin, in2Pin, speed) => {
      const s = Math.max(-255, Math.min(255, Math.round(Number(speed) || 0)));
      if (s >= 0) {
        analogWrite(in1Pin, s);
        analogWrite(in2Pin, 0);
      } else {
        analogWrite(in1Pin, 0);
        analogWrite(in2Pin, Math.abs(s));
      }
    };

    const stepperStep = (pin, steps = 1) => {
      const stp = this.findComponentOnGpio(project, board, String(pin), "stepper", ["step"]);
      if (stp) {
        stp.props.steps = (stp.props.steps || 0) + Number(steps);
        stp.props.angle = ((stp.props.steps * 18) % 360 + 360) % 360;
      }
      onUpdate();
    };

    const neopixelSet = (index, color) => {
      for (const comp of project.components) {
        if (comp.type === "neopixel" && index >= 0 && index < 8) {
          comp.props.pixels[index] = String(color);
        }
      }
      onUpdate();
    };

    const neopixelFill = (color) => {
      for (const comp of project.components) {
        if (comp.type === "neopixel") {
          comp.props.pixels = Array(8).fill(String(color));
        }
      }
      onUpdate();
    };

    const neopixelClear = () => neopixelFill("#1a1a1a");

    const sevenSegWrite = (val) => {
      for (const comp of project.components) {
        if (comp.type === "sevenseg") {
          comp.props.digit = String(val).slice(0, 1).toUpperCase();
        }
      }
      onUpdate();
    };

    const readDHT = (pin) => {
      const dht =
        this.findComponentOnGpio(project, board, String(pin), "dht22", ["data"]) ||
        this.findComponentOnGpio(project, board, String(pin), "dht11", ["data"]);
      return dht ? { temp: Number(dht.props.temp), humidity: Number(dht.props.humidity) } : { temp: 0, humidity: 0 };
    };

    const readIR = (pin) => {
      const ir = this.findComponentOnGpio(project, board, String(pin), "ir_receiver", ["out"]);
      if (!ir) return "NONE";
      const c = ir.props.lastCode || "NONE";
      return c;
    };

    const readDistance = (trigPin, echoPin) => {
      const us =
        this.findComponentOnGpio(project, board, String(echoPin), "ultrasonic", ["echo"]) ||
        this.findComponentOnGpio(project, board, String(trigPin), "ultrasonic", ["trig"]);
      return us ? Number(us.props.distance) : 0;
    };

    const readLight = (pin) => {
      const ldr = this.findComponentOnGpio(project, board, String(pin), "ldr", ["ao"]);
      return ldr ? Number(ldr.props.lux) : 0;
    };

    const readMoisture = (pin) => {
      const soil = this.findComponentOnGpio(project, board, String(pin), "soil", ["ao"]);
      return soil ? Number(soil.props.moisture) : 0;
    };

    const activeAgarbatti = project.components.find((c) => c.type === "agarbatti" && c.props?.lit);
    const incenseBoostPpm = activeAgarbatti ? Number(activeAgarbatti.props?.smokePpm ?? 780) : 0;

    const readGas = (pin) => {
      const mq2 = this.findComponentOnGpio(project, board, String(pin), "mq2", ["ao", "do"]) ||
        this.findComponentOnGpio(project, board, String(pin), "mq135", ["ao", "do"]);
      if (mq2) {
        const base = Number(mq2.props.ppm ?? mq2.props.aqi ?? 0);
        return Math.max(base, incenseBoostPpm);
      }
      const ag = this.findComponentOnGpio(project, board, String(pin), "agarbatti", ["smoke", "base"]);
      return ag && ag.props?.lit ? Number(ag.props.smokePpm ?? 780) : 0;
    };

    const readTemp = (pin) => {
      const t = this.findComponentOnGpio(project, board, String(pin), "thermistor", ["ao"]) ||
        this.findComponentOnGpio(project, board, String(pin), "ds18b20", ["dq"]) ||
        this.findComponentOnGpio(project, board, String(pin), "bmp280", ["sda", "scl"]) ||
        this.findComponentOnGpio(project, board, String(pin), "flame_sensor", ["ao", "do"]);
      return t ? Number(t.props.temp ?? 25) : 25;
    };

    const readFlame = (pin) => {
      const fl = this.findComponentOnGpio(project, board, String(pin), "flame_sensor", ["ao", "do"]) ||
        project.components.find((c) => c.type === "flame_sensor");
      const level = Number(fl?.props?.level ?? fl?.props?.heatLevel ?? 0);
      return fl ? {
        flame: Boolean(fl.props.flame || fl.props.flameDetected || fl.props.lighter || level > 55),
        temp: Number(fl.props.temp ?? 26),
        level
      } : { flame: false, temp: 25, level: 0 };
    };

    const readWaterLevel = (pin) => {
      const wl = this.findComponentOnGpio(project, board, String(pin), "water_level", ["sig"]) ||
        this.findComponentOnGpio(project, board, String(pin), "rain_sensor", ["ao"]);
      return wl ? Number(wl.props.level ?? wl.props.wetness ?? 0) : 0;
    };

    const readRain = (pin) => {
      const sensor = this.findComponentOnGpio(project, board, String(pin), "rain_sensor", ["ao"]);
      return sensor ? Number(sensor.props.wetness ?? 0) : 0;
    };

    const readSound = (pin) => {
      const s = this.findComponentOnGpio(project, board, String(pin), "sound_sensor", ["ao", "do"]);
      return s ? Number(s.props.db || 40) : 40;
    };

    const readHall = (pin) => {
      const h = this.findComponentOnGpio(project, board, String(pin), "hall_sensor", ["out"]);
      return h ? Boolean(h.props.magnetic) : false;
    };

    const readPower = () => {
      const ina = project.components.find((c) => c.type === "ina219");
      return ina ? { ...ina.props } : { busV: 5.0, currentMa: 0, powerMw: 0 };
    };

    const readMPU = () => {
      const mpu = project.components.find((c) => c.type === "mpu6050");
      return mpu ? { ...mpu.props } : { pitch: 0, roll: 0, yaw: 0 };
    };

    const readRFID = () => {
      const rfid = project.components.find((c) => c.type === "rfid");
      return rfid ? rfid.props.lastTag : "NONE";
    };

    const readEncoder = (pin) => {
      const enc = this.findComponentOnGpio(project, board, String(pin), "encoder", ["clk", "dt"]);
      return enc ? Number(enc.props.steps) : 0;
    };

    const oledPrint = (l1 = "", l2 = "", l3 = "") => {
      for (const comp of project.components) {
        if (comp.type === "oled") {
          comp.props.lines = [String(l1), String(l2), String(l3)];
        }
      }
      onUpdate();
    };

    const lcdPrint = (r1 = "", r2 = "") => {
      for (const comp of project.components) {
        if (comp.type === "lcd1602") {
          comp.props.row1 = String(r1).slice(0, 16);
          comp.props.row2 = String(r2).slice(0, 16);
        }
      }
      onUpdate();
    };

    const tftPrint = (title = "", value = "", bar = 50) => {
      for (const comp of project.components) {
        if (comp.type === "tft") {
          comp.props.title = String(title).slice(0, 18);
          comp.props.value = String(value).slice(0, 18);
          comp.props.bar = Math.max(0, Math.min(100, Number(bar) || 0));
        }
      }
      onUpdate();
    };

    onLog(`--- Starting ${board.name} Simplified Circuit Simulation ---`, "sys");

    try {
      const transpiled = this.transpileArduinoSketch(project.code);
      const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
      const runner = new AsyncFunction(
        "HIGH",
        "LOW",
        "OUTPUT",
        "INPUT",
        "INPUT_PULLUP",
        "LED_BUILTIN",
        "Serial",
        "delay",
        "pinMode",
        "digitalWrite",
        "analogWrite",
        "tone",
        "noTone",
        "digitalRead",
        "analogRead",
        "servoWrite",
        "motorWrite",
        "stepperStep",
        "neopixelSet",
        "neopixelFill",
        "neopixelClear",
        "sevenSegWrite",
        "readDHT",
        "readIR",
        "readDistance",
        "readLight",
        "readMoisture",
        "readGas",
        "readTemp",
        "readFlame",
        "readWaterLevel",
        "readRain",
        "readSound",
        "readHall",
        "readPower",
        "readMPU",
        "readRFID",
        "readEncoder",
        "oledPrint",
        "lcdPrint",
        "tftPrint",
        `${transpiled}
        if (typeof setup === "function") { await setup(); }
        if (typeof loop === "function") {
          while (true) {
            await loop();
            await delay(10);
          }
        }`
      );

      await runner(
        HIGH,
        LOW,
        OUTPUT,
        INPUT,
        INPUT_PULLUP,
        LED_BUILTIN,
        Serial,
        delay,
        pinMode,
        digitalWrite,
        analogWrite,
        tone,
        noTone,
        digitalRead,
        analogRead,
        servoWrite,
        motorWrite,
        stepperStep,
        neopixelSet,
        neopixelFill,
        neopixelClear,
        sevenSegWrite,
        readDHT,
        readIR,
        readDistance,
        readLight,
        readMoisture,
        readGas,
        readTemp,
        readFlame,
        readWaterLevel,
        readRain,
        readSound,
        readHall,
        readPower,
        readMPU,
        readRFID,
        readEncoder,
        oledPrint,
        lcdPrint,
        tftPrint
      );
    } catch (err) {
      if (err && err.message !== "STOPPED") {
        onLog(`Runtime Error: ${err.message}`, "err");
      }
    } finally {
      if (this.isRunning) {
        this.stop(project, board, onUpdate, onLog);
      }
    }
  }

  stop(project, board, onUpdate, onLog) {
    this.isRunning = false;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.stopAudio();
    this.resetPins(board);
    if (project && project.components) {
      project.components.forEach((comp) => {
        if (comp.type === "servo") comp.props.angle = 90;
        else if (comp.type === "neopixel") comp.props.pixels = Array(8).fill("#1a1a1a");
        else if (comp.type === "sevenseg") comp.props.digit = "0";
        else if (comp.type === "led") {
          comp.props.brightness = 0;
          comp.props.currentMa = 0;
          comp.props.overCurrent = false;
        }
      });
    }
    this.propagateOutputs(project, board);
    if (onLog) onLog("--- Simulation Stopped ---", "sys");
    if (onUpdate) onUpdate();
  }
}

window.circuitSim = new CircuitSimulator();
