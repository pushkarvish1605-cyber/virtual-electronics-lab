(function () {
  "use strict";

  const DIFFICULTY_META = {
    beginner: { label: "Beginner", badgeClass: "green" },
    intermediate: { label: "Intermediate", badgeClass: "amber" },
    advanced: { label: "Advanced", badgeClass: "red" }
  };

  function svgBox(x, y, w, h, title, sub, accent) {
    const stroke = accent || "var(--accent-teal)";
    return `
      <g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="var(--bg-panel)" stroke="${stroke}" stroke-width="2" />
        <text x="${x + w / 2}" y="${y + (sub ? h / 2 - 4 : h / 2 + 4)}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text-main)">${title}</text>
        ${sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 13}" text-anchor="middle" font-size="10.5" fill="var(--text-muted)">${sub}</text>` : ""}
      </g>
    `;
  }

  function svgArrow(x1, y1, x2, y2, label, color) {
    const c = color || "var(--accent-teal)";
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - 6;
    return `
      <g>
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="2" marker-end="url(#arrow-head)" />
        ${label ? `<text x="${mx}" y="${my}" text-anchor="middle" font-size="10" font-weight="700" fill="var(--text-muted)">${label}</text>` : ""}
      </g>
    `;
  }

  function wrapSvg(width, height, body) {
    return `
      <svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="System block and circuit diagram">
        <defs>
          <marker id="arrow-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-teal)" />
          </marker>
        </defs>
        ${body}
      </svg>
    `;
  }

  const PROJECTS = [
    {
      id: "led_controller",
      number: 1,
      title: "Multi-Mode LED Controller",
      subtitle: "Debounced button state machine, hardware PWM breathing & status feedback",
      difficulty: "beginner",
      domain: "Consumer Electronics / HMI",
      mcu: "ESP32 DevKit V1 (or Arduino Uno)",
      protocols: "GPIO Input, LEDC PWM (5 kHz, 8-bit)",
      objective:
        "Design a deterministic, non-blocking multi-mode LED controller using a finite-state machine (FSM), software debounce on a tactile push button, and hardware PWM dimming without blocking delay() calls.",
      architecture:
        "A momentary push button on GPIO14 (configured with internal pull-up) feeds an edge-detected debounce filter (50 ms). Each valid press advances an enum state (OFF -> SOLID -> BREATHING -> STROBE). The main loop updates a 5 kHz LEDC PWM channel on GPIO2 and mirrors the active mode on a secondary status LED (GPIO15) and UART Serial.",
      bom: [
        { part: "ESP32 DevKit V1", qty: 1, spec: "3.3V logic, LEDC PWM", role: "Main controller" },
        { part: "Tactile Push Button", qty: 1, spec: "6x6mm momentary NO", role: "Mode cycle input (GPIO14)" },
        { part: "Main Power LED", qty: 1, spec: "5mm Red/White, 20 mA", role: "PWM output (GPIO2)" },
        { part: "Status LED", qty: 1, spec: "5mm Green, 20 mA", role: "Mode indicator (GPIO15)" },
        { part: "Current-Limiting Resistors", qty: 2, spec: "220 Ω, 1/4W", role: "LED forward current limit" }
      ],
      svgDiagram: wrapSvg(
        720,
        220,
        svgBox(30, 70, 150, 70, "Push Button", "GPIO14 (INPUT_PULLUP)", "var(--accent-blue)") +
          svgArrow(180, 105, 260, 105, "Active LOW") +
          svgBox(260, 45, 200, 130, "ESP32 MCU", "Debounce + FSM + LEDC PWM", "var(--accent-teal)") +
          svgArrow(460, 80, 540, 70, "PWM 5kHz") +
          svgArrow(460, 135, 540, 145, "GPIO15") +
          svgBox(540, 35, 150, 65, "Main LED", "220Ω -> GPIO2", "var(--accent-amber)") +
          svgBox(540, 120, 150, 65, "Status LED", "220Ω -> GPIO15", "var(--accent-green)")
      ),
      filename: "led_controller.ino",
      code: `#include <Arduino.h>

// Pin Definitions
constexpr uint8_t PIN_BTN        = 14;
constexpr uint8_t PIN_MAIN_LED   = 2;
constexpr uint8_t PIN_STATUS_LED = 15;

// LEDC PWM Configuration (ESP32)
constexpr uint8_t  PWM_CH   = 0;
constexpr uint32_t PWM_FREQ = 5000;
constexpr uint8_t  PWM_RES  = 8; // 0..255

enum class LedMode : uint8_t {
  OFF = 0,
  SOLID,
  BREATHE,
  STROBE,
  COUNT
};

LedMode currentMode = LedMode::OFF;

// Debounce state
bool lastRawBtn = HIGH;
bool stableBtn  = HIGH;
uint32_t lastDebounceMs = 0;
constexpr uint32_t DEBOUNCE_MS = 50;

// Animation state
uint32_t lastAnimMs = 0;
int16_t breathDuty = 0;
int8_t  breathDir  = 5;
bool    strobeOn   = false;

void printMode(LedMode m) {
  const char* names[] = {"OFF", "SOLID", "BREATHE", "STROBE"};
  Serial.print("[FSM] Mode -> ");
  Serial.println(names[static_cast<uint8_t>(m)]);
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_BTN, INPUT_PULLUP);
  pinMode(PIN_STATUS_LED, OUTPUT);

  ledcSetup(PWM_CH, PWM_FREQ, PWM_RES);
  ledcAttachPin(PIN_MAIN_LED, PWM_CH);
  ledcWrite(PWM_CH, 0);
  digitalWrite(PIN_STATUS_LED, LOW);

  printMode(currentMode);
}

void pollButton() {
  bool raw = digitalRead(PIN_BTN);
  if (raw != lastRawBtn) {
    lastDebounceMs = millis();
    lastRawBtn = raw;
  }

  if ((millis() - lastDebounceMs) >= DEBOUNCE_MS && raw != stableBtn) {
    stableBtn = raw;
    if (stableBtn == LOW) {
      uint8_t next = (static_cast<uint8_t>(currentMode) + 1) % static_cast<uint8_t>(LedMode::COUNT);
      currentMode = static_cast<LedMode>(next);
      breathDuty = 0;
      breathDir = 5;
      printMode(currentMode);
    }
  }
}

void updateLedOutputs() {
  uint32_t now = millis();
  switch (currentMode) {
    case LedMode::OFF:
      ledcWrite(PWM_CH, 0);
      digitalWrite(PIN_STATUS_LED, LOW);
      break;

    case LedMode::SOLID:
      ledcWrite(PWM_CH, 255);
      digitalWrite(PIN_STATUS_LED, HIGH);
      break;

    case LedMode::BREATHE:
      digitalWrite(PIN_STATUS_LED, HIGH);
      if (now - lastAnimMs >= 20) {
        lastAnimMs = now;
        breathDuty += breathDir;
        if (breathDuty >= 255) { breathDuty = 255; breathDir = -5; }
        if (breathDuty <= 0)   { breathDuty = 0;   breathDir = 5;  }
        ledcWrite(PWM_CH, static_cast<uint8_t>(breathDuty));
      }
      break;

    case LedMode::STROBE:
      if (now - lastAnimMs >= 120) {
        lastAnimMs = now;
        strobeOn = !strobeOn;
        ledcWrite(PWM_CH, strobeOn ? 255 : 0);
        digitalWrite(PIN_STATUS_LED, strobeOn ? HIGH : LOW);
      }
      break;

    default:
      break;
  }
}

void loop() {
  pollButton();
  updateLedOutputs();
}`,
      workingPrinciple: [
        "1. Internal Pull-Up & Edge Detection: GPIO14 uses INPUT_PULLUP so the idle state is HIGH (3.3V) and pressing the button shorts it to GND (LOW).",
        "2. Non-Blocking Debounce: Mechanical contacts bounce for 5–20 ms. Whenever the raw reading changes, lastDebounceMs resets; only after 50 ms of stability is a falling edge accepted.",
        "3. Finite-State Machine (FSM): Each validated press increments currentMode modulo 4 (OFF -> SOLID -> BREATHE -> STROBE).",
        "4. Hardware PWM (LEDC): Instead of bit-banging or using delay(), the ESP32 LEDC peripheral generates a 5 kHz, 8-bit PWM signal in hardware while millis() paces the 20 ms breathing ramp."
      ],
      debuggingGuide: [
        {
          symptom: "Single button press skips two or more modes",
          cause: "Contact bounce time exceeds DEBOUNCE_MS or missing edge-state latch.",
          fix: "Increase DEBOUNCE_MS to 50–80 ms and ensure mode transitions trigger only on stableBtn == LOW."
        },
        {
          symptom: "LED flickers visibly during breathing",
          cause: "PWM frequency too low or blocking delay() inside loop().",
          fix: "Keep LEDC frequency >= 1 kHz (5 kHz used here) and keep loop() non-blocking."
        },
        {
          symptom: "Button triggers randomly when untouched",
          cause: "Floating input pin without pull-up/pull-down resistor.",
          fix: "Verify pinMode(PIN_BTN, INPUT_PULLUP) is set and wire the button between GPIO14 and GND."
        }
      ],
      labConfig: {
        name: "Multi-Mode LED Controller",
        description: "Button-controlled LED modes (OFF / SOLID / BREATHE / STROBE) on ESP32.",
        boardId: "esp32",
        boardPos: { x: 120, y: 70 },
        components: [
          { id: "c1", type: "button", x: 520, y: 90, props: { pressed: false } },
          { id: "c2", type: "led", x: 520, y: 240, props: { color: "#ef4444", brightness: 0 } },
          { id: "c3", type: "led", x: 520, y: 380, props: { color: "#22c55e", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:D14", to: "c1:sig", color: "#38bdf8" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D2", to: "c2:an", color: "#ef4444" },
          { id: "w4", from: "board:GND1", to: "c2:cat", color: "#1e293b" },
          { id: "w5", from: "board:D15", to: "c3:an", color: "#22c55e" },
          { id: "w6", from: "board:GND1", to: "c3:cat", color: "#1e293b" }
        ],
        code: `// Multi-Mode LED Controller (3D Lab Sim)
pinMode(14, INPUT_PULLUP);
pinMode(2, OUTPUT);
pinMode(15, OUTPUT);
let mode = 0;
let lastBtn = HIGH;

async function loop() {
  const btn = digitalRead(14);
  if (lastBtn === HIGH && btn === LOW) {
    mode = (mode + 1) % 3;
    Serial.println("Mode -> " + mode);
  }
  lastBtn = btn;

  if (mode === 0) {
    digitalWrite(2, LOW);
    digitalWrite(15, LOW);
  } else if (mode === 1) {
    digitalWrite(2, HIGH);
    digitalWrite(15, HIGH);
  } else {
    digitalWrite(2, HIGH);
    await delay(150);
    digitalWrite(2, LOW);
    digitalWrite(15, HIGH);
  }
  await delay(120);
}`
      }
    },

    {
      id: "digital_thermometer",
      number: 2,
      title: "Digital Thermometer with Threshold Alarm",
      subtitle: "NTC/DHT22 thermal acquisition, hysteresis alarm & piezo buzzer alert",
      difficulty: "beginner",
      domain: "Industrial Cold-Chain / HVAC",
      mcu: "ESP32 DevKit V1",
      protocols: "Single-Wire Digital (DHT22), GPIO, Tone PWM",
      objective:
        "Build a reliable digital thermometer that samples ambient temperature, displays readings on Serial, and triggers an audible/visual over-temperature alarm with hysteresis to prevent chatter near the threshold.",
      architecture:
        "A DHT22 sensor on GPIO4 provides calibrated 16-bit temperature and humidity frames every 2 seconds. Firmware compares temperature against an upper trip point (30.0 °C) and a lower reset point (28.5 °C). When alarmed, GPIO2 drives a warning LED and GPIO25 drives a piezo buzzer.",
      bom: [
        { part: "ESP32 DevKit V1", qty: 1, spec: "3.3V MCU", role: "Controller & alarm logic" },
        { part: "DHT22 Sensor", qty: 1, spec: "-40 to +80°C, ±0.5°C", role: "Digital temp sensor (GPIO4)" },
        { part: "Piezo Buzzer", qty: 1, spec: "Passive 3–5V", role: "Audible alarm (GPIO25)" },
        { part: "Red Alarm LED + 220Ω", qty: 1, spec: "5mm Red", role: "Visual indicator (GPIO2)" },
        { part: "Pull-up Resistor", qty: 1, spec: "10 kΩ", role: "DHT22 DATA pull-up" }
      ],
      svgDiagram: wrapSvg(
        720,
        220,
        svgBox(30, 70, 155, 70, "DHT22 Sensor", "DATA -> GPIO4 (10kΩ PU)", "var(--accent-blue)") +
          svgArrow(185, 105, 260, 105, "1-Wire") +
          svgBox(260, 45, 200, 130, "ESP32 MCU", "Hysteresis: 30°C / 28.5°C", "var(--accent-teal)") +
          svgArrow(460, 80, 540, 70, "GPIO2") +
          svgArrow(460, 135, 540, 145, "GPIO25 Tone") +
          svgBox(540, 35, 150, 65, "Alarm LED", "Red + 220Ω", "var(--accent-red)") +
          svgBox(540, 120, 150, 65, "Piezo Buzzer", "2 kHz Alert", "var(--accent-amber)")
      ),
      filename: "digital_thermometer.ino",
      code: `#include <Arduino.h>
#include <DHT.h>

constexpr uint8_t PIN_DHT    = 4;
constexpr uint8_t PIN_LED    = 2;
constexpr uint8_t PIN_BUZZER = 25;

constexpr float TEMP_ALARM_HIGH = 30.0f; // Trip threshold (°C)
constexpr float TEMP_ALARM_LOW  = 28.5f; // Reset threshold (°C)

DHT dht(PIN_DHT, DHT22);
bool alarmActive = false;
uint32_t lastSampleMs = 0;

void setup() {
  Serial.begin(115200);
  dht.begin();
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_LED, LOW);
  noTone(PIN_BUZZER);
  Serial.println("Digital Thermometer Ready");
}

