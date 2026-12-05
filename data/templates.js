window.CIRCUIT_TEMPLATES = [
  {
    id: "tpl-esp32-weather",
    name: "ESP32 Weather & Humidity Station",
    description: "Reads simulated DHT22 temperature and humidity, shows the values on an OLED, and lights a current-limited humidity indicator.",
    boardId: "esp32",
    boardPos: { x: 120, y: 70 },
    components: [
      { id: "c1", type: "dht22", x: 350, y: 120, props: { temp: 26.4, humidity: 64 } },
      { id: "c2", type: "oled", x: 590, y: 120, props: { lines: ["ESP32 Weather", "Hum: 64% | 26.4C", "Ready"] } },
      { id: "c3", type: "led", x: 590, y: 360, props: { color: "#16a34a", brightness: 0 } },
      { id: "c4", type: "resistor", x: 475, y: 360, props: { ohms: 220 } },
      { id: "c5", type: "resistor", x: 350, y: 360, props: { ohms: 10000 } }
    ],
    wires: [
      { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
      { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#0f172a" },
      { id: "w3", from: "board:D4", to: "c1:data", color: "#eab308" },
      { id: "w4", from: "board:3V3", to: "c2:vcc", color: "#ef4444" },
      { id: "w5", from: "board:GND1", to: "c2:gnd", color: "#0f172a" },
      { id: "w6", from: "board:D22", to: "c2:scl", color: "#0284c7" },
      { id: "w7", from: "board:D21", to: "c2:sda", color: "#a855f7" },
      { id: "w8", from: "board:D2", to: "c4:p1", color: "#16a34a" },
      { id: "w9", from: "c4:p2", to: "c3:an", color: "#16a34a" },
      { id: "w10", from: "board:GND1", to: "c3:cat", color: "#0f172a" },
      { id: "w11", from: "board:D4", to: "c5:p1", color: "#eab308" },
      { id: "w12", from: "board:3V3", to: "c5:p2", color: "#ef4444" }
    ],
    code: `// ESP32 Weather & Humidity Station
pinMode(2, OUTPUT);

async function loop() {
  const { temp, humidity } = readDHT(4);
  Serial.println(\`Temp: \${temp.toFixed(1)}C | Humidity: \${humidity.toFixed(0)}%\`);
  oledPrint(
    "ESP32 Weather",
    \`Temp: \${temp.toFixed(1)} C\`,
    \`Hum:  \${humidity.toFixed(0)} %\`
  );
  digitalWrite(2, humidity > 70 ? HIGH : LOW);
  await delay(800);
}`
  },
  {
    id: "tpl-rain-alert",
    name: "🌧️ Rain & Surface Wetness Alert",
    description: "Adjust the virtual rain plate reading to update the OLED and trigger a protected LED and buzzer alert.",
    boardId: "esp32",
    boardPos: { x: 120, y: 70 },
    components: [
      { id: "c1", type: "rain_sensor", x: 350, y: 120, props: { wetness: 18 } },
      { id: "c2", type: "oled", x: 590, y: 120, props: { lines: ["Rain Watch", "Wetness: 18%", "Surface dry"] } },
      { id: "c3", type: "led", x: 590, y: 300, props: { color: "#0284c7", brightness: 0 } },
      { id: "c4", type: "resistor", x: 475, y: 300, props: { ohms: 220 } },
      { id: "c5", type: "buzzer", x: 590, y: 450, props: { active: false, freq: 1150 } }
    ],
    wires: [
      { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
      { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#0f172a" },
      { id: "w3", from: "board:D35", to: "c1:ao", color: "#eab308" },
      { id: "w4", from: "board:3V3", to: "c2:vcc", color: "#ef4444" },
      { id: "w5", from: "board:GND1", to: "c2:gnd", color: "#0f172a" },
      { id: "w6", from: "board:D22", to: "c2:scl", color: "#0284c7" },
      { id: "w7", from: "board:D21", to: "c2:sda", color: "#a855f7" },
      { id: "w8", from: "board:D2", to: "c4:p1", color: "#0284c7" },
      { id: "w9", from: "c4:p2", to: "c3:an", color: "#0284c7" },
      { id: "w10", from: "board:GND2", to: "c3:cat", color: "#0f172a" },
      { id: "w11", from: "board:D26", to: "c5:pos", color: "#eab308" },
      { id: "w12", from: "board:GND2", to: "c5:neg", color: "#0f172a" }
    ],
    code: `// ESP32 rain plate alert — demo value; calibrate the real module.
pinMode(2, OUTPUT);
pinMode(26, OUTPUT);

async function loop() {
  const wetness = readRain(35);
  oledPrint("Rain Watch", "Wetness: " + wetness + "%", wetness > 55 ? "Surface wet" : "Surface dry");
  digitalWrite(2, wetness > 55 ? HIGH : LOW);
  if (wetness > 75) tone(26, 1150, 160);
  else noTone(26);
  await delay(500);
}`
  },
  {
    id: "tpl-plant-jar",
    name: "🪴 Plant Soil Monitor (+ Water Jar)",
    description: "Use the virtual water controls to change soil moisture and reservoir level; the OLED shows both readings and a protected status LED indicates when watering is needed.",
    boardId: "esp32",
    boardPos: { x: 120, y: 70 },
    components: [
      { id: "c1", type: "soil", x: 350, y: 120, props: { moisture: 28 } },
      { id: "c2", type: "oled", x: 590, y: 120, props: { lines: ["Plant Pal", "Moisture: 28%", "Reservoir: 48%"] } },
      { id: "c3", type: "led", x: 590, y: 430, props: { color: "#0284c7", brightness: 0 } },
      { id: "c4", type: "resistor", x: 475, y: 430, props: { ohms: 220 } },
      { id: "c5", type: "water_level", x: 350, y: 430, props: { level: 48 } }
    ],
    wires: [
      { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
      { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#0f172a" },
      { id: "w3", from: "board:D34", to: "c1:ao", color: "#eab308" },
      { id: "w4", from: "board:3V3", to: "c2:vcc", color: "#ef4444" },
      { id: "w5", from: "board:GND1", to: "c2:gnd", color: "#0f172a" },
      { id: "w6", from: "board:D22", to: "c2:scl", color: "#0284c7" },
      { id: "w7", from: "board:D21", to: "c2:sda", color: "#a855f7" },
      { id: "w8", from: "board:D2", to: "c4:p1", color: "#0284c7" },
      { id: "w9", from: "c4:p2", to: "c3:an", color: "#0284c7" },
      { id: "w10", from: "board:GND1", to: "c3:cat", color: "#0f172a" },
      { id: "w11", from: "board:3V3", to: "c5:vcc", color: "#ef4444" },
      { id: "w12", from: "board:GND1", to: "c5:gnd", color: "#0f172a" },
      { id: "w13", from: "board:D35", to: "c5:sig", color: "#eab308" }
    ],
    code: `// Smart Plant Monitor — use the virtual Water Jar controls in the Inspector.
pinMode(2, OUTPUT);

async function loop() {
  const moist = readMoisture(34);
  const dry = moist < 45;
  digitalWrite(2, dry ? HIGH : LOW);
  const reservoir = readWaterLevel(35);
  oledPrint("Plant Pal", "Soil: " + moist + "%", "Jar: " + reservoir + "%");
  Serial.println("Soil Moisture: " + moist + "% -> Watering indicator " + (dry ? "ON" : "OFF"));
  await delay(600);
}`
  },
  {
    id: "tpl-smoke-agarbatti",
    name: "🪔 Agarbatti & MQ-2 Smoke Alert",
    description: "Place the virtual Agarbatti (incense stick) and toggle smoke to watch MQ-2 readings surge and trigger the piezo buzzer alert.",
    boardId: "esp32",
    boardPos: { x: 120, y: 70 },
    components: [
      { id: "c1", type: "mq2", x: 350, y: 120, props: { ppm: 140, agarbatti: false } },
      { id: "c2", type: "resistor", x: 475, y: 260, props: { ohms: 1000 } },
      { id: "c3", type: "resistor", x: 475, y: 390, props: { ohms: 2000 } },
      { id: "c4", type: "buzzer", x: 590, y: 260, props: { active: false, freq: 1480 } },
      { id: "c5", type: "agarbatti", x: 350, y: 290, props: { lit: false, smokePpm: 820 } }
    ],
    wires: [
      { id: "w1", from: "board:VIN", to: "c1:vcc", color: "#ef4444" },
      { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#0f172a" },
      { id: "w3", from: "c1:ao", to: "c2:p1", color: "#eab308" },
      { id: "w4", from: "c2:p2", to: "board:D34", color: "#eab308" },
      { id: "w5", from: "board:D34", to: "c3:p1", color: "#eab308" },
      { id: "w6", from: "c3:p2", to: "board:GND2", color: "#0f172a" },
      { id: "w7", from: "board:D26", to: "c4:pos", color: "#0284c7" },
      { id: "w8", from: "board:GND2", to: "c4:neg", color: "#0f172a" }
    ],
    code: `// MQ-2 smoke alert demo — relative signal only; not a calibrated gas meter.
pinMode(26, OUTPUT);

async function loop() {
  const signal = readGas(34);
  Serial.println("MQ-2 demo signal: " + signal);
  if (signal >= 350) {
    tone(26, 1480, 180);
  } else {
    noTone(26);
  }
  await delay(300);
}`
  },
  {
    id: "tpl-flame-lighter",
    name: "Virtual Heat & IR Alarm",
    description: "Move the virtual heat/IR control to watch the sensor value and alarm response. No real flame is used or needed.",
    boardId: "arduino_uno",
    boardPos: { x: 110, y: 70 },
    components: [
      { id: "c1", type: "flame_sensor", x: 350, y: 120, props: { flame: false, heatLevel: 12, temp: 26 } },
      { id: "c2", type: "led", x: 590, y: 260, props: { color: "#dc2626", brightness: 0 } },
      { id: "c3", type: "buzzer", x: 590, y: 420, props: { active: false, freq: 1850 } },
      { id: "c4", type: "resistor", x: 475, y: 260, props: { ohms: 220 } }
    ],
    wires: [
      { id: "w1", from: "board:5V", to: "c1:vcc", color: "#ef4444" },
      { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#0f172a" },
      { id: "w3", from: "board:A0", to: "c1:ao", color: "#f97316" },
      { id: "w4", from: "board:D13", to: "c4:p1", color: "#dc2626" },
      { id: "w5", from: "c4:p2", to: "c2:an", color: "#dc2626" },
      { id: "w6", from: "board:GND1", to: "c2:cat", color: "#0f172a" },
      { id: "w7", from: "board:D8", to: "c3:pos", color: "#eab308" },
      { id: "w8", from: "board:GND1", to: "c3:neg", color: "#0f172a" }
    ],
    code: `// Arduino flame sensor demo — virtual IR input only.
pinMode(13, OUTPUT);
pinMode(8, OUTPUT);

async function loop() {
  const { flame, temp, level } = readFlame("A0");
  Serial.println("Temp: " + temp + "C | IR Heat: " + level + "%");
  if (flame || temp > 55) {
    digitalWrite(13, HIGH);
    tone(8, 1850, 200);
  } else {
    digitalWrite(13, LOW);
    noTone(8);
  }
  await delay(280);
}`
  },
  {
    id: "tpl-esp32-parking",
    name: "📡 Ultrasonic Parking / Rover Alert",
    description: "Measures distance with HC-SR04 and sounds an alert buzzer + LED when closer than 30 cm.",
    boardId: "esp32",
    boardPos: { x: 120, y: 70 },
    components: [
      { id: "c1", type: "ultrasonic", x: 350, y: 120, props: { distance: 45 } },
      { id: "c2", type: "led", x: 590, y: 260, props: { color: "#d97706", brightness: 0 } },
      { id: "c3", type: "buzzer", x: 590, y: 420, props: { active: false, freq: 1100 } },
      { id: "c4", type: "resistor", x: 475, y: 260, props: { ohms: 220 } },
      { id: "c5", type: "resistor", x: 475, y: 400, props: { ohms: 1000 } },
      { id: "c6", type: "resistor", x: 475, y: 510, props: { ohms: 2000 } }
    ],
    wires: [
      { id: "w1", from: "board:VIN", to: "c1:vcc", color: "#ef4444" },
      { id: "w2", from: "board:GND2", to: "c1:gnd", color: "#0f172a" },
      { id: "w3", from: "board:D5", to: "c1:trig", color: "#0284c7" },
      { id: "w4", from: "c1:echo", to: "c5:p1", color: "#eab308" },
      { id: "w5", from: "c5:p2", to: "board:D18", color: "#eab308" },
      { id: "w6", from: "board:D18", to: "c6:p1", color: "#eab308" },
      { id: "w7", from: "c6:p2", to: "board:GND2", color: "#0f172a" },
      { id: "w8", from: "board:D2", to: "c4:p1", color: "#d97706" },
      { id: "w9", from: "c4:p2", to: "c2:an", color: "#d97706" },
      { id: "w10", from: "board:GND1", to: "c2:cat", color: "#0f172a" },
      { id: "w11", from: "board:D15", to: "c3:pos", color: "#16a34a" },
      { id: "w12", from: "board:GND1", to: "c3:neg", color: "#0f172a" }
    ],
    code: `// ESP32 Ultrasonic Parking Sensor
pinMode(2, OUTPUT);
pinMode(15, OUTPUT);

async function loop() {
  const cm = readDistance(5, 18);
  Serial.println(\`Distance: \${cm} cm\`);
  if (cm < 30) {
    digitalWrite(2, HIGH);
    tone(15, 1100, 140);
  } else {
    digitalWrite(2, LOW);
    noTone(15);
  }
  await delay(280);
}`
  },
  {
    id: "tpl-pico-servo",
    name: "⚙️ RPi Pico Potentiometer + Servo",
    description: "Reads analog potentiometer on GP26 (ADC0) and sweeps SG90 Servo angle (0–180°) on GP15.",
    boardId: "pico",
    boardPos: { x: 120, y: 80 },
    components: [
      { id: "c1", type: "pot", x: 510, y: 90, props: { value: 50 } },
      { id: "c2", type: "servo", x: 510, y: 270, props: { angle: 90 } }
    ],
    wires: [
      { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
      { id: "w2", from: "board:GND2", to: "c1:gnd", color: "#0f172a" },
      { id: "w3", from: "board:GP26", to: "c1:sig", color: "#eab308" },
      { id: "w4", from: "board:VBUS", to: "c2:vcc", color: "#ef4444" },
      { id: "w5", from: "board:GND2", to: "c2:gnd", color: "#0f172a" },
      { id: "w6", from: "board:GP15", to: "c2:sig", color: "#16a34a" }
    ],
    code: `// Raspberry Pi Pico Servo Control
pinMode(26, INPUT);
pinMode(15, OUTPUT);

async function loop() {
  const raw = analogRead(26);
  const angle = Math.round((raw / 4095) * 180);
  servoWrite(15, angle);
  Serial.println(\`ADC: \${raw} -> Servo: \${angle} deg\`);
  await delay(150);
}`
  }
];
