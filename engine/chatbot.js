class CircuitChatbot {
  constructor() {
    this.recipes = [
      {
        keywords: ["plant", "soil", "moisture", "water", "irrigation", "pump"],
        title: "Smart Plant Watering System",
        needs: [
          { type: "soil", pinMap: { ao: "adc" } },
          { type: "relay", pinMap: { in: "gpio" } },
          { type: "led", pinMap: { an: "gpio" } },
          { type: "lcd1602", pinMap: { scl: "i2c_scl", sda: "i2c_sda" } }
        ],
        buildCode: (pins) => `// Smart Plant Watering System
pinMode(${pins.relay || 2}, OUTPUT);
pinMode(${pins.led || 15}, OUTPUT);

async function loop() {
  const moisture = readMoisture(${pins.soil || 32});
  Serial.println(\`Soil Moisture: \${moisture}%\`);
  lcdPrint("Plant Monitor", \`Moisture: \${moisture}%\`);

  if (moisture < 30) {
    digitalWrite(${pins.relay || 2}, HIGH); // Pump ON
    digitalWrite(${pins.led || 15}, HIGH);
    Serial.println("Soil dry -> Watering ON!");
  } else {
    digitalWrite(${pins.relay || 2}, LOW);  // Pump OFF
    digitalWrite(${pins.led || 15}, LOW);
  }
  await delay(400);
}`
      },
      {
        keywords: ["agarbatti", "incense", "gas", "smoke", "mq2", "mq-2", "mq135", "fire", "leak"],
        title: "Agarbatti Smoke & MQ-2 Alert System",
        needs: [
          { type: "mq2", pinMap: { ao: "adc" } },
          { type: "agarbatti", pinMap: {} },
          { type: "buzzer", pinMap: { pos: "gpio" } },
          { type: "led", pinMap: { an: "gpio" } }
        ],
        buildCode: (pins) => `// Agarbatti Smoke & MQ-2 Alert Demo
pinMode(${pins.buzzer || 15}, OUTPUT);
pinMode(${pins.led || 2}, OUTPUT);

async function loop() {
  const signalLevel = readGas(${pins.mq2 || 32}); // Elevated automatically when virtual Agarbatti is lit
  Serial.println(\`Agarbatti / MQ-2 smoke signal: \${signalLevel} / 1000\`);

  if (signalLevel > 350) { // Threshold triggers piezo alarm & LED
    tone(${pins.buzzer || 15}, 1480, 180);
    digitalWrite(${pins.led || 2}, HIGH);
    Serial.println("ALERT: Smoke plume detected (virtual Agarbatti)!");
  } else {
    noTone(${pins.buzzer || 15});
    digitalWrite(${pins.led || 2}, LOW);
  }
  await delay(250);
}`
      },
      {
        keywords: ["ultrasonic", "distance", "parking", "radar", "sonar", "hc-sr04"],
        title: "Ultrasonic Parking Distance Sensor",
        needs: [
          { type: "ultrasonic", pinMap: { trig: "gpio", echo: "gpio" } },
          { type: "led", pinMap: { an: "gpio" } },
          { type: "buzzer", pinMap: { pos: "gpio" } }
        ],
        buildCode: (pins) => `// Ultrasonic Parking Distance Sensor
pinMode(${pins.led || 2}, OUTPUT);
pinMode(${pins.buzzer || 15}, OUTPUT);

async function loop() {
  const cm = readDistance(${pins.us_trig || 5}, ${pins.us_echo || 18});
  Serial.println(\`Distance: \${cm} cm\`);
  if (cm < 30) {
    digitalWrite(${pins.led || 2}, HIGH);
    tone(${pins.buzzer || 15}, 1100);
  } else {
    digitalWrite(${pins.led || 2}, LOW);
    noTone(${pins.buzzer || 15});
  }
  await delay(250);
}`
      },
      {
        keywords: ["pir", "motion", "security", "intruder", "alarm"],
        title: "PIR Motion Security Alarm",
        needs: [
          { type: "pir", pinMap: { out: "gpio" } },
          { type: "led", pinMap: { an: "gpio" } },
          { type: "buzzer", pinMap: { pos: "gpio" } }
        ],
        buildCode: (pins) => `// PIR Motion Security Alarm
pinMode(${pins.pir || 4}, INPUT);
pinMode(${pins.led || 2}, OUTPUT);
pinMode(${pins.buzzer || 15}, OUTPUT);

async function loop() {
  const motion = digitalRead(${pins.pir || 4});
  digitalWrite(${pins.led || 2}, motion);
  if (motion === HIGH) {
    tone(${pins.buzzer || 15}, 980);
    Serial.println("ALERT: Motion detected!");
  } else {
    noTone(${pins.buzzer || 15});
  }
  await delay(200);
}`
      },
      {
        keywords: ["light", "ldr", "night", "dark", "lamp", "street"],
        title: "Automatic Night Light (LDR)",
        needs: [
          { type: "ldr", pinMap: { ao: "adc" } },
          { type: "led", pinMap: { an: "gpio" } }
        ],
        buildCode: (pins) => `// Automatic Night Light using LDR
pinMode(${pins.led || 2}, OUTPUT);

async function loop() {
  const lux = readLight(${pins.ldr || 32});
  Serial.println(\`Ambient Light: \${lux} lux\`);
  const brightness = lux < 400 ? Math.min(255, Math.round((400 - lux) * 0.64)) : 0;
  analogWrite(${pins.led || 2}, brightness);
  await delay(200);
}`
      },
      {
        keywords: ["rfid", "door", "lock", "card", "access", "nfc"],
        title: "RFID Smart Door Lock",
        needs: [
          { type: "rfid", pinMap: { sda: "gpio" } },
          { type: "servo", pinMap: { sig: "gpio" } },
          { type: "led", pinMap: { an: "gpio" } },
          { type: "oled", pinMap: { scl: "i2c_scl", sda: "i2c_sda" } }
        ],
        buildCode: (pins) => `// RFID Smart Door Lock
pinMode(${pins.led || 2}, OUTPUT);

async function loop() {
  const tag = readRFID();
  if (tag === "A1:B2:C3:D4") {
    oledPrint("ACCESS GRANTED", "Tag: " + tag, "Door Unlocked");
    digitalWrite(${pins.led || 2}, HIGH);
    servoWrite(${pins.servo || 15}, 160);
    Serial.println("Unlocked for " + tag);
    await delay(1500);
    servoWrite(${pins.servo || 15}, 20);
    digitalWrite(${pins.led || 2}, LOW);
  } else if (tag !== "NONE") {
    oledPrint("ACCESS DENIED", "Tag: " + tag, "Unknown Card");
    Serial.println("Denied: " + tag);
    await delay(800);
  } else {
    oledPrint("RFID Door Lock", "Scan your card", "Status: Locked");
  }
  await delay(250);
}`
      },
      {
        keywords: ["neopixel", "rainbow", "strip", "ws2812"],
        title: "NeoPixel Rainbow Strip",
        needs: [{ type: "neopixel", pinMap: { din: "gpio" } }],
        buildCode: () => `// NeoPixel 8-LED Rainbow Chaser
const colors = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#3b82f6", "#a855f7", "#ec4899"];
let offset = 0;

async function loop() {
  for (let i = 0; i < 8; i++) {
    neopixelSet(i, colors[(i + offset) % colors.length]);
  }
  offset = (offset + 1) % colors.length;
  await delay(150);
}`
      },
      {
        keywords: ["rgb", "color", "fade"],
        title: "RGB LED Color Cycle",
        needs: [{ type: "rgb_led", pinMap: { r: "gpio", g: "gpio", b: "gpio" } }],
        buildCode: (pins) => `// RGB LED Smooth Color Cycle
const rPin = ${pins.rgb_r || 2};
const gPin = ${pins.rgb_g || 4};
const bPin = ${pins.rgb_b || 15};

async function loop() {
  analogWrite(rPin, 255); analogWrite(gPin, 0); analogWrite(bPin, 0);
  await delay(400);
  analogWrite(rPin, 0); analogWrite(gPin, 255); analogWrite(bPin, 0);
  await delay(400);
  analogWrite(rPin, 0); analogWrite(gPin, 0); analogWrite(bPin, 255);
  await delay(400);
  analogWrite(rPin, 180); analogWrite(gPin, 0); analogWrite(bPin, 255);
  await delay(400);
}`
      },
      {
        keywords: ["servo", "pot", "knob", "sweep", "arm"],
        title: "Potentiometer Controlled Servo",
        needs: [
          { type: "pot", pinMap: { sig: "adc" } },
          { type: "servo", pinMap: { sig: "gpio" } }
        ],
        buildCode: (pins) => `// Servo Angle Control via Potentiometer
async function loop() {
  const raw = analogRead(${pins.pot || 32});
  const angle = Math.round((raw / 4095) * 180);
  servoWrite(${pins.servo || 15}, angle);
  Serial.println(\`Servo Angle: \${angle} deg\`);
  await delay(120);
}`
      },
      {
        keywords: ["motor", "fan", "dc", "speed"],
        title: "Potentiometer DC Motor Speed Control",
        needs: [
          { type: "pot", pinMap: { sig: "adc" } },
          { type: "dcmotor", pinMap: { in1: "gpio", in2: "gpio" } }
        ],
        buildCode: (pins) => `// DC Motor Speed Control via Potentiometer
async function loop() {
  const raw = analogRead(${pins.pot || 32});
  const speed = Math.round((raw / 4095) * 255);
  motorWrite(${pins.motor_in1 || 2}, ${pins.motor_in2 || 4}, speed);
  Serial.println(\`Motor Speed PWM: \${speed}/255\`);
  await delay(150);
}`
      },
      {
        keywords: ["stepper", "28byj", "rotate"],
        title: "Stepper Motor Precision Sweep",
        needs: [{ type: "stepper", pinMap: { step: "gpio", dir: "gpio" } }],
        buildCode: (pins) => `// Stepper 28BYJ Rotation
async function loop() {
  stepperStep(${pins.stepper || 15}, 1);
  Serial.println("Stepped 18 deg");
  await delay(250);
}`
      },
      {
        keywords: ["button", "switch", "toggle", "press"],
        title: "Push Button LED Controller",
        needs: [
          { type: "button", pinMap: { sig: "gpio" } },
          { type: "led", pinMap: { an: "gpio" } }
        ],
        buildCode: (pins) => `// Push Button Controlled LED
pinMode(${pins.button || 4}, INPUT);
pinMode(${pins.led || 2}, OUTPUT);

async function loop() {
  const pressed = digitalRead(${pins.button || 4});
  digitalWrite(${pins.led || 2}, pressed);
  await delay(60);
}`
      },
      {
        keywords: ["7-seg", "seven", "counter", "digit"],
        title: "7-Segment Digital Counter",
        needs: [{ type: "sevenseg", pinMap: { din: "gpio" } }],
        buildCode: () => `// 7-Segment 0-9 Counter
let count = 0;

async function loop() {
  sevenSegWrite(count);
  Serial.println(\`Count: \${count}\`);
  count = (count + 1) % 10;
  await delay(700);
}`
      },
      {
        keywords: ["ir", "obstacle", "line"],
        title: "IR Obstacle Counter",
        needs: [
          { type: "ir_sensor", pinMap: { out: "gpio" } },
          { type: "led", pinMap: { an: "gpio" } }
        ],
        buildCode: (pins) => `// IR Obstacle Detector
pinMode(${pins.ir || 4}, INPUT);
pinMode(${pins.led || 2}, OUTPUT);

async function loop() {
  const detected = digitalRead(${pins.ir || 4});
  digitalWrite(${pins.led || 2}, detected);
  if (detected) Serial.println("Obstacle detected!");
  await delay(150);
}`
      },
      {
        keywords: ["gyro", "mpu", "imu", "tilt", "balance"],
        title: "MPU6050 Tilt Telemetry",
        needs: [
          { type: "mpu6050", pinMap: { scl: "i2c_scl", sda: "i2c_sda" } },
          { type: "oled", pinMap: { scl: "i2c_scl", sda: "i2c_sda" } }
        ],
        buildCode: () => `// MPU6050 Tilt Telemetry
async function loop() {
  const { pitch, roll } = readMPU();
  oledPrint("IMU Telemetry", \`Pitch: \${pitch} deg\`, \`Roll:  \${roll} deg\`);
  Serial.println(\`Pitch: \${pitch} | Roll: \${roll}\`);
  await delay(180);
}`
      },
      {
        keywords: ["weather", "temp", "humidity", "dht", "oled", "lcd"],
        title: "Temperature & Humidity Monitor",
        needs: [
          { type: "dht22", pinMap: { data: "gpio" } },
          { type: "oled", pinMap: { scl: "i2c_scl", sda: "i2c_sda" } }
        ],
        buildCode: (pins) => `// Temperature & Humidity Monitor
async function loop() {
  const { temp, humidity } = readDHT(${pins.dht22 || 4});
  Serial.println(\`Temp: \${temp.toFixed(1)}C | RH: \${humidity}%\`);
  oledPrint("Weather Station", \`Temp: \${temp.toFixed(1)} C\`, \`Hum:  \${humidity} %\`);
  await delay(600);
}`
      },
      {
        keywords: ["blink", "led", "hello", "start"],
        title: "LED Blink Test",
        needs: [{ type: "led", pinMap: { an: "gpio" } }],
        buildCode: (pins) => `// External LED Blink
pinMode(${pins.led || 2}, OUTPUT);

async function loop() {
  digitalWrite(${pins.led || 2}, HIGH);
  Serial.println("LED ON");
  await delay(500);
  digitalWrite(${pins.led || 2}, LOW);
  Serial.println("LED OFF");
  await delay(500);
}`
      }
    ];
  }

  getWiredGpioMap(project, board) {
    const map = {};
    const sim = window.circuitSim;
    for (const comp of project.components) {
      if (comp.type === "led") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "an").find((p) => p.gpio !== undefined);
        if (bp) map.led = bp.gpio;
      } else if (comp.type === "rgb_led") {
        const r = sim.findConnectedBoardPins(project, board, comp.id, "r").find((p) => p.gpio !== undefined);
        const g = sim.findConnectedBoardPins(project, board, comp.id, "g").find((p) => p.gpio !== undefined);
        const b = sim.findConnectedBoardPins(project, board, comp.id, "b").find((p) => p.gpio !== undefined);
        if (r) map.rgb_r = r.gpio;
        if (g) map.rgb_g = g.gpio;
        if (b) map.rgb_b = b.gpio;
      } else if (comp.type === "buzzer") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "pos").find((p) => p.gpio !== undefined);
        if (bp) map.buzzer = bp.gpio;
      } else if (comp.type === "relay") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "in").find((p) => p.gpio !== undefined);
        if (bp) map.relay = bp.gpio;
      } else if (comp.type === "button") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "sig").find((p) => p.gpio !== undefined);
        if (bp) map.button = bp.gpio;
      } else if (comp.type === "switch") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "out").find((p) => p.gpio !== undefined);
        if (bp) map.switch = bp.gpio;
      } else if (comp.type === "pot") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "sig").find((p) => p.gpio !== undefined);
        if (bp) map.pot = bp.gpio;
      } else if (comp.type === "encoder") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "clk").find((p) => p.gpio !== undefined);
        if (bp) map.encoder = bp.gpio;
      } else if (comp.type === "dht22") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "data").find((p) => p.gpio !== undefined);
        if (bp) map.dht22 = bp.gpio;
      } else if (comp.type === "ultrasonic") {
        const tr = sim.findConnectedBoardPins(project, board, comp.id, "trig").find((p) => p.gpio !== undefined);
        const ec = sim.findConnectedBoardPins(project, board, comp.id, "echo").find((p) => p.gpio !== undefined);
        if (tr) map.us_trig = tr.gpio;
        if (ec) map.us_echo = ec.gpio;
      } else if (comp.type === "pir") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "out").find((p) => p.gpio !== undefined);
        if (bp) map.pir = bp.gpio;
      } else if (comp.type === "ldr") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "ao").find((p) => p.gpio !== undefined);
        if (bp) map.ldr = bp.gpio;
      } else if (comp.type === "soil") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "ao").find((p) => p.gpio !== undefined);
        if (bp) map.soil = bp.gpio;
      } else if (comp.type === "mq2") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "ao").find((p) => p.gpio !== undefined);
        if (bp) map.mq2 = bp.gpio;
      } else if (comp.type === "ir_sensor") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "out").find((p) => p.gpio !== undefined);
        if (bp) map.ir = bp.gpio;
      } else if (comp.type === "servo") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "sig").find((p) => p.gpio !== undefined);
        if (bp) map.servo = bp.gpio;
      } else if (comp.type === "stepper") {
        const bp = sim.findConnectedBoardPins(project, board, comp.id, "step").find((p) => p.gpio !== undefined);
        if (bp) map.stepper = bp.gpio;
      } else if (comp.type === "dcmotor") {
        const i1 = sim.findConnectedBoardPins(project, board, comp.id, "in1").find((p) => p.gpio !== undefined);
        const i2 = sim.findConnectedBoardPins(project, board, comp.id, "in2").find((p) => p.gpio !== undefined);
        if (i1) map.motor_in1 = i1.gpio;
        if (i2) map.motor_in2 = i2.gpio;
      }
    }
    return map;
  }

  autoWireRecipe(recipe, board) {
    const compDefs = window.CIRCUIT_COMPONENTS;
    const components = [];
    const wires = [];
    const usedBoardPins = new Set();

    const pwrPin = board.pins.find((p) => p.type === "pwr");
    const gndPin = board.pins.find((p) => p.type === "gnd");

    const pickPin = (kind) => {
      if (kind === "i2c_scl") {
        const scl = board.pins.find((p) => p.label.includes("SCL"));
        if (scl) return scl;
      }
      if (kind === "i2c_sda") {
        const sda = board.pins.find((p) => p.label.includes("SDA"));
        if (sda) return sda;
      }
      if (kind === "adc") {
        const adc = board.pins.find((p) => p.caps?.includes("ADC") && !usedBoardPins.has(p.id));
        if (adc) {
          usedBoardPins.add(adc.id);
          return adc;
        }
      }
      const gpio = board.pins.find((p) => p.gpio !== undefined && !p.inputOnly && !usedBoardPins.has(p.id))
        || board.pins.find((p) => p.gpio !== undefined);
      if (gpio) usedBoardPins.add(gpio.id);
      return gpio;
    };

    recipe.needs.forEach((need, idx) => {
      const def = compDefs[need.type];
      if (!def) return;
      const cid = `ai_c${idx + 1}`;
      components.push({
        id: cid,
        type: need.type,
        x: 520 + (idx % 2) * 210,
        y: 70 + Math.floor(idx / 2) * 190,
        props: JSON.parse(JSON.stringify(def.defaultProps))
      });

      def.pins.forEach((p) => {
        if (p.id === "vcc" && pwrPin) {
          wires.push({ id: `aw_${cid}_vcc`, from: `board:${pwrPin.id}`, to: `${cid}:vcc`, color: "#ef4444" });
        } else if ((p.id === "gnd" || p.id === "cat" || p.id === "neg") && gndPin) {
          wires.push({ id: `aw_${cid}_gnd`, from: `board:${gndPin.id}`, to: `${cid}:${p.id}`, color: "#1e293b" });
        } else if (need.pinMap[p.id]) {
          const bp = pickPin(need.pinMap[p.id]);
          if (bp) {
            wires.push({ id: `aw_${cid}_${p.id}`, from: `board:${bp.id}`, to: `${cid}:${p.id}`, color: "#22c55e" });
          }
        }
      });
    });

    return { components, wires };
  }

  generateForCurrentCircuit(project, board) {
    const pins = this.getWiredGpioMap(project, board);
    const lines = [`// Auto-generated for ${board.name}`, `// Components on breadboard: ${project.components.length}`];
    const setupLines = [];
    const loopLines = [];

    const hasComp = (type) => project.components.some((c) => c.type === type);

    if (pins.led !== undefined) setupLines.push(`pinMode(${pins.led}, OUTPUT);`);
    if (pins.buzzer !== undefined) setupLines.push(`pinMode(${pins.buzzer}, OUTPUT);`);
    if (pins.relay !== undefined) setupLines.push(`pinMode(${pins.relay}, OUTPUT);`);

    let displayLine1 = `"${board.shortName} Studio"`;
    let displayLine2 = `"System Running"`;
    let displayLine3 = `""`;

    if (pins.dht22 !== undefined) {
      loopLines.push(`  const { temp, humidity } = readDHT(${pins.dht22});`);
      loopLines.push(`  Serial.println(\`Temp: \${temp.toFixed(1)}C | RH: \${humidity}%\`);`);
      displayLine2 = `\`Temp: \${temp.toFixed(1)}C\``;
      displayLine3 = `\`Hum: \${humidity}%\``;
    }

    if (hasComp("ultrasonic")) {
      const trig = pins.us_trig ?? pins.us_echo ?? 5;
      const echo = pins.us_echo ?? trig;
      loopLines.push(`  const cm = readDistance(${trig}, ${echo});`);
      loopLines.push(`  Serial.println(\`Distance: \${cm} cm\`);`);
      if (pins.led !== undefined) loopLines.push(`  digitalWrite(${pins.led}, cm < 30 ? HIGH : LOW);`);
      displayLine2 = `\`Dist: \${cm} cm\``;
    }

    if (pins.pot !== undefined) {
      loopLines.push(`  const potVal = analogRead(${pins.pot});`);
      if (pins.servo !== undefined) {
        loopLines.push(`  servoWrite(${pins.servo}, Math.round((potVal / 4095) * 180));`);
      } else if (pins.motor_in1 !== undefined) {
        loopLines.push(`  motorWrite(${pins.motor_in1}, ${pins.motor_in2 ?? pins.motor_in1}, Math.round((potVal / 4095) * 255));`);
      } else if (pins.led !== undefined) {
        loopLines.push(`  analogWrite(${pins.led}, Math.round((potVal / 4095) * 255));`);
      }
    }

    if (pins.button !== undefined) {
      setupLines.push(`pinMode(${pins.button}, INPUT);`);
      if (pins.led !== undefined) loopLines.push(`  digitalWrite(${pins.led}, digitalRead(${pins.button}));`);
      if (pins.relay !== undefined) loopLines.push(`  digitalWrite(${pins.relay}, digitalRead(${pins.button}));`);
    }

    if (pins.switch !== undefined) {
      setupLines.push(`pinMode(${pins.switch}, INPUT);`);
      if (pins.led !== undefined) loopLines.push(`  digitalWrite(${pins.led}, digitalRead(${pins.switch}));`);
      if (pins.relay !== undefined) loopLines.push(`  digitalWrite(${pins.relay}, digitalRead(${pins.switch}));`);
    }

    if (pins.pir !== undefined) {
      setupLines.push(`pinMode(${pins.pir}, INPUT);`);
      loopLines.push(`  const motion = digitalRead(${pins.pir});`);
      if (pins.buzzer !== undefined) loopLines.push(`  digitalWrite(${pins.buzzer}, motion);`);
      if (pins.led !== undefined) loopLines.push(`  digitalWrite(${pins.led}, motion);`);
      if (pins.relay !== undefined) loopLines.push(`  digitalWrite(${pins.relay}, motion);`);
    }

    if (pins.ir !== undefined) {
      setupLines.push(`pinMode(${pins.ir}, INPUT);`);
      loopLines.push(`  const obstacle = digitalRead(${pins.ir});`);
      if (pins.led !== undefined) loopLines.push(`  digitalWrite(${pins.led}, obstacle);`);
    }

    if (pins.soil !== undefined) {
      loopLines.push(`  const moist = readMoisture(${pins.soil});`);
      loopLines.push(`  Serial.println(\`Soil Moisture: \${moist}%\`);`);
      if (pins.relay !== undefined) loopLines.push(`  digitalWrite(${pins.relay}, moist < 35 ? HIGH : LOW);`);
      displayLine2 = `\`Moisture: \${moist}%\``;
    }

    if (pins.ldr !== undefined) {
      loopLines.push(`  const lux = readLight(${pins.ldr});`);
      loopLines.push(`  Serial.println(\`Light: \${lux} lux\`);`);
      if (pins.led !== undefined) loopLines.push(`  analogWrite(${pins.led}, lux < 400 ? 255 : 0);`);
    }

    if (pins.mq2 !== undefined) {
      loopLines.push(`  const gas = readGas(${pins.mq2});`);
      loopLines.push(`  Serial.println(\`MQ-2 relative signal: \${gas} / 1000 (demo scale, not PPM)\`);`);
      if (pins.buzzer !== undefined) loopLines.push(`  digitalWrite(${pins.buzzer}, gas > 350 ? HIGH : LOW);`);
    }

    if (hasComp("mpu6050")) {
      loopLines.push(`  const { pitch, roll } = readMPU();`);
      loopLines.push(`  Serial.println(\`Pitch: \${pitch} | Roll: \${roll}\`);`);
      displayLine2 = `\`Pitch: \${pitch}\``;
      displayLine3 = `\`Roll:  \${roll}\``;
    }

    if (hasComp("rfid")) {
      loopLines.push(`  const tag = readRFID();`);
      loopLines.push(`  if (tag !== "NONE") Serial.println("RFID Tag: " + tag);`);
      displayLine3 = `"Tag: " + tag`;
    }

    if (pins.encoder !== undefined) {
      loopLines.push(`  const steps = readEncoder(${pins.encoder});`);
      loopLines.push(`  Serial.println(\`Encoder Steps: \${steps}\`);`);
      if (pins.servo !== undefined) loopLines.push(`  servoWrite(${pins.servo}, Math.max(0, Math.min(180, 90 + steps * 9)));`);
    }

    if (hasComp("neopixel")) {
      loopLines.push(`  neopixelFill("#0284c7");`);
    }
    if (hasComp("sevenseg")) {
      loopLines.push(`  sevenSegWrite(Math.floor(Date.now() / 1000) % 10);`);
    }
    if (pins.stepper !== undefined) {
      loopLines.push(`  stepperStep(${pins.stepper}, 1);`);
    }
    if (hasComp("oled")) {
      loopLines.push(`  oledPrint(${displayLine1}, ${displayLine2}, ${displayLine3});`);
    }
    if (hasComp("lcd1602")) {
      loopLines.push(`  lcdPrint(${displayLine1}, ${displayLine2});`);
    }

    if (loopLines.length === 0) {
      const activeLed = pins.led ?? board.defaultLedPin ?? 2;
      setupLines.push(`pinMode(${activeLed}, OUTPUT);`);
      loopLines.push(`  digitalWrite(${activeLed}, HIGH);`);
      loopLines.push(`  Serial.println("Signal HIGH on GPIO ${activeLed}");`);
      loopLines.push(`  await delay(500);`);
      loopLines.push(`  digitalWrite(${activeLed}, LOW);`);
      loopLines.push(`  await delay(500);`);
    } else {
      loopLines.push(`  await delay(220);`);
    }

    return `${lines.join("\n")}\n${setupLines.join("\n")}\n\nasync function loop() {\n${loopLines.join("\n")}\n}`;
  }

  respond(userMsg, project, board) {
    const q = userMsg.toLowerCase();

    if (q.includes("fix") || q.includes("check") || q.includes("why") || q.includes("error") || q.includes("debug")) {
      const issues = window.circuitSim.analyzeCircuit(project, board);
      const pins = this.getWiredGpioMap(project, board);
      const wiredCount = Object.keys(pins).length;
      if (issues.length === 0 && wiredCount > 0) {
        return {
          text: `Your **${board.name}** circuit looks electrically healthy! I detected **${wiredCount}** wired component signal(s). Click below to run matching code for your wiring.`,
          code: this.generateForCurrentCircuit(project, board)
        };
      }
      const list = issues.map((i) => `• ${i.text}`).join("\n");
      return {
        text: `Here is what I found on your **${board.name}** workbench:\n${list || "• No signal pins are wired to GPIOs yet."}\n\nConnect missing GND/signal wires or ask me to auto-wire a project!`
      };
    }

    if (q.includes("current") || q.includes("my circuit") || q.includes("this circuit")) {
      const code = this.generateForCurrentCircuit(project, board);
      return {
        text: `I checked your **${board.name}** wiring and prepared a sample sketch for the connected components:`,
        code
      };
    }

    for (const recipe of this.recipes) {
      if (recipe.keywords.some((kw) => q.includes(kw))) {
        const built = this.autoWireRecipe(recipe, board);
        const tempProj = { ...project, components: built.components, wires: built.wires };
        const pinMap = this.getWiredGpioMap(tempProj, board);
        const code = recipe.buildCode(pinMap);
        return {
          text: `I matched your request to the built-in **${recipe.title}** recipe for **${board.name}**. This guided builder uses fixed templates, not generative AI. Review the wiring and sample code; simulated sensor values and thresholds are not calibrated for real-world safety use.`,
          code,
          autoWire: built
        };
      }
    }

    const code = this.generateForCurrentCircuit(project, board);
    return {
      text: `I match requests to built-in project recipes and sample code for **${board.name}**. Try asking:\n• *"Build a smart plant watering system"*\n• *"Ultrasonic parking sensor"*\n• *"PIR motion indicator"*\n• *"Make an RFID door lock"*\n• *"Generate code for my current circuit"*\n\nReview the suggested wiring and sketch before using real hardware:`,
      code
    };
  }
}

window.circuitChatbot = new CircuitChatbot();