void loop() {
  if (millis() - lastSampleMs < 2000) return;
  lastSampleMs = millis();

  float tempC = dht.readTemperature();
  float hum   = dht.readHumidity();

  if (isnan(tempC) || isnan(hum)) {
    Serial.println("[ERR] DHT22 read failed (NaN). Check wiring/pull-up.");
    return;
  }

  // Hysteresis comparator
  if (!alarmActive && tempC >= TEMP_ALARM_HIGH) {
    alarmActive = true;
  } else if (alarmActive && tempC <= TEMP_ALARM_LOW) {
    alarmActive = false;
  }

  digitalWrite(PIN_LED, alarmActive ? HIGH : LOW);
  if (alarmActive) {
    tone(PIN_BUZZER, 2000, 300);
  } else {
    noTone(PIN_BUZZER);
  }

  Serial.printf("Temp: %.1f C | Hum: %.1f %% | Alarm: %s\\n",
                tempC, hum, alarmActive ? "ACTIVE" : "OK");
}`,
      workingPrinciple: [
        "1. Calibrated Sampling: The DHT22 requires at least 2 seconds between reads; millis() enforces the 2000 ms interval without blocking.",
        "2. NaN Fault Guarding: Electrical noise or loose wires cause checksum failures returned as NaN. Checking isnan() prevents false alarm trips.",
        "3. Hysteresis Band (1.5 °C): Alarm latches ON at >= 30.0 °C and only clears when temperature drops <= 28.5 °C, eliminating relay/buzzer chatter at the boundary."
      ],
      debuggingGuide: [
        {
          symptom: "Serial prints '[ERR] DHT22 read failed (NaN)' continuously",
          cause: "Missing 10 kΩ pull-up resistor on DATA line or polling faster than 2 seconds.",
          fix: "Add a 10 kΩ pull-up between DATA and 3.3V and ensure >= 2000 ms between reads."
        },
        {
          symptom: "Buzzer clicks instead of producing a clear tone",
          cause: "Active vs. passive buzzer mismatch or missing tone() frequency.",
          fix: "Use tone(pin, 2000) for passive piezos, or digitalWrite(pin, HIGH) for active buzzers."
        }
      ],
      labConfig: {
        name: "Digital Thermometer + Alarm",
        description: "DHT22 temperature monitoring with 30°C threshold alarm LED & buzzer.",
        boardId: "esp32",
        boardPos: { x: 120, y: 70 },
        components: [
          { id: "c1", type: "dht22", x: 520, y: 80, props: { temp: 26.0, humidity: 50 } },
          { id: "c2", type: "led", x: 520, y: 260, props: { color: "#ef4444", brightness: 0 } },
          { id: "c3", type: "buzzer", x: 520, y: 400, props: { active: false, freq: 2000 } }
        ],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D4", to: "c1:data", color: "#eab308" },
          { id: "w4", from: "board:D2", to: "c2:an", color: "#ef4444" },
          { id: "w5", from: "board:GND1", to: "c2:cat", color: "#1e293b" },
          { id: "w6", from: "board:D25", to: "c3:pos", color: "#38bdf8" },
          { id: "w7", from: "board:GND2", to: "c3:neg", color: "#1e293b" }
        ],
        code: `// Digital Thermometer with Threshold Alarm
pinMode(2, OUTPUT);
pinMode(25, OUTPUT);
let alarm = false;

async function loop() {
  const { temp, humidity } = readDHT(4);
  if (!alarm && temp >= 30) alarm = true;
  else if (alarm && temp <= 28.5) alarm = false;

  digitalWrite(2, alarm ? HIGH : LOW);
  digitalWrite(25, alarm ? HIGH : LOW);
  Serial.println("Temp: " + temp.toFixed(1) + "C | Alarm: " + (alarm ? "ON" : "OK"));
  await delay(800);
}`
      }
    },

    {
      id: "night_lamp",
      number: 3,
      title: "Automatic Night Lamp (LDR + Hysteresis)",
      subtitle: "Analog light-level sensing, averaging filter & relay/LED actuation",
      difficulty: "beginner",
      domain: "Smart Street Lighting",
      mcu: "ESP32 DevKit V1",
      protocols: "12-bit ADC (GPIO34), Digital GPIO",
      objective:
        "Create an automatic dusk-to-dawn night lamp controller that samples an LDR voltage divider, applies sample averaging to reject flicker, and switches a relay/lamp using dual-threshold hysteresis.",
      architecture:
        "An LDR + 10 kΩ resistor voltage divider feeds ADC1_CH6 (GPIO34). Firmware averages 16 ADC samples, compares against DARK_THRESHOLD (1400) and BRIGHT_THRESHOLD (1900), and energizes a relay module (GPIO26) and status LED (GPIO2).",
      bom: [
        { part: "ESP32 DevKit V1", qty: 1, spec: "12-bit ADC (0–4095)", role: "ADC sampling & hysteresis" },
        { part: "LDR Photoresistor", qty: 1, spec: "GL5528 (5–20 kΩ @ 10 lux)", role: "Ambient light sensor" },
        { part: "Fixed Resistor", qty: 1, spec: "10 kΩ", role: "Voltage divider bottom leg" },
        { part: "5V Relay Module", qty: 1, spec: "Opto-isolated, 10A", role: "Mains/DC lamp switch (GPIO26)" },
        { part: "Status LED + 220Ω", qty: 1, spec: "5mm Yellow", role: "Lamp state mirror (GPIO2)" }
      ],
      svgDiagram: wrapSvg(
        720,
        220,
        svgBox(30, 70, 165, 75, "LDR + 10kΩ Divider", "3.3V -> LDR -> GPIO34 -> GND", "var(--accent-amber)") +
          svgArrow(195, 107, 265, 107, "ADC 12-bit") +
          svgBox(265, 45, 200, 130, "ESP32 MCU", "16x Avg + Hysteresis", "var(--accent-teal)") +
          svgArrow(465, 80, 540, 70, "GPIO26") +
          svgArrow(465, 135, 540, 145, "GPIO2") +
          svgBox(540, 35, 150, 65, "Relay Module", "AC/DC Lamp Load", "var(--accent-red)") +
          svgBox(540, 120, 150, 65, "Indicator LED", "Night Mode Active", "var(--accent-green)")
      ),
      filename: "night_lamp.ino",
      code: `#include <Arduino.h>

constexpr uint8_t PIN_LDR   = 34; // Input-only ADC1 pin
constexpr uint8_t PIN_RELAY = 26;
constexpr uint8_t PIN_LED   = 2;

// 12-bit ADC thresholds (0..4095)
constexpr uint16_t DARK_THRESHOLD   = 1400; // Turn ON below this
constexpr uint16_t BRIGHT_THRESHOLD = 1900; // Turn OFF above this

bool lampOn = false;

uint16_t readFilteredLdr() {
  uint32_t sum = 0;
  for (uint8_t i = 0; i < 16; i++) {
    sum += analogRead(PIN_LDR);
    delay(2);
  }
  return static_cast<uint16_t>(sum / 16);
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  pinMode(PIN_RELAY, OUTPUT);
  pinMode(PIN_LED, OUTPUT);
  digitalWrite(PIN_RELAY, LOW);
  digitalWrite(PIN_LED, LOW);
}

void loop() {
  uint16_t adcVal = readFilteredLdr();

  if (!lampOn && adcVal < DARK_THRESHOLD) {
    lampOn = true;
  } else if (lampOn && adcVal > BRIGHT_THRESHOLD) {
    lampOn = false;
  }

  digitalWrite(PIN_RELAY, lampOn ? HIGH : LOW);
  digitalWrite(PIN_LED, lampOn ? HIGH : LOW);

  Serial.printf("LDR ADC: %u | Lamp: %s\\n", adcVal, lampOn ? "ON" : "OFF");
  delay(250);
}`,
      workingPrinciple: [
        "1. Voltage Divider Physics: As ambient light drops, LDR resistance rises. With the LDR on top (3.3V) and 10 kΩ to GND, darkness lowers the voltage at GPIO34.",
        "2. Noise Averaging: Averaging 16 consecutive ADC samples suppresses 50/60 Hz artificial lighting flicker and ADC quantization jitter.",
        "3. Optical Feedback Prevention: A 500-count hysteresis band prevents the lamp's own light from immediately turning the sensor back off."
      ],
      debuggingGuide: [
        {
          symptom: "Relay turns on and off rapidly when the lamp lights up",
          cause: "Lamp light shines directly onto the LDR, crossing the single/narrow threshold.",
          fix: "Physically shield the LDR from the lamp and widen the hysteresis gap (BRIGHT_THRESHOLD - DARK_THRESHOLD)."
        },
        {
          symptom: "ADC reads 0 or 4095 regardless of light",
          cause: "Wrong ADC pin (e.g., ADC2 pin while Wi-Fi is active) or open-circuit resistor.",
          fix: "Use ADC1 pins (GPIO32–GPIO39) on ESP32 and verify divider midpoint voltage with a multimeter."
        }
      ],
      labConfig: {
        name: "Automatic Night Lamp",
        description: "LDR light sensing with hysteresis controlling a Relay and indicator LED.",
        boardId: "esp32",
        boardPos: { x: 120, y: 70 },
        components: [
          { id: "c1", type: "ldr", x: 520, y: 90, props: { lux: 620 } },
          { id: "c2", type: "relay", x: 520, y: 250, props: { energized: false } },
          { id: "c3", type: "led", x: 520, y: 400, props: { color: "#facc15", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D34", to: "c1:ao", color: "#eab308" },
          { id: "w4", from: "board:VIN", to: "c2:vcc", color: "#ef4444" },
          { id: "w5", from: "board:D26", to: "c2:in", color: "#38bdf8" },
          { id: "w6", from: "board:GND2", to: "c2:gnd", color: "#1e293b" },
          { id: "w7", from: "board:D2", to: "c3:an", color: "#facc15" },
          { id: "w8", from: "board:GND1", to: "c3:cat", color: "#1e293b" }
        ],
        code: `// Automatic Night Lamp (LDR + Hysteresis)
pinMode(26, OUTPUT);
pinMode(2, OUTPUT);
let lampOn = false;

async function loop() {
  const adc = analogRead(34);
  if (!lampOn && adc < 1400) lampOn = true;
  else if (lampOn && adc > 1900) lampOn = false;

  digitalWrite(26, lampOn ? HIGH : LOW);
  digitalWrite(2, lampOn ? HIGH : LOW);
  Serial.println("LDR ADC: " + adc + " | Lamp: " + (lampOn ? "ON" : "OFF"));
  await delay(300);
}`
      }
    },

    {
      id: "smart_home",
      number: 4,
      title: "Smart Home Room Controller",
      subtitle: "PIR occupancy timeout + DHT22 climate + Relay + I2C OLED display",
      difficulty: "intermediate",
      domain: "Building Automation",
      mcu: "ESP32 DevKit V1",
      protocols: "I2C (400 kHz), 1-Wire (DHT22), GPIO",
      objective:
        "Integrate occupancy sensing (PIR), environmental monitoring (DHT22), load switching (Relay), and local UI rendering (SSD1306 I2C OLED) into a cohesive room automation controller with a non-blocking occupancy hold timer.",
      architecture:
        "PIR motion events on GPIO13 reset a 15-second occupancy hold timer. While occupied, the light relay (GPIO26) stays energized. Concurrently, DHT22 on GPIO4 updates room temperature/humidity every 2 seconds, and the SSD1306 OLED on I2C (SDA=21, SCL=22) renders live room telemetry.",
      bom: [
        { part: "ESP32 DevKit V1", qty: 1, spec: "Dual-core 3.3V", role: "Central room controller" },
        { part: "HC-SR501 PIR Sensor", qty: 1, spec: "3.3V digital out", role: "Motion detection (GPIO13)" },
        { part: "DHT22 Sensor", qty: 1, spec: "Temp + Humidity", role: "Climate sensing (GPIO4)" },
        { part: "SSD1306 OLED 128x64", qty: 1, spec: "I2C addr 0x3C", role: "Status display (GPIO21/22)" },
        { part: "Relay Module", qty: 1, spec: "5V coil, 10A contact", role: "Room lighting load (GPIO26)" }
      ],
      svgDiagram: wrapSvg(
        740,
        240,
        svgBox(25, 35, 160, 65, "PIR Motion", "GPIO13 (Digital IN)", "var(--accent-blue)") +
          svgBox(25, 135, 160, 65, "DHT22 Climate", "GPIO4 (1-Wire)", "var(--accent-blue)") +
          svgArrow(185, 67, 265, 100, "Motion") +
          svgArrow(185, 167, 265, 135, "T & RH") +
          svgBox(265, 50, 210, 140, "ESP32 Controller", "Hold Timer + I2C Master", "var(--accent-teal)") +
          svgArrow(475, 80, 555, 67, "I2C 0x3C") +
          svgArrow(475, 155, 555, 167, "GPIO26") +
          svgBox(555, 35, 160, 65, "OLED 128x64", "SDA=21, SCL=22", "var(--accent-green)") +
          svgBox(555, 135, 160, 65, "Light Relay", "15s Hold-Off", "var(--accent-amber)")
      ),
      filename: "smart_home_controller.ino",
      code: `#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <DHT.h>

constexpr uint8_t PIN_PIR   = 13;
constexpr uint8_t PIN_DHT   = 4;
constexpr uint8_t PIN_RELAY = 26;
constexpr uint32_t HOLD_TIMEOUT_MS = 15000;

Adafruit_SSD1306 display(128, 64, &Wire, -1);
DHT dht(PIN_DHT, DHT22);

uint32_t lastMotionMs = 0;
uint32_t lastDhtMs    = 0;
float roomTemp = 24.0f;
float roomHum  = 50.0f;
bool lightOn   = false;

void updateDisplay() {
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.println("SMART ROOM CTRL");
  display.drawLine(0, 11, 127, 11, SSD1306_WHITE);
  display.setCursor(0, 18);
  display.printf("Temp: %.1f C\\n", roomTemp);
  display.printf("Hum : %.1f %%\\n", roomHum);
  display.printf("Light: %s\\n", lightOn ? "ON (Occupied)" : "OFF (Idle)");
  display.display();
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_PIR, INPUT);
  pinMode(PIN_RELAY, OUTPUT);
  digitalWrite(PIN_RELAY, LOW);

  Wire.begin(21, 22);
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  dht.begin();
  updateDisplay();
}

void loop() {
  uint32_t now = millis();

  if (digitalRead(PIN_PIR) == HIGH) {
    lastMotionMs = now;
    if (!lightOn) {
      lightOn = true;
      digitalWrite(PIN_RELAY, HIGH);
      updateDisplay();
    }
  }

  if (lightOn && (now - lastMotionMs >= HOLD_TIMEOUT_MS)) {
    lightOn = false;
    digitalWrite(PIN_RELAY, LOW);
    updateDisplay();
  }

  if (now - lastDhtMs >= 2000) {
    lastDhtMs = now;
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
      roomTemp = t;
      roomHum = h;
      updateDisplay();
    }
  }
}`,
      workingPrinciple: [
        "1. Retriggerable Occupancy Timer: Every HIGH pulse from the PIR sensor refreshes lastMotionMs = millis(), extending the 15-second light-on window seamlessly while people are in the room.",
        "2. Event-Driven Display Refresh: The OLED is redrawn only when light state changes or new DHT22 telemetry arrives, avoiding unnecessary I2C bus congestion.",
        "3. Shared I2C Bus: Wire.begin(21, 22) configures hardware I2C on ESP32 to drive the SSD1306 at address 0x3C."
      ],
      debuggingGuide: [
        {
          symptom: "OLED screen stays completely blank",
          cause: "Wrong I2C address (0x3C vs 0x3D) or swapped SDA/SCL pins.",
          fix: "Run an I2C scanner sketch to confirm 0x3C and verify SDA=GPIO21, SCL=GPIO22."
        },
        {
          symptom: "PIR sensor triggers falsely every few seconds",
          cause: "HC-SR501 sensitivity pot set too high or placed near a warm air vent / Wi-Fi antenna.",
          fix: "Turn sensitivity trimmer counter-clockwise and add a 100 µF decoupling cap across PIR VCC/GND."
        }
      ],
      labConfig: {
        name: "Smart Home Room Controller",
        description: "PIR occupancy + DHT22 climate + Relay + I2C OLED status display.",
        boardId: "esp32",
        boardPos: { x: 110, y: 60 },
        components: [
          { id: "c1", type: "pir", x: 500, y: 60, props: { motion: false } },
          { id: "c2", type: "dht22", x: 500, y: 200, props: { temp: 24.5, humidity: 52 } },
          { id: "c3", type: "oled", x: 500, y: 340, props: { lines: ["SMART ROOM", "Ready...", ""] } },
          { id: "c4", type: "relay", x: 690, y: 180, props: { energized: false } }
        ],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D13", to: "c1:out", color: "#eab308" },
          { id: "w4", from: "board:3V3", to: "c2:vcc", color: "#ef4444" },
          { id: "w5", from: "board:GND1", to: "c2:gnd", color: "#1e293b" },
          { id: "w6", from: "board:D4", to: "c2:data", color: "#22c55e" },
          { id: "w7", from: "board:3V3", to: "c3:vcc", color: "#ef4444" },
          { id: "w8", from: "board:GND1", to: "c3:gnd", color: "#1e293b" },
          { id: "w9", from: "board:D22", to: "c3:scl", color: "#38bdf8" },
          { id: "w10", from: "board:D21", to: "c3:sda", color: "#a855f7" },
          { id: "w11", from: "board:VIN", to: "c4:vcc", color: "#ef4444" },
          { id: "w12", from: "board:D26", to: "c4:in", color: "#f97316" },
          { id: "w13", from: "board:GND2", to: "c4:gnd", color: "#1e293b" }
        ],
        code: `// Smart Home Room Controller
pinMode(13, INPUT);
pinMode(26, OUTPUT);
let lightOn = false;

async function loop() {
  const motion = digitalRead(13) === HIGH;
  const { temp, humidity } = readDHT(4);
  lightOn = motion;
  digitalWrite(26, lightOn ? HIGH : LOW);

  oledPrint(
    "SMART ROOM CTRL",
    "T:" + temp.toFixed(1) + "C H:" + humidity.toFixed(0) + "%",
    "Light: " + (lightOn ? "ON" : "IDLE")
  );
  await delay(500);
}`
      }
    },

    {
      id: "sensor_dashboard",
      number: 5,
      title: "Multi-Sensor Monitoring Dashboard",
      subtitle: "DHT22 + MQ-2 relative ADC signal + structured telemetry (not calibrated PPM)",
      difficulty: "intermediate",
      domain: "Environmental Telemetry Demo",
      safetyNote: "MQ-2 values and thresholds here are simulated, relative signals—not calibrated gas concentration. This project is not a certified gas detector, smoke alarm, or life-safety device. Do not rely on it to protect people or property.",
      mcu: "ESP32 DevKit V1",
      protocols: "Single-wire digital (DHT22), ADC (MQ-2), UART 115200",
      objective:
        "Read a DHT22 and an MQ-2 module's analog output, demonstrate example signal thresholds, and emit telemetry frames for a host dashboard. The thresholds do not identify safe or unsafe air.",
      architecture:
        "The MQ-2 analog output is scaled to the selected board's ADC range and read on GPIO35 while the DHT22 connects to GPIO4. Firmware packages temperature, humidity, raw/relative sensor signal, and example threshold state into JSON telemetry. This example is not a calibrated concentration measurement.",
      bom: [
        { part: "ESP32 DevKit V1", qty: 1, spec: "3.3V MCU", role: "Sensor fusion & telemetry" },
        { part: "MQ-2 Gas/Smoke Sensor", qty: 1, spec: "Check module supply and output range", role: "Relative response demo (GPIO35)" },
        { part: "DHT22 Sensor", qty: 1, spec: "Temp + Humidity", role: "Ambient climate (GPIO4)" },
        { part: "Voltage Divider (10k + 20k)", qty: 1, spec: "5V -> 3.3V scaling", role: "Protects ESP32 ADC pin" },
        { part: "Piezo Buzzer + Red LED", qty: 1, spec: "Demo indicator outputs", role: "Example threshold indicator (GPIO25/GPIO2)" }
      ],
      svgDiagram: wrapSvg(
        740,
        240,
        svgBox(25, 35, 165, 65, "MQ-2 Gas Sensor", "5V -> 3.3V Div -> GPIO35", "var(--accent-amber)") +
          svgBox(25, 135, 165, 65, "DHT22 Sensor", "GPIO4 (1-Wire)", "var(--accent-blue)") +
          svgArrow(190, 67, 265, 100, "Relative ADC signal") +
          svgArrow(190, 167, 265, 135, "T & RH") +
          svgBox(265, 50, 210, 140, "ESP32 Telemetry", "Fusion + JSON Serializer", "var(--accent-teal)") +
          svgArrow(475, 80, 555, 67, "UART 115200") +
          svgArrow(475, 155, 555, 167, "Demo threshold") +
          svgBox(555, 35, 160, 65, "Host Dashboard", "JSON Frame Stream", "var(--accent-green)") +
          svgBox(555, 135, 160, 65, "LED + Buzzer", "Demo Indicator", "var(--accent-red)")
      ),
      filename: "sensor_dashboard.ino",
      code: `#include <Arduino.h>
#include <DHT.h>

constexpr uint8_t PIN_MQ2_AO = 35;
constexpr uint8_t PIN_DHT    = 4;
constexpr uint8_t PIN_LED    = 2;
constexpr uint8_t PIN_BUZZER = 25;

constexpr uint16_t DEMO_SIGNAL_WARN = 300;
constexpr uint16_t DEMO_SIGNAL_HIGH = 600;

DHT dht(PIN_DHT, DHT22);
uint32_t seqId = 0;
uint32_t lastTickMs = 0;

uint16_t relativeSignalForDemo(uint16_t adcRaw) {
  // Scaled ADC reading for this demonstration only; not a gas concentration.
  return static_cast<uint16_t>((adcRaw * 1000UL) / 4095UL);
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  dht.begin();
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
}

void loop() {
  if (millis() - lastTickMs < 1000) return;
  lastTickMs = millis();

  uint16_t mq2Raw = analogRead(PIN_MQ2_AO);
  uint16_t signalLevel = relativeSignalForDemo(mq2Raw);
  float temp = dht.readTemperature();
  float hum  = dht.readHumidity();
  if (isnan(temp)) temp = 0.0f;
  if (isnan(hum))  hum  = 0.0f;

  const char* level = "BELOW DEMO THRESHOLD";
  if (signalLevel >= DEMO_SIGNAL_HIGH) {
    level = "HIGH DEMO SIGNAL";
    digitalWrite(PIN_LED, HIGH);
    tone(PIN_BUZZER, 2400, 400);
  } else if (signalLevel >= DEMO_SIGNAL_WARN) {
    level = "MID DEMO SIGNAL";
    digitalWrite(PIN_LED, HIGH);
    noTone(PIN_BUZZER);
  } else {
    digitalWrite(PIN_LED, LOW);
    noTone(PIN_BUZZER);
  }

  Serial.printf("{\\"seq\\":%lu,\\"ts\\":%lu,\\"temp\\":%.1f,\\"hum\\":%.1f,\\"relative_signal\\":%u,\\"demo_state\\":\\"%s\\"}\\n",
                ++seqId, millis(), temp, hum, signalLevel, level);
}`,
      workingPrinciple: [
        "1. Mixed-Signal Acquisition: Combines DHT22 single-wire digital readings with analog MQ-2 module output.",
        "2. Level Translation: Because the MQ-2 heater and divider run at 5V, a 10 kΩ / 20 kΩ divider scales 5V down to 3.33V to protect the ESP32 ADC.",
        "3. Structured Framing: Emitting newline-delimited JSON with a monotonic sequence ID lets downstream Python/Node dashboards detect dropped packets."
      ],
      debuggingGuide: [
        {
          symptom: "MQ-2 output changes during warm-up",
          cause: "Sensor response depends on warm-up, module design, environment, calibration, and sensor age.",
          fix: "Follow the exact sensor/module datasheet for heater power, preheat, calibration, and measurement limits. This demo does not calculate PPM."
        },
        {
          symptom: "JSON parser on PC fails intermittently",
          cause: "Debug Serial.println() messages mixed into the JSON telemetry stream.",
          fix: "Ensure only valid JSON lines are printed on Serial, or prefix debug logs with '#'."
        }
      ],
      labConfig: {
        name: "Multi-Sensor Monitoring Dashboard",
        description: "DHT22 + MQ-2 relative signal telemetry with example indicators; not a safety alarm.",
        boardId: "esp32",
        boardPos: { x: 110, y: 70 },
        components: [
          { id: "c1", type: "dht22", x: 510, y: 70, props: { temp: 25.0, humidity: 55 } },
          { id: "c2", type: "mq2", x: 510, y: 215, props: { ppm: 140, agarbatti: false } },
          { id: "c3", type: "led", x: 510, y: 370, props: { color: "#ef4444", brightness: 0 } },
          { id: "c4", type: "buzzer", x: 680, y: 370, props: { active: false, freq: 2400 } },
          { id: "c5", type: "agarbatti", x: 680, y: 120, props: { lit: false, smokePpm: 820 } }
        ],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D4", to: "c1:data", color: "#22c55e" },
          { id: "w4", from: "board:VIN", to: "c2:vcc", color: "#ef4444" },
          { id: "w5", from: "board:GND2", to: "c2:gnd", color: "#1e293b" },
          { id: "w6", from: "board:D35", to: "c2:ao", color: "#eab308" },
          { id: "w7", from: "board:D2", to: "c3:an", color: "#ef4444" },
          { id: "w8", from: "board:GND1", to: "c3:cat", color: "#1e293b" },
          { id: "w9", from: "board:D25", to: "c4:pos", color: "#38bdf8" },
          { id: "w10", from: "board:GND2", to: "c4:neg", color: "#1e293b" }
        ],
        code: `// Multi-Sensor Monitoring Dashboard
pinMode(2, OUTPUT);
pinMode(25, OUTPUT);

async function loop() {
  const { temp, humidity } = readDHT(4);
  const relativeSignal = Math.round((analogRead(35) / 4095) * 1000);
  const demoThresholdReached = relativeSignal >= 500;
  digitalWrite(2, demoThresholdReached ? HIGH : LOW);
  digitalWrite(25, demoThresholdReached ? HIGH : LOW);
  Serial.println(JSON.stringify({ temp: +temp.toFixed(1), hum: +humidity.toFixed(0), relativeSignal }));
  await delay(900);
}`
      }
    },

    {
      id: "energy_meter",
      number: 6,
      title: "Low-Voltage Energy Measurement Simulation",
      safetyNote: "This is a teaching example, not a calibrated or certified energy meter. Never connect an MCU or breadboard directly to mains voltage. Mains measurement can be lethal and requires properly rated isolated equipment, protection, enclosure, and a qualified person.",
      subtitle: "AC voltage/current ADC sampling, True-RMS math & kWh accumulation",
      difficulty: "intermediate",
      domain: "Smart Grid / Industrial Power",
      mcu: "ESP32 DevKit V1",
      protocols: "Dual-Channel 12-bit ADC, I2C OLED",
      objective:
        "Explore RMS, power, and energy calculations using simulated sensor waveforms. This uncalibrated example is for low-voltage learning and is not a meter design to connect to mains.",
      architecture:
        "Two analog channels (GPIO34 and GPIO35) model voltage-sensor and current-sensor outputs. The sample loop demonstrates offset tracking and RMS/power calculations; actual sample timing, phase alignment, sensor calibration, isolation, and protection must be engineered for the selected hardware and mains frequency.",
      bom: [
        { part: "ESP32 DevKit V1", qty: 1, spec: "Dual ADC1 channels", role: "DSP & RMS calculation" },
        { part: "ZMPT101B Voltage Sensor", qty: 1, spec: "AC isolation + bias", role: "AC voltage sense (GPIO34)" },
        { part: "ACS712 / SCT-013 Current", qty: 1, spec: "Hall/CT current sense", role: "AC current sense (GPIO35)" },
        { part: "OLED 128x64 I2C", qty: 1, spec: "SSD1306 0x3C", role: "Live kW & kWh readout" }
      ],
      svgDiagram: wrapSvg(
        740,
        240,
        svgBox(25, 35, 165, 65, "AC Voltage Sense", "ZMPT101B -> GPIO34", "var(--accent-blue)") +
          svgBox(25, 135, 165, 65, "AC Current Sense", "ACS712/CT -> GPIO35", "var(--accent-amber)") +
          svgArrow(190, 67, 265, 100, "v(t)") +
          svgArrow(190, 167, 265, 135, "i(t)") +
          svgBox(265, 50, 220, 140, "ESP32 DSP Engine", "DC Offset Removal + RMS + kWh", "var(--accent-teal)") +
          svgArrow(485, 120, 560, 120, "I2C / UART") +
          svgBox(560, 75, 155, 90, "OLED + Logger", "Vrms, Irms, W, kWh", "var(--accent-green)")
      ),
      filename: "energy_meter.ino",
      code: `#include <Arduino.h>
#include <math.h>

constexpr uint8_t PIN_V_ADC = 34;
constexpr uint8_t PIN_I_ADC = 35;

constexpr float V_CAL = 230.0f / 0.70f; // Calibration factor (Vrms / V_adc_rms)
constexpr float I_CAL = 10.0f  / 0.50f; // Calibration factor (Arms / V_adc_rms)
constexpr float ADC_VREF = 3.3f;

double totalKwh = 0.0;
uint32_t lastEnergyMs = 0;

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  lastEnergyMs = millis();
  Serial.println("Digital Energy Meter Initialized");
}

void measurePowerWindow(float& vRms, float& iRms, float& realPower, float& pf) {
  constexpr uint16_t SAMPLES = 400;
  double sumV2 = 0.0, sumI2 = 0.0, sumP = 0.0;
  float vMean = 1.65f, iMean = 1.65f;

  for (uint16_t n = 0; n < SAMPLES; n++) {
    float vInst = (analogRead(PIN_V_ADC) / 4095.0f) * ADC_VREF;
    float iInst = (analogRead(PIN_I_ADC) / 4095.0f) * ADC_VREF;

    // Digital high-pass filter to track & remove 1.65V DC bias
    vMean += 0.01f * (vInst - vMean);
    iMean += 0.01f * (iInst - iMean);

    float vAc = (vInst - vMean) * V_CAL;
    float iAc = (iInst - iMean) * I_CAL;

    sumV2 += vAc * vAc;
    sumI2 += iAc * iAc;
    sumP  += vAc * iAc;
    delayMicroseconds(500); // 400 * 500us = 200ms (10 cycles @ 50Hz)
  }

  vRms = sqrt(sumV2 / SAMPLES);
  iRms = sqrt(sumI2 / SAMPLES);
  realPower = fabs(sumP / SAMPLES);
  float apparentPower = vRms * iRms;
  pf = (apparentPower > 1.0f) ? (realPower / apparentPower) : 1.0f;
}

void loop() {
  float vRms, iRms, watts, pf;
  measurePowerWindow(vRms, iRms, watts, pf);

  uint32_t now = millis();
  double dtHours = (now - lastEnergyMs) / 3600000.0;
  lastEnergyMs = now;
  totalKwh += (watts / 1000.0) * dtHours;

  Serial.printf("Vrms: %.1fV | Irms: %.2fA | P: %.1fW | PF: %.2f | Energy: %.6f kWh\\n",
                vRms, iRms, watts, pf, totalKwh);
}`,
      workingPrinciple: [
        "1. DC Bias Removal: AC sensors bias the waveform around Vcc/2 (1.65V). A single-pole digital tracker (vMean += 0.01 * (vInst - vMean)) isolates the pure AC component.",
        "2. True-RMS & Real Power: Averaging instantaneous v(t)*i(t) over an integer number of AC line cycles (200 ms = 10 cycles at 50 Hz) yields true active power even for non-sinusoidal loads.",
        "3. Energy Integration: Integrating Power (kW) * dt (hours) accumulates kilowatt-hours (kWh)."
      ],
      debuggingGuide: [
        {
          symptom: "Non-zero current (~0.3 A) reported when load is disconnected",
          cause: "ESP32 ADC noise floor and quantization jitter squared during RMS.",
          fix: "Add a noise-gate threshold (e.g., if Irms < 0.08 A, clamp Irms = 0 and watts = 0)."
        },
        {
          symptom: "Power Factor reads > 1.0 or negative",
          cause: "Phase delay between voltage and current sampling or inverted CT polarity.",
          fix: "Interleave V and I reads tightly and flip CT orientation if sumP is negative."
        }
      ],
      labConfig: {
        name: "Digital Energy Meter Sim",
        description: "Simulated, uncalibrated voltage/current ADC example with OLED readout; not for mains wiring.",
        boardId: "esp32",
        boardPos: { x: 110, y: 70 },
        components: [
          { id: "c1", type: "pot", x: 500, y: 80, props: { value: 75 } },
          { id: "c2", type: "pot", x: 500, y: 230, props: { value: 40 } },
          { id: "c3", type: "oled", x: 500, y: 380, props: { lines: ["ENERGY METER", "0.000 kWh", ""] } }
        ],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D34", to: "c1:sig", color: "#eab308" },
          { id: "w4", from: "board:3V3", to: "c2:vcc", color: "#ef4444" },
          { id: "w5", from: "board:GND2", to: "c2:gnd", color: "#1e293b" },
          { id: "w6", from: "board:D35", to: "c2:sig", color: "#f97316" },
          { id: "w7", from: "board:3V3", to: "c3:vcc", color: "#ef4444" },
          { id: "w8", from: "board:GND1", to: "c3:gnd", color: "#1e293b" },
          { id: "w9", from: "board:D22", to: "c3:scl", color: "#38bdf8" },
          { id: "w10", from: "board:D21", to: "c3:sda", color: "#a855f7" }
        ],
        code: `// Digital Energy Meter Simulation
let kwh = 0;
async function loop() {
  const vRms = 210 + (analogRead(34) / 4095) * 30;
  const iRms = (analogRead(35) / 4095) * 10;
  const watts = vRms * iRms * 0.92;
  kwh += (watts / 1000) * (0.8 / 3600);
  oledPrint("ENERGY METER", vRms.toFixed(0) + "V  " + iRms.toFixed(2) + "A", watts.toFixed(0) + "W " + kwh.toFixed(5) + "kWh");
  Serial.println("P=" + watts.toFixed(1) + "W | kWh=" + kwh.toFixed(5));
  await delay(800);
}`
      }
    },

    {
      id: "rtos_scheduler",
      number: 7,
      title: "FreeRTOS Task Scheduling Demonstration",
      subtitle: "Dual prioritized tasks, vTaskDelayUntil & thread-safe Queue IPC",
      difficulty: "advanced",
      domain: "Real-Time Embedded Systems",
      mcu: "ESP32 Dual-Core (ESP-IDF / Arduino FreeRTOS)",
      protocols: "FreeRTOS Kernel, xQueue, Mutex-safe Serial",
      objective:
        "Demonstrate deterministic real-time multitasking using FreeRTOS: separate a high-priority producer task (periodic sensor sampling) from a lower-priority consumer task (telemetry & LED actuation) communicating via a thread-safe FreeRTOS Queue.",
      architecture:
        "TaskSensor (Priority 2, Core 1) wakes every 200 ms via vTaskDelayUntil, samples an analog input, and pushes a SensorPacket struct into xSensorQueue (depth 8). TaskTelemetry (Priority 1, Core 1) blocks indefinitely on xQueueReceive(portMAX_DELAY), consuming packets with zero CPU spin-wait and toggling a status LED.",
      bom: [
        { part: "ESP32 DevKit V1", qty: 1, spec: "Dual-core Xtensa LX6", role: "Runs FreeRTOS SMP kernel" },
        { part: "Potentiometer / Sensor", qty: 1, spec: "10 kΩ analog", role: "Producer input (GPIO34)" },
        { part: "Status LED + 220Ω", qty: 1, spec: "5mm Blue/Green", role: "Consumer activity (GPIO2)" }
      ],
      svgDiagram: wrapSvg(
        740,
        220,
        svgBox(25, 65, 185, 85, "TaskSensor (Prio 2)", "vTaskDelayUntil(200ms)", "var(--accent-blue)") +
          svgArrow(210, 107, 290, 107, "xQueueSend") +
          svgBox(290, 65, 160, 85, "xSensorQueue", "Depth: 8 structs", "var(--accent-amber)") +
          svgArrow(450, 107, 530, 107, "xQueueReceive") +
          svgBox(530, 65, 185, 85, "TaskTelemetry (Prio 1)", "Logs UART + Toggles LED", "var(--accent-teal)")
      ),
      filename: "rtos_scheduler.ino",
      code: `#include <Arduino.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "freertos/queue.h"

constexpr uint8_t PIN_ADC = 34;
constexpr uint8_t PIN_LED = 2;

struct SensorPacket {
  uint32_t seq;
  uint32_t tickMs;
  uint16_t rawAdc;
};

QueueHandle_t xSensorQueue = nullptr;

void TaskSensor(void* pvParameters) {
  (void)pvParameters;
  TickType_t xLastWakeTime = xTaskGetTickCount();
  const TickType_t xPeriod = pdMS_TO_TICKS(200);
  uint32_t seq = 0;

  for (;;) {
    SensorPacket pkt;
    pkt.seq = ++seq;
    pkt.tickMs = millis();
    pkt.rawAdc = analogRead(PIN_ADC);

    if (xQueueSend(xSensorQueue, &pkt, pdMS_TO_TICKS(10)) != pdPASS) {
      Serial.println("[WARN] Queue full — packet dropped!");
    }
    vTaskDelayUntil(&xLastWakeTime, xPeriod);
  }
}

void TaskTelemetry(void* pvParameters) {
  (void)pvParameters;
  SensorPacket rx;
  bool ledState = false;

  for (;;) {
    if (xQueueReceive(xSensorQueue, &rx, portMAX_DELAY) == pdPASS) {
      ledState = !ledState;
      digitalWrite(PIN_LED, ledState ? HIGH : LOW);
      Serial.printf("[Core %d] Seq=%lu | t=%lums | ADC=%u\\n",
                    xPortGetCoreID(), rx.seq, rx.tickMs, rx.rawAdc);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED, OUTPUT);
  analogReadResolution(12);

  xSensorQueue = xQueueCreate(8, sizeof(SensorPacket));
  configASSERT(xSensorQueue != nullptr);

  xTaskCreatePinnedToCore(TaskSensor,    "SensorTask",    2048, nullptr, 2, nullptr, 1);
  xTaskCreatePinnedToCore(TaskTelemetry, "TelemetryTask", 4096, nullptr, 1, nullptr, 1);
}

void loop() {
  vTaskDelay(portMAX_DELAY); // Idle; work is handled by RTOS tasks
}`,
      workingPrinciple: [
        "1. Deterministic Periodicity: vTaskDelayUntil() measures from the previous wake tick, preventing cumulative drift caused by execution time.",
        "2. Zero-CPU Blocking: xQueueReceive(..., portMAX_DELAY) puts TaskTelemetry into the Blocked state until data arrives, freeing 100% of CPU cycles.",
        "3. Priority Preemption: Because TaskSensor has Priority 2 > Priority 1, it preempts TaskTelemetry immediately when its 200 ms timer expires."
      ],
      debuggingGuide: [
        {
          symptom: "Guru Meditation Error: Stack overflow in TaskTelemetry",
          cause: "Serial.printf() uses ~1.5 KB of stack; 1024-byte stack allocation overflows.",
          fix: "Allocate >= 4096 bytes for tasks using printf/Wi-Fi and check uxTaskGetStackHighWaterMark()."
        },
        {
          symptom: "Task watchdog triggered (TWDT)",
          cause: "A high-priority task has an infinite loop without vTaskDelay() or blocking queue call.",
          fix: "Ensure every RTOS task yields via vTaskDelay, vTaskDelayUntil, or a blocking IPC primitive."
        }
      ],
      svgDiagram: wrapSvg(
        740,
        220,
        svgBox(25, 65, 155, 85, "DHT22 Sensor", "GPIO4 (1-Wire)", "var(--accent-blue)") +
          svgArrow(180, 107, 250, 107, "Sample") +
          svgBox(250, 45, 220, 125, "ESP32 IoT Node", "Wi-Fi FSM + TWDT (10s)", "var(--accent-teal)") +
          svgArrow(470, 107, 550, 107, "MQTT/TCP") +
          svgBox(550, 65, 165, 85, "MQTT Broker", "factory/node01/telemetry", "var(--accent-green)")
      ),
      filename: "iot_monitoring_node.ino",
      code: `#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <DHT.h>
#include <esp_task_wdt.h>

constexpr char WIFI_SSID[]   = "Factory_IoT";
constexpr char WIFI_PASS[]   = "YourSecurePass";
constexpr char MQTT_BROKER[] = "broker.hivemq.com";
constexpr uint16_t MQTT_PORT = 1883;
constexpr char MQTT_TOPIC[]  = "factory/node01/telemetry";

constexpr uint8_t PIN_DHT = 4;
constexpr uint8_t PIN_LED = 2;
constexpr uint32_t WDT_TIMEOUT_SEC = 10;

WiFiClient espClient;
PubSubClient mqtt(espClient);
DHT dht(PIN_DHT, DHT22);

uint32_t lastMqttRetryMs = 0;
uint32_t lastPublishMs   = 0;

void ensureConnectivity() {
  if (WiFi.status() != WL_CONNECTED) {
    digitalWrite(PIN_LED, LOW);
    return; // Wi-Fi auto-reconnect runs in background
  }
  if (!mqtt.connected() && (millis() - lastMqttRetryMs >= 5000)) {
    lastMqttRetryMs = millis();
    String clientId = "esp32-node01-" + String((uint32_t)ESP.getEfuseMac(), HEX);
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("[MQTT] Connected");
      digitalWrite(PIN_LED, HIGH);
    } else {
      Serial.printf("[MQTT] Connect failed, rc=%d\\n", mqtt.state());
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED, OUTPUT);
  dht.begin();

  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  mqtt.setServer(MQTT_BROKER, MQTT_PORT);

  esp_task_wdt_init(WDT_TIMEOUT_SEC, true); // Reset chip on timeout
  esp_task_wdt_add(nullptr);
}

void loop() {
  esp_task_wdt_reset(); // Feed hardware watchdog
  ensureConnectivity();
  mqtt.loop();

  if (mqtt.connected() && (millis() - lastPublishMs >= 5000)) {
    lastPublishMs = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (!isnan(t) && !isnan(h)) {
      char payload[128];
      snprintf(payload, sizeof(payload),
               "{\\"node\\":\\"node01\\",\\"temp\\":%.1f,\\"hum\\":%.1f,\\"rssi\\":%d}",
               t, h, WiFi.RSSI());
      mqtt.publish(MQTT_TOPIC, payload);
      Serial.println(payload);
    }
  }
}`,
      workingPrinciple: [
        "1. Non-Blocking Reconnection: WiFi.setAutoReconnect(true) + 5-second MQTT retry avoids blocking loop() so the watchdog never starves during an outage.",
        "2. Hardware Task Watchdog (TWDT): If a buggy TCP socket or library call hangs for > 10 seconds, the ESP32 automatically resets to restore service.",
        "3. Link Diagnostics: Including WiFi.RSSI() in the JSON payload lets operators monitor RF signal health remotely."
      ],
      debuggingGuide: [
        {
          symptom: "Device resets every 10 seconds with 'Task watchdog got triggered'",
          cause: "WiFi.begin() or mqtt.connect() is blocking inside a tight while() loop.",
          fix: "Remove blocking while(WiFi.status() != WL_CONNECTED) loops or call esp_task_wdt_reset()."
        },
        {
          symptom: "MQTT disconnects immediately after connecting (rc=5 or rc=-2)",
          cause: "Duplicate MQTT Client ID on the broker or firewall blocking port 1883.",
          fix: "Derive a unique Client ID from ESP.getEfuseMac() and verify broker reachability."
        }
      ],
      labConfig: {
        name: "IoT Device Monitoring Node",
        description: "ESP32 Wi-Fi + MQTT telemetry simulation with DHT22 and status LED.",
        boardId: "esp32",
        boardPos: { x: 120, y: 70 },
        components: [
          { id: "c1", type: "dht22", x: 520, y: 90, props: { temp: 25.4, humidity: 54 } },
          { id: "c2", type: "led", x: 520, y: 270, props: { color: "#38bdf8", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D4", to: "c1:data", color: "#eab308" },
          { id: "w4", from: "board:D2", to: "c2:an", color: "#38bdf8" },
          { id: "w5", from: "board:GND1", to: "c2:cat", color: "#1e293b" }
        ],
        code: `// IoT Telemetry Node Simulation
pinMode(2, OUTPUT);
async function loop() {
  const { temp, humidity } = readDHT(4);
  digitalWrite(2, HIGH);
  Serial.println("MQTT PUB factory/node01 -> " + JSON.stringify({ temp: +temp.toFixed(1), hum: +humidity.toFixed(0) }));
  await delay(250);
  digitalWrite(2, LOW);
  await delay(1000);
}`
      }
    },

    {
      id: "embedded_comms",
      number: 9,
      title: "Embedded Communication System (UART Framing + CRC-8)",
      subtitle: "Binary packet protocol with 0xAA SOF, length, payload & CRC-8 checksum",
      difficulty: "advanced",
      domain: "Automotive / Industrial Fieldbus",
      mcu: "ESP32 / STM32 / AVR (UART2 Loopback or Node-to-Node)",
      protocols: "UART (115200 8N1), CRC-8 (Poly 0x07)",
      objective:
        "Design a robust binary UART communication protocol with a Start-of-Frame (SOF) delimiter, payload length field, byte-level parser state machine, and CRC-8 error detection.",
      architecture:
        "A transmitter packs telemetry into [0xAA][LEN][CMD][DATA...][CRC8]. On the receiver side, an asynchronous byte-by-byte FSM (WAIT_SOF -> READ_LEN -> READ_PAYLOAD -> READ_CRC) reassembles frames across arbitrary UART chunk boundaries and validates CRC-8 (polynomial 0x07) before dispatching.",
      bom: [
        { part: "ESP32 DevKit V1", qty: 1, spec: "Hardware UART2 (GPIO16/17)", role: "Protocol TX/RX testbed" },
        { part: "Jumper Wire (Loopback)", qty: 1, spec: "GPIO17 -> GPIO16", role: "TX2 to RX2 loopback" },
        { part: "Status LED + 220Ω", qty: 1, spec: "5mm Green", role: "Valid CRC blink (GPIO2)" }
      ],
      svgDiagram: wrapSvg(
        740,
        220,
        svgBox(25, 65, 175, 85, "TX Frame Builder", "[0xAA][LEN][PAYLOAD][CRC8]", "var(--accent-blue)") +
          svgArrow(200, 107, 275, 107, "UART TX2") +
          svgBox(275, 50, 200, 115, "Byte Parser FSM", "SOF -> LEN -> DATA -> CRC", "var(--accent-teal)") +
          svgArrow(475, 107, 555, 107, "CRC Pass") +
          svgBox(555, 65, 160, 85, "Command Handler", "Ack + LED Pulse", "var(--accent-green)")
      ),
      filename: "embedded_uart_crc8.ino",
      code: `#include <Arduino.h>

constexpr uint8_t FRAME_SOF    = 0xAA;
constexpr uint8_t MAX_PAYLOAD  = 32;
constexpr uint8_t PIN_LED      = 2;

// CRC-8 (Poly 0x07, Init 0x00)
uint8_t crc8(const uint8_t* data, size_t len) {
  uint8_t crc = 0x00;
  for (size_t i = 0; i < len; i++) {
    crc ^= data[i];
    for (uint8_t b = 0; b < 8; b++) {
      crc = (crc & 0x80) ? static_cast<uint8_t>((crc << 1) ^ 0x07) : static_cast<uint8_t>(crc << 1);
    }
  }
  return crc;
}

enum class RxState : uint8_t { WAIT_SOF, READ_LEN, READ_PAYLOAD, READ_CRC };
RxState rxState = RxState::WAIT_SOF;
uint8_t rxLen = 0;
uint8_t rxIdx = 0;
uint8_t rxBuf[MAX_PAYLOAD];

void sendFrame(const uint8_t* payload, uint8_t len) {
  if (len == 0 || len > MAX_PAYLOAD) return;
  uint8_t crc = crc8(payload, len);
  Serial2.write(FRAME_SOF);
  Serial2.write(len);
  Serial2.write(payload, len);
  Serial2.write(crc);
}

void processByte(uint8_t byteIn) {
  switch (rxState) {
    case RxState::WAIT_SOF:
      if (byteIn == FRAME_SOF) rxState = RxState::READ_LEN;
      break;

    case RxState::READ_LEN:
      if (byteIn > 0 && byteIn <= MAX_PAYLOAD) {
        rxLen = byteIn;
        rxIdx = 0;
        rxState = RxState::READ_PAYLOAD;
      } else {
        rxState = RxState::WAIT_SOF;
      }
      break;

    case RxState::READ_PAYLOAD:
      rxBuf[rxIdx++] = byteIn;
      if (rxIdx >= rxLen) rxState = RxState::READ_CRC;
      break;

    case RxState::READ_CRC: {
      uint8_t calc = crc8(rxBuf, rxLen);
      if (calc == byteIn) {
        digitalWrite(PIN_LED, HIGH);
        Serial.printf("[RX OK] len=%u cmd=0x%02X val=%u\\n", rxLen, rxBuf[0], rxLen > 1 ? rxBuf[1] : 0);
      } else {
        Serial.printf("[RX CRC ERR] got=0x%02X expected=0x%02X\\n", byteIn, calc);
      }
      rxState = RxState::WAIT_SOF;
      break;
    }
  }
}

void setup() {
  Serial.begin(115200);
  Serial2.begin(115200, SERIAL_8N1, 16, 17); // RX2=16, TX2=17
  pinMode(PIN_LED, OUTPUT);
  Serial.println("UART CRC-8 Loopback Ready (Wire GPIO17 -> GPIO16)");
}

uint32_t lastTxMs = 0;
uint8_t counter = 0;

void loop() {
  while (Serial2.available()) {
    processByte(static_cast<uint8_t>(Serial2.read()));
  }

  if (millis() - lastTxMs >= 1000) {
    lastTxMs = millis();
    digitalWrite(PIN_LED, LOW);
    uint8_t msg[2] = { 0x10, counter++ };
    sendFrame(msg, sizeof(msg));
  }
}`,
      workingPrinciple: [
        "1. Streaming FSM: Serial bytes arrive asynchronously; a 4-state parser handles partial reads without blocking or fixed delays.",
        "2. Bounded Length Check: Rejecting rxLen == 0 or rxLen > MAX_PAYLOAD prevents buffer-overflow attacks from corrupted length bytes.",
        "3. CRC-8 Integrity: Polynomial 0x07 detects all single-bit, double-bit, and burst errors up to 8 bits long."
      ],
      debuggingGuide: [
        {
          symptom: "Parser never leaves WAIT_SOF on loopback test",
          cause: "Missing jumper between TX2 (GPIO17) and RX2 (GPIO16), or baud rate mismatch.",
          fix: "Connect GPIO17 to GPIO16 and verify both nodes use 115200 8N1."
        },
        {
          symptom: "False framing if payload contains 0xAA after a dropped byte",
          cause: "Raw 0xAA in payload mimics SOF during resynchronization.",
          fix: "For production links, use COBS (Consistent Overhead Byte Stuffing) or SLIP escaping so SOF never appears in payload."
        }
      ],
      svgDiagram: wrapSvg(
        740,
        220,
        svgBox(20, 65, 165, 85, "RC Anti-Alias + ADC", "fc=482Hz -> GPIO34", "var(--accent-blue)") +
          svgArrow(185, 107, 255, 107, "1 kHz ISR") +
          svgBox(255, 60, 200, 95, "SPSC Ring Buffer", "256 Samples (Lock-Free)", "var(--accent-amber)") +
          svgArrow(455, 107, 530, 107, "Main Loop") +
          svgBox(530, 65, 185, 85, "16-Tap Moving Avg", "O(1) Running Sum -> UART", "var(--accent-teal)")
      ),
      filename: "daq_ring_buffer.ino",
      code: `#include <Arduino.h>

constexpr uint8_t  PIN_ADC      = 34;
constexpr uint16_t RING_SIZE    = 256; // Must be power of 2
constexpr uint16_t RING_MASK    = RING_SIZE - 1;
constexpr uint8_t  AVG_TAPS     = 16;

volatile uint16_t ringBuf[RING_SIZE];
volatile uint16_t ringHead = 0;
volatile uint16_t ringTail = 0;
volatile uint32_t overflowCount = 0;

hw_timer_t* daqTimer = nullptr;

void IRAM_ATTR onDaqTimer() {
  uint16_t nextHead = (ringHead + 1) & RING_MASK;
  if (nextHead == ringTail) {
    overflowCount++;
    return; // Buffer full: drop newest sample safely
  }
  ringBuf[ringHead] = static_cast<uint16_t>(analogRead(PIN_ADC));
  ringHead = nextHead;
}

// O(1) Moving Average Filter State
uint16_t firWindow[AVG_TAPS] = {0};
uint8_t  firIdx = 0;
uint32_t firSum = 0;

uint16_t updateMovingAvg(uint16_t sample) {
  firSum -= firWindow[firIdx];
  firWindow[firIdx] = sample;
  firSum += sample;
  firIdx = (firIdx + 1) % AVG_TAPS;
  return static_cast<uint16_t>(firSum / AVG_TAPS);
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);

  // 80 MHz / 80 = 1 MHz tick -> alarm every 1000 ticks = 1 kHz
  daqTimer = timerBegin(0, 80, true);
  timerAttachInterrupt(daqTimer, &onDaqTimer, true);
  timerAlarmWrite(daqTimer, 1000, true);
  timerAlarmEnable(daqTimer);

  Serial.println("1 kHz DAQ Ring Buffer Started");
}

uint32_t lastPrintMs = 0;
uint16_t latestFiltered = 0;
uint32_t processedSamples = 0;

void loop() {
  while (ringTail != ringHead) {
    uint16_t raw = ringBuf[ringTail];
    ringTail = (ringTail + 1) & RING_MASK;
    latestFiltered = updateMovingAvg(raw);
    processedSamples++;
  }

  if (millis() - lastPrintMs >= 250) {
    lastPrintMs = millis();
    Serial.printf("Samples=%lu | Filtered=%u | Overflows=%lu\\n",
                  processedSamples, latestFiltered, overflowCount);
  }
}`,
      workingPrinciple: [
        "1. Hardware Timer Determinism: Sampling inside a 1 kHz hardware timer ISR eliminates loop() jitter.",
        "2. Lock-Free SPSC Ring Buffer: Single-Producer (ISR) writes only ringHead; Single-Consumer (loop) writes only ringTail. Power-of-two masking (& RING_MASK) avoids slow modulo division inside the ISR.",
        "3. O(1) Moving Average: Subtracting the oldest sample and adding the newest keeps filter cost constant regardless of tap count."
      ],
      debuggingGuide: [
        {
          symptom: "Crash: 'Cache disabled but cached memory region accessed' in ISR",
          cause: "ISR function missing IRAM_ATTR attribute.",
          fix: "Mark the ISR with IRAM_ATTR so it resides in internal RAM during flash cache operations."
        },
        {
          symptom: "Overflows counter increments steadily",
          cause: "Main loop is blocked by slow Serial printing or delay() calls.",
          fix: "Decimate Serial output (e.g., print every 250 ms) and never call delay() in the consumer loop."
        }
      ]
    },
    {
      id: "ultrasonic_parking",
      number: 8,
      title: "Ultrasonic Parking & Tank Radar",
      subtitle: "HC-SR04 time-of-flight ranging, level-shifted ECHO input & audio buzzer zones",
      difficulty: "beginner",
      domain: "Robotics & Automotive",
      mcu: "ESP32 DevKit V1",
      protocols: "GPIO Pulse Timing, 5V->3.3V Level Shift, Tone PWM",
      objective:
        "Measure obstacle distance from 2 cm to 400 cm with an HC-SR04 module and trigger warning LED + buzzer tones when objects enter the 30 cm danger zone.",
      architecture:
        "TRIG pulses 10 us HIGH on GPIO5, emitting an 8-cycle 40 kHz burst. The 5V ECHO line passes through a 1kOhm/2kOhm voltage divider into GPIO18. Distance d = (us * 0.0343) / 2 drives status LED and piezo tones.",
      bom: [
        { part: "ESP32 DevKit V1", qty: 1, spec: "3.3V dual-core MCU", role: "Timing & buzzer control" },
        { part: "HC-SR04 Ultrasonic", qty: 1, spec: "5V power, 40 kHz burst", role: "Rangefinder (TRIG GPIO5 / ECHO GPIO18)" },
        { part: "1kOhm + 2kOhm Resistors", qty: 2, spec: "1/4W Divider", role: "Drops 5V ECHO to 3.3V safe GPIO level" },
        { part: "Piezo Buzzer + Amber LED", qty: 1, spec: "Active/Passive buzzer", role: "Proximity warning output" }
      ],
      svgDiagram: wrapSvg(
        720,
        200,
        svgBox(30, 65, 165, 70, "HC-SR04 Sonar", "TRIG GPIO5 · ECHO GPIO18", "var(--accent-blue)") +
          svgArrow(195, 100, 270, 100, "Divider 3.3V") +
          svgBox(270, 45, 190, 110, "ESP32 MCU", "pulseIn() -> cm Math", "var(--accent-teal)") +
          svgArrow(460, 100, 540, 100, "GPIO15 / GPIO2") +
          svgBox(540, 60, 150, 80, "Alert Output", "Buzzer + Warning LED", "var(--accent-amber)")
      ),
      filename: "ultrasonic_parking.ino",
      code: `#include <Arduino.h>
constexpr int PIN_TRIG = 5, PIN_ECHO = 18, PIN_BUZ = 15, PIN_LED = 2;
void setup() {
  Serial.begin(115200);
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_LED, OUTPUT);
}
void loop() {
  digitalWrite(PIN_TRIG, LOW); delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);
  long us = pulseIn(PIN_ECHO, HIGH, 25000);
  float cm = us * 0.0343f * 0.5f;
  Serial.printf("Distance: %.1f cm\\n", cm);
  if (cm > 0 && cm < 30.0f) {
    digitalWrite(PIN_LED, HIGH);
    tone(PIN_BUZ, 1100, 140);
  } else {
    digitalWrite(PIN_LED, LOW);
    noTone(PIN_BUZ);
  }
  delay(250);
}`,
      labConfig: {
        name: "Ultrasonic Parking Radar",
        boardId: "esp32",
        components: [
          { id: "c1", type: "ultrasonic", props: { distance: 25 } },
          { id: "c2", type: "led", props: { color: "#d97706", brightness: 0 } },
          { id: "c3", type: "buzzer", props: { active: false, freq: 1100 } }
        ],
        wires: [
          { id: "w1", from: "board:VIN", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND2", to: "c1:gnd", color: "#0f172a" },
          { id: "w3", from: "board:D5", to: "c1:trig", color: "#0284c7" },
          { id: "w4", from: "board:D18", to: "c1:echo", color: "#eab308" },
          { id: "w5", from: "board:D2", to: "c2:an", color: "#d97706" },
          { id: "w6", from: "board:GND1", to: "c2:cat", color: "#0f172a" },
          { id: "w7", from: "board:D15", to: "c3:pos", color: "#16a34a" },
          { id: "w8", from: "board:GND1", to: "c3:neg", color: "#0f172a" }
        ],
        code: `pinMode(2, OUTPUT);\npinMode(15, OUTPUT);\nasync function loop() {\n  const cm = readDistance(5, 18);\n  Serial.println("Distance: " + cm + " cm");\n  if (cm < 30) { digitalWrite(2, HIGH); tone(15, 1100, 140); }\n  else { digitalWrite(2, LOW); noTone(15); }\n  await delay(280);\n}`
      },
      workingPrinciple: [
        "1. Acoustic Trigger: Driving TRIG HIGH for 10 us launches an ultrasonic chirp.",
        "2. Level Protection: A 1kOhm + 2kOhm resistor divider scales 5V ECHO to 3.33V safely.",
        "3. Buzzer Cadence: Sub-30 cm readings turn on the amber indicator LED and sound the buzzer."
      ],
      debuggingGuide: [
        {
          symptom: "Readings stuck at 0 cm",
          cause: "ECHO wired directly to a missing/wrong pin or timeout hit on open sky.",
          fix: "Check ECHO GPIO and aim sensor at a solid flat target at least 3 cm away."
        }
      ]
    },
    {
      id: "plant_watering_node",
      number: 10,
      title: "Automated Plant Moisture & OLED Node",
      subtitle: "Capacitive soil moisture sensing, virtual Water Jar test, hysteresis pump relay & OLED display",
      difficulty: "beginner",
      domain: "Smart Agriculture / IoT",
      mcu: "ESP32 DevKit V1",
      protocols: "12-bit ADC (GPIO34), I2C OLED (GPIO21/22)",
      objective:
        "Monitor plant soil moisture reliably without corroding copper probes, display status on an I2C OLED screen, and prevent pump rapid-cycling using dry/wet hysteresis.",
      architecture:
        "A capacitive soil probe connects to ESP32 ADC1 GPIO34. Raw ADC counts are mapped against bench dry/wet calibration bounds. An I2C OLED shows moisture %, while GPIO2 drives a pump indicator LED.",
      bom: [
        { part: "ESP32 DevKit V1", qty: 1, spec: "3.3V logic", role: "ADC sampling & OLED driver" },
        { part: "Capacitive Soil Moisture Probe", qty: 1, spec: "3.3V analog output", role: "Soil wetness sensing (GPIO34)" },
        { part: "0.96\" SSD1306 I2C OLED", qty: 1, spec: "128x64, addr 0x3C", role: "Live status readout (GPIO21/22)" },
        { part: "Blue Pump LED + 220Ohm", qty: 1, spec: "Indicator", role: "Pump active status (GPIO2)" }
      ],
      svgDiagram: wrapSvg(
        720,
        200,
        svgBox(30, 65, 165, 70, "Soil Probe", "GPIO34 (12-bit ADC)", "var(--accent-blue)") +
          svgArrow(195, 100, 270, 100, "0..3.3V") +
          svgBox(270, 45, 190, 110, "ESP32 MCU", "Hysteresis + Pump", "var(--accent-teal)") +
          svgArrow(460, 75, 540, 65, "I2C") +
          svgArrow(460, 125, 540, 135, "GPIO2") +
          svgBox(540, 30, 150, 65, "I2C OLED", "Soil % Status", "var(--accent-green)") +
          svgBox(540, 110, 150, 65, "Pump LED", "Watering Indicator", "var(--accent-amber)")
      ),
      filename: "plant_watering_node.ino",
      code: `#include <Arduino.h>
constexpr int SOIL_PIN = 34, PUMP_PIN = 2;
void setup() { Serial.begin(115200); pinMode(PUMP_PIN, OUTPUT); }
void loop() {
  int raw = analogRead(SOIL_PIN);
  int pct = constrain(map(raw, 3300, 1400, 0, 100), 0, 100);
  digitalWrite(PUMP_PIN, pct < 45 ? HIGH : LOW);
  Serial.printf("Soil: %d%% | Pump: %s\\n", pct, pct < 45 ? "ON" : "OFF");
  delay(600);
}`,
      labConfig: {
        name: "Plant Soil Monitor (+ Water Jar)",
        boardId: "esp32",
        components: [
          { id: "c1", type: "soil", props: { moisture: 28 } },
          { id: "c2", type: "oled", props: { lines: ["Plant Pal", "Moisture: 28%", "Pump: ON"] } },
          { id: "c3", type: "led", props: { color: "#0284c7", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#0f172a" },
          { id: "w3", from: "board:D34", to: "c1:ao", color: "#eab308" },
          { id: "w4", from: "board:3V3", to: "c2:vcc", color: "#ef4444" },
          { id: "w5", from: "board:GND1", to: "c2:gnd", color: "#0f172a" },
          { id: "w6", from: "board:D22", to: "c2:scl", color: "#0284c7" },
          { id: "w7", from: "board:D21", to: "c2:sda", color: "#a855f7" },
          { id: "w8", from: "board:D2", to: "c3:an", color: "#0284c7" },
          { id: "w9", from: "board:GND1", to: "c3:cat", color: "#0f172a" }
        ],
        code: `pinMode(2, OUTPUT);\nasync function loop() {\n  const moist = readMoisture(34);\n  digitalWrite(2, moist < 45 ? HIGH : LOW);\n  oledPrint("Plant Pal v2", "Soil: " + moist + "%", moist < 45 ? "Pump: ON" : "Healthy");\n  await delay(600);\n}`
      },
      workingPrinciple: [
        "1. Capacitive Sensing: Measures soil dielectric constant without electrolytic probe corrosion.",
        "2. Pour Water Test: In Circuit Lab, select Soil Probe and click Pour Water Jar to watch moisture & OLED react live."
      ],
      debuggingGuide: [
        {
          symptom: "ADC reads noisy jumps when Wi-Fi is active",
          cause: "Connected probe to ESP32 ADC2 pin instead of ADC1.",
          fix: "Move AO wire to GPIO32–GPIO39 (ADC1)."
        }
      ]
    },
    {
      id: "agarbatti_smoke_alarm",
      number: 11,
      title: "Agarbatti (Incense) Smoke & Air Quality Monitor",
      subtitle: "MQ-2 + 1kΩ/2kΩ voltage divider, virtual Agarbatti plume & piezo alarm",
      difficulty: "intermediate",
      domain: "Safety / Environmental Sensing",
      mcu: "ESP32 DevKit V1",
      protocols: "12-bit ADC1 (GPIO34), Voltage Divider, Piezo PWM",
      objective:
        "Safely interface a 5V MQ-2 chemiresistive gas/smoke sensor with an ESP32 3.3V ADC input using a resistor divider, test plume detection with the virtual Agarbatti stimulus, and trigger an audible piezo buzzer and status LED above threshold.",
      architecture:
        "The MQ-2 heater operates from the ESP32 5V VIN rail. Its 0–5V analog output passes through a 1 kΩ + 2 kΩ resistor divider into ESP32 ADC1 GPIO34 (maximum ~3.33V). When the virtual Agarbatti (incense stick) plume elevates smoke density above 420 demo units, GPIO26 sounds a 1480 Hz buzzer tone and lights the alarm indicator.",
      bom: [
        { part: "ESP32 DevKit V1", qty: 1, spec: "3.3V ADC1 GPIO34", role: "Main controller & alarm driver" },
        { part: "MQ-2 Smoke / Gas Sensor", qty: 1, spec: "5V heater + AO output", role: "Relative smoke detection" },
        { part: "Agarbatti (Virtual Incense Source)", qty: 1, spec: "Bench stimulus item", role: "Controlled smoke plume test" },
        { part: "1 kΩ & 2 kΩ Resistors", qty: 2, spec: "1/4W divider", role: "Scales 5V AO safely below 3.3V" },
        { part: "Piezo Buzzer", qty: 1, spec: "Active/Passive 5V/3.3V", role: "1480 Hz audible alert (GPIO26)" }
      ],
      svgDiagram: wrapSvg(
        720,
        210,
        svgBox(25, 65, 160, 75, "Agarbatti + MQ-2", "5V VIN -> 1kΩ/2kΩ -> GPIO34", "var(--accent-amber)") +
          svgArrow(185, 102, 265, 102, "Scaled 0-3.3V") +
          svgBox(265, 45, 195, 115, "ESP32 MCU", "ADC1 Sample + Threshold", "var(--accent-teal)") +
          svgArrow(460, 85, 540, 70, "GPIO26 PWM") +
          svgArrow(460, 130, 540, 145, "GPIO2") +
          svgBox(540, 35, 155, 65, "Piezo Buzzer", "1480 Hz Alarm Tone", "var(--accent-red)") +
          svgBox(540, 120, 155, 65, "Alarm LED", "Visual Indicator", "var(--accent-green)")
      ),
      filename: "agarbatti_smoke_alarm.ino",
      code: `#include <Arduino.h>
constexpr int MQ2_AO = 34;
constexpr int BUZZER_PIN = 26;
constexpr int LED_PIN = 2;
void setup() {
  Serial.begin(115200);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
}
void loop() {
  int signal = analogRead(MQ2_AO);
  bool smoke = signal >= 420;
  digitalWrite(LED_PIN, smoke ? HIGH : LOW);
  if (smoke) tone(BUZZER_PIN, 1480, 180);
  else noTone(BUZZER_PIN);
  Serial.printf("Agarbatti MQ-2 Signal: %d | Alert: %s\\n", signal, smoke ? "ON" : "IDLE");
  delay(350);
}`,
      labConfig: {
        name: "Agarbatti & MQ-2 Smoke Alert",
        boardId: "esp32",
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
        code: `pinMode(26, OUTPUT);\nasync function loop() {\n  const signal = readGas(34);\n  Serial.println("Agarbatti MQ-2 signal: " + signal);\n  if (signal >= 420) tone(26, 1480, 180);\n  else noTone(26);\n  await delay(300);\n}`
      },
      workingPrinciple: [
        "1. Voltage Safety: A 1 kΩ + 2 kΩ resistor divider caps 5V sensor swing to ~3.33V before ESP32 GPIO34.",
        "2. Agarbatti Test: Select the Agarbatti stick in Circuit Lab to light/extinguish it and hear the MQ-2 buzzer respond live."
      ],
      debuggingGuide: [
        {
          symptom: "Over-voltage warning on ESP32 GPIO34",
          cause: "Wired MQ-2 AO directly to 3.3V GPIO without the 1kΩ/2kΩ voltage divider.",
          fix: "Route MQ-2 AO through 1 kΩ to GPIO34 and 2 kΩ to GND."
        }
      ]
    }
  ];

  let activeDiff = "all";
  let activeProjectId = PROJECTS[0].id;

  function getFilteredProjects() {
    if (activeDiff === "all") return PROJECTS;
    return PROJECTS.filter((p) => p.difficulty === activeDiff);
  }

  function updateCompletedCounter() {
    const el = document.getElementById("proj-completed-count");
    if (!el) return;
    const stats = window.CircuitPlatform.getStats();
    el.textContent = `${Math.min(stats.projects.done, PROJECTS.length)} / ${PROJECTS.length}`;
  }

  function renderSidebar() {
    const listEl = document.getElementById("proj-sidebar-list");
    if (!listEl) return;

    const filtered = getFilteredProjects();
    const countHeading = document.getElementById("proj-sidebar-count");
    if (countHeading) {
      countHeading.textContent = `Embedded projects · ${filtered.length}`;
    }
    if (!filtered.some((p) => p.id === activeProjectId) && filtered.length > 0) {
      activeProjectId = filtered[0].id;
    }

    listEl.innerHTML = filtered
      .map((p) => {
        const done = window.CircuitPlatform.isComplete("projects", p.id);
        const active = p.id === activeProjectId;
        const meta = DIFFICULTY_META[p.difficulty];
        return `
          <button type="button" class="proj-nav-item${active ? " active" : ""}${done ? " completed" : ""}" data-proj-id="${p.id}">
            <span class="proj-nav-num">${done ? "✓" : p.number}</span>
            <span class="proj-nav-meta">
              <div class="proj-nav-title">${p.title}</div>
              <div class="proj-nav-sub">
                <span class="badge-chip ${meta.badgeClass}" style="padding:1px 7px;font-size:10.5px;">${meta.label}</span>
                <span>${p.domain.split("/")[0].trim()}</span>
              </div>
            </span>
          </button>
        `;
      })
      .join("");

    listEl.querySelectorAll(".proj-nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeProjectId = btn.dataset.projId;
        renderSidebar();
        renderProjectDetail();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  function downloadIno(filename, code) {
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    window.CircuitPlatform.showToast(`Downloaded ${filename}`);
  }

  function renderProjectDetail() {
    const mount = document.getElementById("proj-detail-mount");
    if (!mount) return;

    const proj = PROJECTS.find((p) => p.id === activeProjectId) || PROJECTS[0];
    const meta = DIFFICULTY_META[proj.difficulty];
    const done = window.CircuitPlatform.isComplete("projects", proj.id);

    const filtered = getFilteredProjects();
    const idxInFiltered = filtered.findIndex((p) => p.id === proj.id);
    const prevProj = idxInFiltered > 0 ? filtered[idxInFiltered - 1] : null;
    const nextProj = idxInFiltered >= 0 && idxInFiltered < filtered.length - 1 ? filtered[idxInFiltered + 1] : null;

    const bomRows = proj.bom
      .map(
        (item) => `
          <tr>
            <td><strong>${item.part}</strong></td>
            <td>${item.qty}</td>
            <td><code>${item.spec}</code></td>
            <td>${item.role}</td>
          </tr>
        `
      )
      .join("");

    const workingItems = proj.workingPrinciple.map((step) => `<li>${step}</li>`).join("");

    const debugItems = proj.debuggingGuide
      .map(
        (d) => `
          <div class="debug-item">
            <div>
              <div class="debug-col-title">Symptom</div>
              <div class="debug-col-text"><strong>${d.symptom}</strong></div>
            </div>
            <div>
              <div class="debug-col-title">Root Cause</div>
              <div class="debug-col-text">${d.cause}</div>
            </div>
            <div>
              <div class="debug-col-title">Fix</div>
              <div class="debug-col-text">${d.fix}</div>
            </div>
          </div>
        `
      )
      .join("");

    mount.innerHTML = `
      <article class="card proj-header-card">
        <div class="proj-header-top">
          <div class="proj-title-block">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="badge-chip teal">Project ${proj.number} of ${PROJECTS.length}</span>
              <span class="badge-chip ${meta.badgeClass}">${meta.label}</span>
              <span class="badge-chip">${proj.domain}</span>
            </div>
            <h2>${proj.title}</h2>
            <p>${proj.subtitle}</p>
          </div>
          <div class="proj-actions">
            ${
              proj.labConfig
                ? `<button type="button" class="btn btn-secondary" id="btn-open-3d-lab">⚡ Open in 3D Circuit Lab</button>`
                : ""
            }
            <button type="button" class="btn ${done ? "btn-complete-done" : "btn-primary"}" id="btn-mark-complete">
              ${done ? "✓ Completed" : "✓ Mark Project Completed"}
            </button>
          </div>
        </div>

        <div class="proj-meta-grid">
          <div class="proj-meta-box">
            <div class="proj-meta-label">Target MCU</div>
            <div class="proj-meta-value">${proj.mcu}</div>
          </div>
          <div class="proj-meta-box">
            <div class="proj-meta-label">Peripherals &amp; Protocols</div>
            <div class="proj-meta-value">${proj.protocols}</div>
          </div>
        </div>

        <div class="proj-meta-grid">
          <div class="proj-meta-box">
            <div class="proj-meta-label">Engineering Objective</div>
            <div class="proj-meta-value">${proj.objective}</div>
          </div>
          <div class="proj-meta-box">
            <div class="proj-meta-label">System Architecture</div>
            <div class="proj-meta-value">${proj.architecture}</div>
          </div>
        </div>
      </article>

      <div class="sim-banner info"><strong>Reference example:</strong> Code and component choices are learning material and have not been verified for every board revision or installation. Check the exact datasheets, libraries, pin map, and electrical limits before building.</div>
      ${proj.safetyNote ? `<div class="sim-banner"><strong>Safety note:</strong> ${proj.safetyNote}</div>` : ""}

      <section class="card" data-min-section="proj-diagram">
        <h3 class="section-heading">🔌 Circuit &amp; System Block Diagram</h3>
        <div class="diagram-wrap">${proj.svgDiagram}</div>
      </section>

      <section class="card" data-min-section="proj-bom">
        <h3 class="section-heading">📦 Bill of Materials (BOM)</h3>
        <div style="overflow-x:auto;">
          <table class="bom-table">
            <thead>
              <tr>
                <th>Component</th>
                <th>Qty</th>
                <th>Specification</th>
                <th>System Role</th>
              </tr>
            </thead>
            <tbody>${bomRows}</tbody>
          </table>
        </div>
      </section>

      <section class="card" data-min-section="proj-firmware">
        <div class="code-toolbar">
          <h3 class="section-heading" style="margin:0;">💻 Full C/C++ Firmware Source</h3>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="code-filename">${proj.filename}</span>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-copy-code">📋 Copy Code</button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-download-ino">⬇️ Download .ino</button>
          </div>
        </div>
        <pre class="code-pre"><code>${window.CircuitPlatform.highlightCpp(proj.code)}</code></pre>
      </section>

      <section class="card" data-min-section="proj-working">
        <h3 class="section-heading">⚙️ Working Principle</h3>
        <ol class="steps-list">${workingItems}</ol>
      </section>

      <section class="card" data-min-section="proj-debug">
        <h3 class="section-heading">🛠️ Debugging Guide</h3>
        <div class="debug-grid">${debugItems}</div>
      </section>

      ${
        proj.labConfig?.wires?.length
          ? `<section class="card" data-min-section="proj-wires">
               <h3 class="section-heading">🧷 Breadboard Jumper Wire Connection Guide</h3>
               <div style="overflow-x:auto;">
                 <table class="bom-table">
                   <thead><tr><th>Jumper Wire</th><th>From Endpoint</th><th>To Pin</th></tr></thead>
                   <tbody>
                     ${proj.labConfig.wires.map((w, wi) => `<tr><td><span style="display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:middle;margin-right:6px;background:${w.color || "#0284c7"};"></span>Wire ${wi + 1}</td><td><code>${w.from}</code></td><td><code>${w.to}</code></td></tr>`).join("")}
                   </tbody>
                 </table>
               </div>
             </section>`
          : ""
      }

      <div class="card proj-pager">
        <button type="button" class="btn btn-secondary" id="btn-prev-proj" ${prevProj ? "" : "disabled"}>
          ← ${prevProj ? prevProj.title : "Start of List"}
        </button>
        <button type="button" class="btn btn-secondary" id="btn-next-proj" ${nextProj ? "" : "disabled"}>
          ${nextProj ? nextProj.title : "End of List"} →
        </button>
      </div>
    `;

    const copyBtn = document.getElementById("btn-copy-code");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(proj.code);
          window.CircuitPlatform.showToast("Source code copied to clipboard");
        } catch (_) {
          window.CircuitPlatform.showToast("Copy failed — select code manually");
        }
      });
    }

    const dlBtn = document.getElementById("btn-download-ino");
    if (dlBtn) {
      dlBtn.addEventListener("click", () => downloadIno(proj.filename, proj.code));
    }

    const labBtn = document.getElementById("btn-open-3d-lab");
    if (labBtn && proj.labConfig) {
      labBtn.addEventListener("click", () => {
        window.CircuitPlatform.openInCircuitLab(proj.labConfig);
      });
    }

    const completeBtn = document.getElementById("btn-mark-complete");
    if (completeBtn) {
      completeBtn.addEventListener("click", () => {
        window.CircuitPlatform.markComplete("projects", proj.id);
        window.CircuitPlatform.showToast(`Marked "${proj.title}" completed!`);
        updateCompletedCounter();
        renderSidebar();
        renderProjectDetail();
      });
    }

    const prevBtn = document.getElementById("btn-prev-proj");
    if (prevBtn && prevProj) {
      prevBtn.addEventListener("click", () => {
        activeProjectId = prevProj.id;
        renderSidebar();
        renderProjectDetail();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    const nextBtn = document.getElementById("btn-next-proj");
    if (nextBtn && nextProj) {
      nextBtn.addEventListener("click", () => {
        activeProjectId = nextProj.id;
        renderSidebar();
        renderProjectDetail();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    if (window.CircuitPlatform?.initMinimizableSections) {
      window.CircuitPlatform.initMinimizableSections(mount);
    }
  }

  function initFilters() {
    const filterWrap = document.getElementById("proj-filter-pills");
    if (!filterWrap) return;

    filterWrap.querySelectorAll(".pill-tab").forEach((pill) => {
      pill.addEventListener("click", () => {
        activeDiff = pill.dataset.diff || "all";
        filterWrap.querySelectorAll(".pill-tab").forEach((p) => {
          p.classList.toggle("active", p === pill);
        });
        renderSidebar();
        renderProjectDetail();
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    window.CircuitPlatform.renderNav("projects");
    initFilters();
    updateCompletedCounter();
    renderSidebar();
    renderProjectDetail();
  });
})();
