(function () {
  "use strict";

  const CONCEPTS = [
    {
      id: "gpio",
      num: 1,
      icon: "🔌",
      title: "GPIO Input & Output",
      category: "Digital I/O",
      difficulty: "Beginner",
      summary:
        "General-Purpose Input/Output (GPIO) pins are the physical bridge between microcontroller firmware and external electronics. Configured as an OUTPUT, an internal push-pull MOSFET pair actively drives the pin to VCC (HIGH) or GND (LOW). Configured as an INPUT, the output drivers disconnect into a High-Impedance (High-Z) state so external voltages can be sensed without loading the circuit.",
      formula: "I_pin = (V_pin - V_load) / R_limit   |   UNO R3: 20 mA recommended per I/O pin   |   ESP32 limits vary by chip and board; check the exact datasheet",
      specs: [
        { label: "Output Stage", value: "Push-Pull (PMOS + NMOS)" },
        { label: "Input Impedance", value: "High-Z (~10 MΩ–100 MΩ)" },
        { label: "GPIO Current", value: "UNO R3: 20 mA recommended; ESP32: check exact chip and board limits" },
        { label: "Protection", value: "Series resistor (220Ω–1kΩ)" }
      ],
      application:
        "Driving status LEDs, triggering relays/MOSFETs, reading limit switches, and interfacing digital motion sensors (PIR). Always place a current-limiting resistor in series with an LED so you don't burn out the GPIO output driver.",
      code: `// Push-pull output & High-Z input example
const int LED_PIN = 2;
const int BTN_PIN = 4;

void setup() {
  pinMode(LED_PIN, OUTPUT); // Push-pull driver enabled
  pinMode(BTN_PIN, INPUT);  // High-Z input mode
}

void loop() {
  int state = digitalRead(BTN_PIN);
  digitalWrite(LED_PIN, state ? HIGH : LOW);
}`,
      labPreset: {
        boardId: "esp32",
        label: "GPIO Blink & Input",
        components: [
          { id: "c1", type: "led", x: 520, y: 180, props: { color: "#38bdf8", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:D2", to: "c1:an", color: "#38bdf8" },
          { id: "w2", from: "board:GND1", to: "c1:cat", color: "#1e293b" }
        ],
        code: `pinMode(2, OUTPUT);\n\nasync function loop() {\n  digitalWrite(2, HIGH);\n  await delay(500);\n  digitalWrite(2, LOW);\n  await delay(500);\n}`
      }
    },
    {
      id: "signals",
      num: 2,
      icon: "〰️",
      title: "Digital vs Analog Signals",
      category: "Signal Theory",
      difficulty: "Beginner",
      summary:
        "Digital signals represent discrete binary states (0 and 1) using defined voltage bands—for example, 3.3V CMOS or 5V TTL logic. Analog signals vary continuously over time and amplitude, representing real-world physical quantities like temperature, sound, or light intensity.",
      formula: "3.3V CMOS: V_IL ≤ 0.8V, V_IH ≥ 2.0V   |   5V TTL: V_IL ≤ 0.8V, V_IH ≥ 2.0V   |   Undefined zone = metastability risk",
      specs: [
        { label: "Digital States", value: "Discrete (LOW / HIGH)" },
        { label: "Analog Domain", value: "Continuous V(t)" },
        { label: "3.3V Logic Threshold", value: "LOW < 0.8V, HIGH > 2.0V" },
        { label: "5V Logic Tolerance", value: "Never feed 5V into 3.3V-only pin" }
      ],
      application:
        "Digital signals are immune to small noise fluctuations and power UART/I2C/SPI buses and pushbuttons. Analog signals are output by thermistors, LDRs, microphones, and potentiometers before being digitized by an ADC.",
      code: `// Comparing digitalRead() vs analogRead()
const int DIGITAL_PIN = 4;
const int ANALOG_PIN  = 34; // ESP32 ADC1

void setup() {
  Serial.begin(115200);
  pinMode(DIGITAL_PIN, INPUT);
}

void loop() {
  int logicVal = digitalRead(DIGITAL_PIN); // 0 or 1
  int rawAdc   = analogRead(ANALOG_PIN);   // 0..4095
  Serial.printf("Digital=%d | Analog=%d\\n", logicVal, rawAdc);
  delay(250);
}`,
      labPreset: {
        boardId: "arduino_uno",
        label: "Analog Potentiometer Signal",
        components: [
          { id: "c1", type: "pot", x: 510, y: 150, props: { value: 50 } }
        ],
        wires: [
          { id: "w1", from: "board:5V", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:A0", to: "c1:sig", color: "#eab308" }
        ],
        code: `pinMode("A0", INPUT);\n\nasync function loop() {\n  const raw = analogRead("A0");\n  Serial.println("Analog raw: " + raw);\n  await delay(200);\n}`
      }
    },
    {
      id: "pwm",
      num: 3,
      icon: "💡",
      title: "PWM & LED Brightness Control",
      category: "Timers & Output",
      difficulty: "Beginner",
      summary:
        "Pulse Width Modulation (PWM) simulates an analog voltage using a fast digital square wave. By varying the Duty Cycle—the percentage of time the signal stays HIGH within each period—the average power delivered to a load changes smoothly while switching transistors stay cool.",
      formula: "Duty Cycle D = (T_on / T_period) × 100%   |   V_avg = V_cc × (D / 100)   |   f_PWM = 1 / T_period",
      specs: [
        { label: "Arduino Uno PWM", value: "8-bit (0–255) @ 490/980 Hz" },
        { label: "ESP32 LEDC PWM", value: "Up to 16-bit @ 1 Hz–40 MHz" },
        { label: "Key Parameter", value: "Duty Cycle (0–100%)" },
        { label: "Servo Control", value: "50 Hz (20 ms period, 1–2 ms pulse)" }
      ],
      application:
        "Dimming LEDs without wasting power in resistors, controlling DC motor speed via H-bridges, driving SG90 hobby servos, and generating audio tones on passive buzzers.",
      code: `// ESP32 LEDC PWM fading (Arduino Core 3.x / 2.x)
const int LED_PIN = 2;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  for (int duty = 0; duty <= 255; duty += 5) {
    analogWrite(LED_PIN, duty); // 0..255 duty cycle
    delay(20);
  }
  for (int duty = 255; duty >= 0; duty -= 5) {
    analogWrite(LED_PIN, duty);
    delay(20);
  }
}`,
      labPreset: {
        boardId: "arduino_uno",
        label: "PWM LED Dimmer",
        components: [
          { id: "c1", type: "led", x: 520, y: 180, props: { color: "#f59e0b", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:D9", to: "c1:an", color: "#f59e0b" },
          { id: "w2", from: "board:GND1", to: "c1:cat", color: "#1e293b" }
        ],
        code: `pinMode(9, OUTPUT);\n\nasync function loop() {\n  for (let d = 0; d <= 255; d += 25) {\n    analogWrite(9, d);\n    await delay(100);\n  }\n}`
      }
    },
    {
      id: "adc",
      num: 4,
      icon: "📊",
      title: "ADC & Sensor Readings",
      category: "Analog Input",
      difficulty: "Intermediate",
      summary:
        "An Analog-to-Digital Converter (ADC) samples a continuous input voltage and quantizes it into a discrete integer between 0 and 2^N - 1. Higher bit resolution yields finer voltage steps (smaller LSB), allowing sensors with small signal swings to be measured accurately.",
      formula: "Raw = round((V_in / V_ref) × (2^N - 1))   |   LSB Step = V_ref / (2^N - 1)   |   10-bit: 0–1023, 12-bit: 0–4095",
      specs: [
        { label: "Arduino Uno ADC", value: "10-bit (1024 levels, 4.88 mV/step @ 5V)" },
        { label: "ESP32 / Pico ADC", value: "12-bit (4096 levels, 0.81 mV/step @ 3.3V)" },
        { label: "Architecture", value: "Successive Approximation (SAR)" },
        { label: "Reference Voltage", value: "V_ref sets full-scale ceiling" }
      ],
      application:
        "Reading battery voltage dividers, NTC thermistors, soil moisture probes, light-dependent resistors (LDRs), and analog joysticks.",
      code: `// Convert 12-bit ADC count back to voltage
const int SENSOR_PIN = 34;
const float V_REF = 3.3;

void setup() {
  Serial.begin(115200);
  analogReadResolution(12); // 0..4095
}

void loop() {
  int raw = analogRead(SENSOR_PIN);
  float voltage = (raw / 4095.0f) * V_REF;
  Serial.printf("Raw: %d  ->  %.3f V\\n", raw, voltage);
  delay(200);
}`,
      labPreset: {
        boardId: "pico",
        label: "12-bit ADC Sensor Read",
        components: [
          { id: "c1", type: "pot", x: 510, y: 120, props: { value: 65 } },
          { id: "c2", type: "servo", x: 510, y: 280, props: { angle: 117 } }
        ],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND2", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:GP26", to: "c1:sig", color: "#eab308" },
          { id: "w4", from: "board:VBUS", to: "c2:vcc", color: "#ef4444" },
          { id: "w5", from: "board:GND2", to: "c2:gnd", color: "#1e293b" },
          { id: "w6", from: "board:GP15", to: "c2:sig", color: "#22c55e" }
        ],
        code: `pinMode(26, INPUT);\npinMode(15, OUTPUT);\n\nasync function loop() {\n  const raw = analogRead(26);\n  const angle = Math.round((raw / 4095) * 180);\n  servoWrite(15, angle);\n  await delay(150);\n}`
      }
    },
    {
      id: "interrupts",
      num: 5,
      icon: "⚡",
      title: "External & Pin Interrupts",
      category: "Real-Time Events",
      difficulty: "Intermediate",
      summary:
        "Polling a pin inside loop() can miss brief pulses if the CPU is busy elsewhere. Hardware interrupts monitor a pin edge (RISING, FALLING, or CHANGE) in silicon, immediately pausing main execution to run a tiny Interrupt Service Routine (ISR). Variables shared between an ISR and loop() must be marked volatile.",
      formula: "ISR Latency ≈ 2–12 CPU cycles   |   Keep ISRs < 50 µs   |   No delay(), Serial.print(), or malloc() inside ISRs",
      specs: [
        { label: "Trigger Modes", value: "RISING, FALLING, CHANGE, LOW" },
        { label: "Shared Variables", value: "Must use volatile keyword" },
        { label: "ESP32 Attribute", value: "IRAM_ATTR keeps ISR in RAM" },
        { label: "Uno Interrupt Pins", value: "D2 (INT0) and D3 (INT1)" }
      ],
      application:
        "Counting rotary encoder pulses, measuring motor RPM with Hall-effect sensors, capturing ultrasonic echo widths, and waking an MCU from deep sleep on a button press.",
      code: `// Hardware interrupt pulse counter
const int IRQ_PIN = 2;
volatile uint32_t pulseCount = 0;

void IRAM_ATTR onPulse() {
  pulseCount++; // Keep ISR ultra-fast!
}

void setup() {
  Serial.begin(115200);
  pinMode(IRQ_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(IRQ_PIN), onPulse, FALLING);
}

void loop() {
  noInterrupts();
  uint32_t snapshot = pulseCount;
  interrupts();
  Serial.println(snapshot);
  delay(500);
}`,
      labPreset: {
        boardId: "arduino_uno",
        label: "Interrupt Button Trigger",
        components: [
          { id: "c1", type: "button", x: 520, y: 140, props: { pressed: false } },
          { id: "c2", type: "led", x: 520, y: 280, props: { color: "#ef4444", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:D2", to: "c1:sig", color: "#eab308" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D13", to: "c2:an", color: "#ef4444" },
          { id: "w4", from: "board:GND1", to: "c2:cat", color: "#1e293b" }
        ],
        code: `pinMode(2, INPUT);\npinMode(13, OUTPUT);\n\nasync function loop() {\n  const pressed = digitalRead(2);\n  digitalWrite(13, pressed ? HIGH : LOW);\n  await delay(50);\n}`
      }
    },
    {
      id: "timers",
      num: 6,
      icon: "⏱️",
      title: "Hardware Timers & Non-Blocking Code",
      category: "Real-Time Events",
      difficulty: "Intermediate",
      summary:
        "Calling delay(1000) halts the CPU for a full second, making buttons unresponsive and sensors stale. Hardware timers count clock ticks divided by a prescaler in the background, powering millis() and micros(). Using elapsed-time checks (now - lastTick >= interval) lets one MCU juggle dozens of concurrent tasks.",
      formula: "f_timer = f_clk / Prescaler   |   T_overflow = (2^width) / f_timer   |   millis() rollover: ~49.7 days (uint32_t)",
      specs: [
        { label: "millis() Type", value: "unsigned long (32-bit, ~49.7 days)" },
        { label: "Overflow Safe Check", value: "(uint32_t)(now - prev) >= interval" },
        { label: "Prescaler Role", value: "Divides MHz clock to usable ticks" },
        { label: "delay() Problem", value: "Blocks CPU & misses input events" }
      ],
      application:
        "Blinking status LEDs while simultaneously scanning buttons, refreshing an OLED display at 10 Hz, sampling sensors at 100 Hz, and running PID control loops.",
      code: `// Non-blocking multi-tasking with millis()
const int LED_PIN = 2;
unsigned long prevBlink = 0;
const unsigned long INTERVAL_MS = 500;
bool ledState = false;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  unsigned long now = millis();
  if (now - prevBlink >= INTERVAL_MS) {
    prevBlink = now;
    ledState = !ledState;
    digitalWrite(LED_PIN, ledState);
  }
  // CPU stays 100% free here for buttons & sensors!
}`,
      labPreset: {
        boardId: "esp32",
        label: "Non-Blocking Status LED",
        components: [
          { id: "c1", type: "led", x: 520, y: 180, props: { color: "#22c55e", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:D2", to: "c1:an", color: "#22c55e" },
          { id: "w2", from: "board:GND1", to: "c1:cat", color: "#1e293b" }
        ],
        code: `pinMode(2, OUTPUT);\nlet state = LOW;\n\nasync function loop() {\n  state = state === LOW ? HIGH : LOW;\n  digitalWrite(2, state);\n  await delay(500);\n}`
      }
    },
    {
      id: "protocols",
      num: 7,
      icon: "📡",
      title: "UART, I2C & SPI Communication",
      category: "Serial Buses",
      difficulty: "Intermediate",
      summary:
        "Microcontrollers talk to peripherals and other chips over three workhorse serial buses. UART is asynchronous (2 wires, point-to-point, agreed baud rate). I2C is a 2-wire open-drain shared bus using 7-bit addresses. SPI is a fast 4-wire full-duplex bus using Chip Select (CS) lines.",
      formula: "UART: T_bit = 1 / Baud   |   I2C: 100 kHz / 400 kHz (SDA+SCL)   |   SPI: 1–80 MHz (SCK+MOSI+MISO+CS)",
      specs: [
        { label: "UART", value: "2 pins (TX/RX), Async, 1-to-1" },
        { label: "I2C", value: "2 pins (SDA/SCL), Sync, 127 devices" },
        { label: "SPI", value: "4+ pins, Sync, Full-Duplex, Fastest" },
        { label: "I2C Pull-ups", value: "4.7kΩ resistors to VCC required" }
      ],
      application:
        "UART connects GPS modules, Bluetooth bridges, and PC Serial Monitors. I2C drives OLED displays (0x3C), BME280 sensors (0x76), and RTCs. SPI drives SD cards, TFT screens, and LoRa radios.",
      code: `// Reading a register over I2C (Wire)
#include <Wire.h>
const uint8_t DEV_ADDR = 0x76;

void setup() {
  Wire.begin();        // SDA + SCL
  Serial.begin(115200);
}

void loop() {
  Wire.beginTransmission(DEV_ADDR);
  Wire.write(0xD0);    // Chip ID register
  Wire.endTransmission(false);
  Wire.requestFrom(DEV_ADDR, (uint8_t)1);
  if (Wire.available()) {
    Serial.printf("Chip ID: 0x%02X\\n", Wire.read());
  }
  delay(1000);
}`,
      labPreset: {
        boardId: "esp32",
        label: "I2C OLED Weather Station",
        components: [
          { id: "c1", type: "dht22", x: 520, y: 80, props: { temp: 25.5, humidity: 54 } },
          { id: "c2", type: "oled", x: 520, y: 270, props: { lines: ["I2C Bus 0x3C", "SDA: GPIO21", "SCL: GPIO22"] } }
        ],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D4", to: "c1:data", color: "#eab308" },
          { id: "w4", from: "board:3V3", to: "c2:vcc", color: "#ef4444" },
          { id: "w5", from: "board:GND1", to: "c2:gnd", color: "#1e293b" },
          { id: "w6", from: "board:D22", to: "c2:scl", color: "#38bdf8" },
          { id: "w7", from: "board:D21", to: "c2:sda", color: "#a855f7" }
        ],
        code: `async function loop() {\n  const { temp, humidity } = readDHT(4);\n  oledPrint("I2C OLED @ 0x3C", "Temp: " + temp.toFixed(1) + "C", "Hum: " + humidity.toFixed(0) + "%");\n  await delay(800);\n}`
      }
    },
    {
      id: "pinconfig",
      num: 8,
      icon: "🔀",
      title: "GPIO Pin Configuration & Multiplexing",
      category: "MCU Internals",
      difficulty: "Intermediate",
      summary:
        "Modern MCUs pack far more peripherals than physical package pins. An internal Pin Multiplexer (MUX) routes each physical pad to either standard GPIO registers, an Open-Drain driver (used by I2C so devices never fight HIGH vs LOW), an Analog ADC channel, or Alternate Functions like PWM, SPI, and UART.",
      formula: "Push-Pull: drives HIGH & LOW   |   Open-Drain: pulls LOW or floats High-Z (needs pull-up)",
      specs: [
        { label: "Input Modes", value: "Floating, Pull-Up, Pull-Down, Analog" },
        { label: "Output Modes", value: "Push-Pull vs Open-Drain" },
        { label: "ESP32 GPIO Matrix", value: "Almost any peripheral on any pin" },
        { label: "Input-Only Pins", value: "ESP32 GPIO 34–39 lack output drivers" }
      ],
      application:
        "Preventing bus contention on I2C lines using Open-Drain mode, remapping UART2 to spare pins on ESP32, and disabling digital input buffers on analog pins to save power.",
      code: `// ESP32 pin multiplexing & Open-Drain config
void setup() {
  // Remap Hardware Serial2 to RX=16, TX=17
  Serial2.begin(9600, SERIAL_8N1, 16, 17);

  // Open-drain output (only pulls LOW; external pull-up pulls HIGH)
  pinMode(21, OUTPUT_OPEN_DRAIN);
  digitalWrite(21, LOW);
}

void loop() {
  Serial2.println("Muxed UART2");
  delay(1000);
}`,
      labPreset: {
        boardId: "esp32",
        label: "ESP32 Pinout & Mux",
        components: [
          { id: "c1", type: "led", x: 520, y: 180, props: { color: "#38bdf8", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:D17", to: "c1:an", color: "#38bdf8" },
          { id: "w2", from: "board:GND1", to: "c1:cat", color: "#1e293b" }
        ],
        code: `pinMode(17, OUTPUT);\n\nasync function loop() {\n  digitalWrite(17, HIGH);\n  await delay(400);\n  digitalWrite(17, LOW);\n  await delay(400);\n}`
      }
    },
    {
      id: "pullup",
      num: 9,
      icon: "🧲",
      title: "Pull-Up & Pull-Down Resistors",
      category: "Digital I/O",
      difficulty: "Beginner",
      summary:
        "An unconnected (floating) digital input pin acts like a tiny antenna, picking up 50/60 Hz mains hum and static charge so digitalRead() flickers randomly. A Pull-Up resistor gently ties the idle pin to VCC (HIGH), while a Pull-Down resistor ties it to GND (LOW), ensuring a rock-solid default logic state.",
      formula: "I_pull = V_cc / R_pull   |   Typical external: 4.7 kΩ–10 kΩ   |   Internal INPUT_PULLUP: ~20 kΩ–50 kΩ",
      specs: [
        { label: "Active-Low Logic", value: "INPUT_PULLUP: Pressed = LOW (0)" },
        { label: "Active-High Logic", value: "Pull-Down: Pressed = HIGH (1)" },
        { label: "Internal Pull-Up", value: "~30–50 kΩ built into MCU" },
        { label: "Zero-Part Wiring", value: "Button between Pin & GND + INPUT_PULLUP" }
      ],
      application:
        "Reading mechanical pushbuttons, limit switches, open-collector Hall sensors, and I2C SDA/SCL bus lines without phantom triggers.",
      code: `// Active-low button using internal pull-up resistor
const int BTN_PIN = 4;
const int LED_PIN = 2;

void setup() {
  pinMode(BTN_PIN, INPUT_PULLUP); // Idle = HIGH, Pressed = LOW
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  bool pressed = (digitalRead(BTN_PIN) == LOW);
  digitalWrite(LED_PIN, pressed ? HIGH : LOW);
}`,
      labPreset: {
        boardId: "arduino_uno",
        label: "INPUT_PULLUP Switch",
        components: [
          { id: "c1", type: "button", x: 520, y: 140, props: { pressed: false } },
          { id: "c2", type: "led", x: 520, y: 280, props: { color: "#22c55e", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:D2", to: "c1:sig", color: "#eab308" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D13", to: "c2:an", color: "#22c55e" },
          { id: "w4", from: "board:GND1", to: "c2:cat", color: "#1e293b" }
        ],
        code: `pinMode(2, INPUT);\npinMode(13, OUTPUT);\n\nasync function loop() {\n  const val = digitalRead(2);\n  digitalWrite(13, val ? HIGH : LOW);\n  await delay(50);\n}`
      }
    },
    {
      id: "debounce",
      num: 10,
      icon: "🎛️",
      title: "Switch Debouncing",
      category: "Signal Conditioning",
      difficulty: "Intermediate",
      summary:
        "Inside every mechanical pushbutton, metal contacts physically bounce against each other for 5–20 milliseconds when pressed or released. A fast MCU reads each bounce as a separate button press! Debouncing filters these rapid oscillations in hardware (RC low-pass filter) or software (millis() stability window).",
      formula: "Hardware RC: τ = R × C ≈ 10 ms (e.g., 10 kΩ × 1 µF)   |   Software window: 20–50 ms stable state",
      specs: [
        { label: "Bounce Duration", value: "Typically 2–20 ms" },
        { label: "Software Debounce", value: "Non-blocking millis() timer (50 ms)" },
        { label: "Hardware Debounce", value: "RC filter + Schmitt Trigger" },
        { label: "Symptom", value: "1 press counts as 3–8 clicks" }
      ],
      application:
        "Menu navigation buttons, toggle switches, industrial E-stop/start buttons, and keypad matrices where a single press must register exactly once.",
      code: `// Non-blocking software debounce with millis()
const int BTN_PIN = 4;
const unsigned long DEBOUNCE_MS = 50;

int lastReading = HIGH;
int stableState = HIGH;
unsigned long lastChangeMs = 0;

void loop() {
  int reading = digitalRead(BTN_PIN);
  if (reading != lastReading) {
    lastChangeMs = millis(); // Reset stability timer
    lastReading = reading;
  }
  if ((millis() - lastChangeMs) > DEBOUNCE_MS && reading != stableState) {
    stableState = reading;
    if (stableState == LOW) {
      Serial.println("Clean single press!");
    }
  }
}`,
      labPreset: {
        boardId: "arduino_uno",
        label: "Debounced Button Counter",
        components: [
          { id: "c1", type: "button", x: 520, y: 150, props: { pressed: false } },
          { id: "c2", type: "led", x: 520, y: 290, props: { color: "#38bdf8", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:D2", to: "c1:sig", color: "#eab308" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D13", to: "c2:an", color: "#38bdf8" },
          { id: "w4", from: "board:GND1", to: "c2:cat", color: "#1e293b" }
        ],
        code: `pinMode(2, INPUT);\npinMode(13, OUTPUT);\n\nasync function loop() {\n  if (digitalRead(2) === HIGH) {\n    digitalWrite(13, HIGH);\n  } else {\n    digitalWrite(13, LOW);\n  }\n  await delay(50);\n}`
      }
    },
    {
      id: "memory",
      num: 11,
      icon: "🧠",
      title: "Memory & MCU Architecture",
      category: "MCU Internals",
      difficulty: "Advanced",
      summary:
        "Microcontrollers separate non-volatile Flash (stores compiled firmware), volatile SRAM (holds globals, Heap, and Call Stack), and EEPROM/NVS (persists calibration/settings across reboots). Most MCUs use Harvard Architecture—separate instruction and data buses—unlike Von Neumann PCs, letting the CPU fetch code and read data in the same clock cycle.",
      formula: "SRAM Usage = .data + .bss + Heap (↑) + Stack (↓)   |   If Heap & Stack collide → Stack Overflow / Crash!",
      specs: [
        { label: "Arduino Uno", value: "32 KB Flash · 2 KB SRAM · 1 KB EEPROM" },
        { label: "ESP32", value: "4 MB Flash · 520 KB SRAM · NVS Flash" },
        { label: "Harvard Arch", value: "Separate Instruction & Data buses" },
        { label: "PROGMEM / F()", value: "Keeps constant strings in Flash, not SRAM" }
      ],
      application:
        "Using F(\"...\") or PROGMEM on Arduino Uno to avoid exhausting 2 KB SRAM, avoiding dynamic String heap fragmentation in 24/7 IoT nodes, and saving Wi-Fi credentials in NVS/EEPROM.",
      code: `// Keep constant strings in Flash instead of SRAM
#include <EEPROM.h>

void setup() {
  Serial.begin(115200);
  // F() macro stores string literal in Flash!
  Serial.println(F("Booting from Flash without wasting SRAM"));

  uint8_t bootCount = EEPROM.read(0) + 1;
  EEPROM.write(0, bootCount);
  Serial.print(F("Total boots: "));
  Serial.println(bootCount);
}

void loop() {}`,
      labPreset: {
        boardId: "esp32",
        label: "ESP32 Memory & Serial",
        components: [
          { id: "c1", type: "oled", x: 520, y: 170, props: { lines: ["Flash: 4MB", "SRAM: 520KB", "Harvard Arch"] } }
        ],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D22", to: "c1:scl", color: "#38bdf8" },
          { id: "w4", from: "board:D21", to: "c1:sda", color: "#a855f7" }
        ],
        code: `async function loop() {\n  oledPrint("MCU Memory", "Flash: 4 MB", "SRAM: 520 KB");\n  await delay(1000);\n}`
      }
    }
  ];

  let activeId = CONCEPTS[0].id;
  let activeCleanup = null;

  function isDark() {
    return document.documentElement.classList.contains("dark");
  }

  function themeColors() {
    const dark = isDark();
    return {
      bg: dark ? "#182026" : "#fffdf8",
      subtle: dark ? "#1e2933" : "#f9f6ee",
      grid: dark ? "rgba(148,163,184,0.16)" : "rgba(87,83,78,0.14)",
      text: dark ? "#f1f5f9" : "#1c1917",
      muted: dark ? "#94a3b8" : "#57534e",
      teal: dark ? "#2dd4bf" : "#00878f",
      blue: dark ? "#38bdf8" : "#0284c7",
      amber: dark ? "#fbbf24" : "#d97706",
      green: dark ? "#4ade80" : "#16a34a",
      red: dark ? "#fb7185" : "#e11d48"
    };
  }

  function setupHiDpiCanvas(canvas, cssHeight) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(280, Math.floor(rect.width || canvas.parentElement.clientWidth || 600));
    const h = cssHeight || 200;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.height = h + "px";
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function updateProgressUI() {
    const stats = CircuitPlatform.getStats();
    const done = stats.concepts.done;
    const total = stats.concepts.total;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;

    const textEl = document.getElementById("concepts-progress-text");
    const fillEl = document.getElementById("concepts-progress-fill");
    const badgeEl = document.getElementById("sidebar-done-badge");
    if (textEl) textEl.textContent = `${done} / ${total}`;
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (badgeEl) badgeEl.textContent = `${pct}%`;
  }

  function renderSidebar() {
    const listEl = document.getElementById("concept-nav-list");
    if (!listEl) return;

    listEl.innerHTML = CONCEPTS.map((c) => {
      const done = CircuitPlatform.isComplete("concepts", c.id);
      const active = c.id === activeId;
      return `
        <button type="button" class="concept-nav-item${active ? " active" : ""}" data-concept-id="${c.id}">
          <span class="concept-nav-num">${c.num}</span>
          <span class="concept-nav-label">${c.icon} ${c.title}</span>
          <span class="concept-nav-check">${done ? "✓" : ""}</span>
        </button>
      `;
    }).join("");

    listEl.querySelectorAll(".concept-nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-concept-id");
        if (id && id !== activeId) {
          activeId = id;
          renderSidebar();
          renderConceptDetail();
          window.location.hash = id;
        }
      });
    });
  }

  function renderConceptDetail() {
    if (typeof activeCleanup === "function") {
      activeCleanup();
      activeCleanup = null;
    }

    const mount = document.getElementById("concept-detail-mount");
    if (!mount) return;

    const idx = CONCEPTS.findIndex((c) => c.id === activeId);
    const concept = CONCEPTS[idx >= 0 ? idx : 0];
    const done = CircuitPlatform.isComplete("concepts", concept.id);
    const prev = idx > 0 ? CONCEPTS[idx - 1] : null;
    const next = idx < CONCEPTS.length - 1 ? CONCEPTS[idx + 1] : null;

    const specsHtml = concept.specs
      .map(
        (s) => `
      <div class="spec-tile">
        <div class="spec-tile-label">${s.label}</div>
        <div class="spec-tile-val">${s.value}</div>
      </div>`
      )
      .join("");

    mount.innerHTML = `
      <article class="card">
        <div class="concept-header-top">
          <div class="concept-title-row">
            <span class="badge-chip teal">Module ${concept.num} of ${CONCEPTS.length}</span>
            <h2>${concept.icon} ${concept.title}</h2>
          </div>
          <div class="concept-chips">
            <span class="badge-chip">${concept.category}</span>
            <span class="badge-chip amber">${concept.difficulty}</span>
            ${done ? '<span class="badge-chip green">✓ Completed</span>' : ""}
          </div>
        </div>
        <p class="concept-prose">${concept.summary}</p>
        <div class="formula-box">${concept.formula}</div>
        <div class="specs-grid">${specsHtml}</div>
      </article>

      <section class="interactive-box">
        <div class="section-heading">
          <span>🔬 Interactive Visual Experiment</span>
          <span class="badge-chip teal">Live Simulation</span>
        </div>
        <div id="experiment-mount"></div>
      </section>

      <section class="card">
        <div class="section-heading">
          <span>🛠️ Practical Application & Firmware</span>
        </div>
        <p class="concept-prose">${concept.application}</p>
        <div class="code-header">
          <span class="badge-chip">C / C++ (Arduino / ESP32)</span>
          <button type="button" class="btn btn-secondary btn-sm" id="copy-code-btn">📋 Copy Code</button>
        </div>
        <pre class="code-pre"><code>${CircuitPlatform.highlightCpp(concept.code)}</code></pre>
      </section>

      <section class="card">
        <div class="section-heading">
          <span>📚 Curated Datasheets &amp; Peripheral References</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:8px;">
          ${(
            ({
              gpio: [
                ["ESP32 GPIO & Strapping Pin Guide", "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html", "Drive current & input-only pins"],
                ["Arduino Digital Pins Deep Dive", "https://docs.arduino.cc/learn/microcontrollers/digital-pins/", "Push-pull vs INPUT_PULLUP internals"]
              ],
              adc: [
                ["ESP32 SAR ADC Calibration & Linearity", "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/adc/index.html", "Attenuation curves & eFuse cal"],
                ["ATmega328P Datasheet — 10-bit ADC", "https://ww1.microchip.com/downloads/en/DeviceDoc/ATmega48A-PA-88A-PA-168A-PA-328-P-DS-DS40002061B.pdf", "AREF, prescaler & sample clock"]
              ],
              protocols: [
                ["TI Understanding the I2C Bus (SLVA704)", "https://www.ti.com/lit/an/slva704/slva704.pdf", "Open-drain pull-up resistor math"],
                ["ESP-IDF I2C Controller Reference", "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/i2c.html", "Clock stretching & addressing"],
                ["Raspberry Pi Pico SPI & I2C C SDK (PDF)", "https://datasheets.raspberrypi.com/pico/raspberry-pi-pico-c-sdk.pdf", "High-speed peripheral transfers & DMA"]
              ]
            })[concept.id] || [
              ["Arduino Uno R3 Hardware Reference", "https://docs.arduino.cc/hardware/uno-rev3/", "Official pinout, schematic & power tree"],
              ["ESP32 Technical Reference Manual", "https://www.espressif.com/sites/default/files/documentation/esp32_technical_reference_manual_en.pdf", "Register-level peripherals & memory map"],
              ["RP2040 Microcontroller Datasheet", "https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf", "PIO state machines, PWM & DMA"]
            ]
          ).map(([title, href, note]) => `<a href="${href}" target="_blank" rel="noopener noreferrer" style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--bg-subtle);text-decoration:none;color:var(--text-main);"><span><strong style="display:block;font-size:12.5px;color:var(--accent-teal-dark);">${title}</strong><small style="color:var(--text-muted);">${note}</small></span><span aria-hidden="true">↗</span></a>`).join("")}
        </div>
      </section>

      <section class="card">
        <div class="concept-actions-bar">
          <div class="concept-actions-left">
            <button type="button" class="btn btn-primary" id="try-lab-btn">⚡ Try in 3D Circuit Lab</button>
            <button type="button" class="btn ${done ? "btn-completed-state" : "btn-secondary"}" id="mark-done-btn">
              ${done ? "✓ Completed" : "✓ Mark Concept Completed"}
            </button>
          </div>
          <div class="concept-actions-right">
            ${prev ? `<button type="button" class="btn btn-ghost btn-sm" id="prev-concept-btn">← ${prev.title}</button>` : ""}
            ${next ? `<button type="button" class="btn btn-ghost btn-sm" id="next-concept-btn">${next.title} →</button>` : ""}
          </div>
        </div>
      </section>
    `;

    document.getElementById("copy-code-btn").addEventListener("click", () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(concept.code).then(() => {
          CircuitPlatform.showToast("C/C++ snippet copied to clipboard");
        });
      } else {
        CircuitPlatform.showToast("Clipboard unavailable in this browser context");
      }
    });

    document.getElementById("try-lab-btn").addEventListener("click", () => {
      CircuitPlatform.openInCircuitLab(concept.labPreset);
    });

    document.getElementById("mark-done-btn").addEventListener("click", () => {
      CircuitPlatform.markComplete("concepts", concept.id);
      CircuitPlatform.showToast(`Marked "${concept.title}" as completed!`);
      updateProgressUI();
      renderSidebar();
      renderConceptDetail();
    });

    if (prev) {
      document.getElementById("prev-concept-btn").addEventListener("click", () => {
        activeId = prev.id;
        renderSidebar();
        renderConceptDetail();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
    if (next) {
      document.getElementById("next-concept-btn").addEventListener("click", () => {
        activeId = next.id;
        renderSidebar();
        renderConceptDetail();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    const expMount = document.getElementById("experiment-mount");
    activeCleanup = mountExperiment(concept.id, expMount);
  }

  function mountExperiment(id, mount) {
    switch (id) {
      case "gpio":
        return expGpio(mount);
      case "signals":
        return expSignals(mount);
      case "pwm":
        return expPwm(mount);
      case "adc":
        return expAdc(mount);
      case "interrupts":
        return expInterrupts(mount);
      case "timers":
        return expTimers(mount);
      case "protocols":
        return expProtocols(mount);
      case "pinconfig":
        return expPinConfig(mount);
      case "pullup":
        return expPullup(mount);
      case "debounce":
        return expDebounce(mount);
      case "memory":
        return expMemory(mount);
      default:
        return null;
    }
  }

  // 1. GPIO Input & Output
  function expGpio(mount) {
    let mode = "output";
    let outHigh = true;
    let extV = 3.3;
    let resistor = 220;

    mount.innerHTML = `
      <div class="exp-controls">
        <div class="exp-control-group">
          <label>Pin Direction</label>
          <select id="gpio-mode">
            <option value="output">OUTPUT (Push-Pull Driver)</option>
            <option value="input">INPUT (High-Z ~50 MΩ)</option>
          </select>
        </div>
        <div class="exp-control-group" id="gpio-out-wrap">
          <label>Firmware Output</label>
          <select id="gpio-out">
            <option value="1">digitalWrite(HIGH) — 3.3V</option>
            <option value="0">digitalWrite(LOW) — 0.0V</option>
          </select>
        </div>
        <div class="exp-control-group" id="gpio-ext-wrap" style="display:none;">
          <label>External Sensor Voltage <span id="gpio-ext-lbl">3.3V</span></label>
          <input type="range" id="gpio-ext" min="0" max="3.3" step="0.1" value="3.3" />
        </div>
        <div class="exp-control-group" id="gpio-res-wrap">
          <label>Series Resistor</label>
          <select id="gpio-res">
            <option value="220">220 Ω (Safe LED)</option>
            <option value="1000">1 kΩ (Low Current)</option>
            <option value="47">47 Ω (Overload!)</option>
          </select>
        </div>
      </div>
      <div class="exp-canvas-wrap" id="gpio-svg-wrap"></div>
      <div class="exp-readout-row">
        <div class="exp-readout"><div class="exp-readout-k">Pin Voltage</div><div class="exp-readout-v" id="gpio-v">3.30 V</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Pin Current</div><div class="exp-readout-v" id="gpio-i">6.8 mA</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Safety Status</div><div class="exp-readout-v" id="gpio-safe">Safe</div></div>
      </div>
    `;

    const modeEl = mount.querySelector("#gpio-mode");
    const outEl = mount.querySelector("#gpio-out");
    const extEl = mount.querySelector("#gpio-ext");
    const resEl = mount.querySelector("#gpio-res");

    function update() {
      const c = themeColors();
      const outWrap = mount.querySelector("#gpio-out-wrap");
      const extWrap = mount.querySelector("#gpio-ext-wrap");
      const resWrap = mount.querySelector("#gpio-res-wrap");

      outWrap.style.display = mode === "output" ? "flex" : "none";
      resWrap.style.display = mode === "output" ? "flex" : "none";
      extWrap.style.display = mode === "input" ? "flex" : "none";

      let pinV = mode === "output" ? (outHigh ? 3.3 : 0) : extV;
      let currentMa = 0;
      let status = "High-Z (Microamps)";
      let statusColor = c.teal;

      if (mode === "output") {
        if (outHigh) {
          currentMa = Math.max(0, ((3.3 - 1.8) / resistor) * 1000);
          if (currentMa > 20) {
            status = "⚠ OVERLOAD (>20mA)";
            statusColor = c.red;
          } else {
            status = "✓ Safe Drive";
            statusColor = c.green;
          }
        } else {
          status = "Sinking / Off (0 mA)";
          statusColor = c.muted;
        }
      } else {
        currentMa = 0.0001;
        status = extV >= 2.0 ? "digitalRead() = HIGH" : extV <= 0.8 ? "digitalRead() = LOW" : "⚠ Undefined Zone";
        statusColor = extV >= 2.0 ? c.green : extV <= 0.8 ? c.blue : c.amber;
      }

      mount.querySelector("#gpio-v").textContent = pinV.toFixed(2) + " V";
      mount.querySelector("#gpio-i").textContent = mode === "output" ? currentMa.toFixed(1) + " mA" : "< 0.001 mA";
      const safeEl = mount.querySelector("#gpio-safe");
      safeEl.textContent = status;
      safeEl.style.color = statusColor;

      const ledOn = mode === "output" && outHigh;
      const ledOpacity = ledOn ? Math.min(1, currentMa / 10) : 0.15;

      mount.querySelector("#gpio-svg-wrap").innerHTML = `
        <svg viewBox="0 0 640 155" width="100%" height="155" role="img" aria-label="GPIO internal stage diagram">
          <rect x="16" y="16" width="220" height="123" rx="10" fill="${c.subtle}" stroke="${c.teal}" stroke-width="1.5"/>
          <text x="28" y="36" font-size="12" font-weight="700" fill="${c.text}">MCU Silicon (GPIO2)</text>
          <text x="28" y="56" font-size="11" fill="${c.muted}">PMOS (VCC): ${mode === "output" && outHigh ? "ON" : "OFF"}</text>
          <text x="28" y="74" font-size="11" fill="${c.muted}">NMOS (GND): ${mode === "output" && !outHigh ? "ON" : "OFF"}</text>
          <text x="28" y="96" font-size="11" fill="${c.muted}">Input Buffer: ${mode === "input" ? "ACTIVE (High-Z)" : "IDLE"}</text>
          <circle cx="236" cy="78" r="7" fill="${pinV >= 2.0 ? c.green : c.muted}"/>
          <line x1="243" y1="78" x2="365" y2="78" stroke="${pinV >= 2.0 ? c.green : c.muted}" stroke-width="3"/>
          <text x="295" y="68" font-size="11" font-weight="700" text-anchor="middle" fill="${c.text}">${pinV.toFixed(1)}V</text>
          ${
            mode === "output"
              ? `<rect x="365" y="64" width="66" height="28" rx="5" fill="${c.bg}" stroke="${c.amber}" stroke-width="2"/>
                 <text x="398" y="82" font-size="11" font-weight="700" text-anchor="middle" fill="${c.text}">${resistor}Ω</text>
                 <line x1="431" y1="78" x2="495" y2="78" stroke="${c.muted}" stroke-width="2.5"/>
                 <circle cx="515" cy="78" r="20" fill="${ledOn ? c.teal : c.subtle}" fill-opacity="${ledOpacity}" stroke="${c.text}" stroke-width="2"/>
                 <text x="515" y="82" font-size="11" font-weight="700" text-anchor="middle" fill="${c.text}">LED</text>
                 <line x1="535" y1="78" x2="585" y2="78" stroke="${c.muted}" stroke-width="2.5"/>
                 <text x="598" y="82" font-size="12" font-weight="700" fill="${c.muted}">GND</text>`
              : `<rect x="365" y="48" width="190" height="60" rx="8" fill="${c.bg}" stroke="${c.blue}" stroke-width="1.5"/>
                 <text x="460" y="74" font-size="12" font-weight="700" text-anchor="middle" fill="${c.text}">External Sensor</text>
                 <text x="460" y="94" font-size="11" text-anchor="middle" fill="${c.blue}">Driving ${extV.toFixed(1)}V into High-Z pin</text>`
          }
        </svg>
      `;
    }

    modeEl.addEventListener("change", () => {
      mode = modeEl.value;
      update();
    });
    outEl.addEventListener("change", () => {
      outHigh = outEl.value === "1";
      update();
    });
    extEl.addEventListener("input", () => {
      extV = parseFloat(extEl.value);
      mount.querySelector("#gpio-ext-lbl").textContent = extV.toFixed(1) + "V";
      update();
    });
    resEl.addEventListener("change", () => {
      resistor = parseInt(resEl.value, 10);
      update();
    });

    update();
    return null;
  }

  // 2. Digital vs Analog Signals
  function expSignals(mount) {
    let sigType = "digital33";
    let noise = 0.15;

    mount.innerHTML = `
      <div class="exp-controls">
        <div class="exp-control-group">
          <label>Signal Type</label>
          <select id="sig-type">
            <option value="digital33">Digital Square Wave (3.3V CMOS)</option>
            <option value="digital5">Digital Square Wave (5.0V TTL)</option>
            <option value="analog">Analog Sensor Sine Wave (0–3.3V)</option>
          </select>
        </div>
        <div class="exp-control-group">
          <label>Electrical Noise <span id="sig-noise-lbl">0.15 V</span></label>
          <input type="range" id="sig-noise" min="0" max="0.8" step="0.05" value="0.15" />
        </div>
      </div>
      <div class="exp-canvas-wrap"><canvas class="exp-canvas" id="sig-canvas"></canvas></div>
      <div class="exp-readout-row">
        <div class="exp-readout"><div class="exp-readout-k">Logic Family</div><div class="exp-readout-v" id="sig-fam">3.3V CMOS</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Valid HIGH (V_IH)</div><div class="exp-readout-v" id="sig-vih">≥ 2.0 V</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Valid LOW (V_IL)</div><div class="exp-readout-v" id="sig-vil">≤ 0.8 V</div></div>
      </div>
    `;

    const canvas = mount.querySelector("#sig-canvas");
    const typeEl = mount.querySelector("#sig-type");
    const noiseEl = mount.querySelector("#sig-noise");
    let phase = 0;
    let rafId = null;

    function draw() {
      const { ctx, w, h } = setupHiDpiCanvas(canvas, 200);
      const c = themeColors();
      const maxV = sigType === "digital5" ? 5.5 : 3.8;

      ctx.clearRect(0, 0, w, h);

      // Threshold bands
      const yVih = h - 20 - ((2.0 / maxV) * (h - 40));
      const yVil = h - 20 - ((0.8 / maxV) * (h - 40));
      ctx.fillStyle = "rgba(217, 119, 6, 0.12)";
      ctx.fillRect(42, yVih, w - 52, yVil - yVih);

      ctx.strokeStyle = c.grid;
      ctx.lineWidth = 1;
      for (let v = 0; v <= Math.floor(maxV); v++) {
        const y = h - 20 - (v / maxV) * (h - 40);
        ctx.beginPath();
        ctx.moveTo(42, y);
        ctx.lineTo(w - 10, y);
        ctx.stroke();
        ctx.fillStyle = c.muted;
        ctx.font = "11px monospace";
        ctx.fillText(v + "V", 8, y + 4);
      }

      ctx.fillStyle = c.amber;
      ctx.font = "10px sans-serif";
      ctx.fillText("Undefined Zone (0.8V–2.0V)", 50, (yVih + yVil) / 2 + 3);

      // Waveform
      ctx.beginPath();
      ctx.strokeStyle = sigType === "analog" ? c.blue : c.teal;
      ctx.lineWidth = 2.4;

      const samples = 180;
      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const x = 42 + t * (w - 56);
        let v;
        if (sigType === "analog") {
          v = 1.65 + 1.45 * Math.sin(t * Math.PI * 4 + phase);
        } else {
          const amp = sigType === "digital5" ? 5.0 : 3.3;
          v = Math.sin(t * Math.PI * 6 + phase) >= 0 ? amp : 0.05;
        }
        const jitter = (Math.sin(i * 19.7 + phase * 3) * 0.6 + Math.cos(i * 7.3) * 0.4) * noise;
        v = Math.max(0, Math.min(maxV, v + jitter));
        const y = h - 20 - (v / maxV) * (h - 40);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      phase += 0.04;
      rafId = requestAnimationFrame(draw);
    }

    typeEl.addEventListener("change", () => {
      sigType = typeEl.value;
      mount.querySelector("#sig-fam").textContent =
        sigType === "digital5" ? "5.0V TTL" : sigType === "analog" ? "Continuous Analog" : "3.3V CMOS";
    });
    noiseEl.addEventListener("input", () => {
      noise = parseFloat(noiseEl.value);
      mount.querySelector("#sig-noise-lbl").textContent = noise.toFixed(2) + " V";
    });

    rafId = requestAnimationFrame(draw);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }

  // 3. PWM & LED Brightness
  function expPwm(mount) {
    let duty = 50;
    let freq = 1000;

    mount.innerHTML = `
      <div class="exp-controls">
        <div class="exp-control-group">
          <label>Duty Cycle <span id="pwm-duty-lbl">50%</span></label>
          <input type="range" id="pwm-duty" min="0" max="100" step="1" value="50" />
        </div>
        <div class="exp-control-group">
          <label>PWM Frequency</label>
          <select id="pwm-freq">
            <option value="490">490 Hz (Arduino Uno Default)</option>
            <option value="1000" selected>1 kHz (Standard)</option>
            <option value="5000">5 kHz (ESP32 LEDC)</option>
            <option value="20000">20 kHz (Silent Motor)</option>
          </select>
        </div>
        <div class="exp-control-group" style="max-width:110px; align-items:center;">
          <label>Live LED</label>
          <div class="led-preview-orb" id="pwm-led-orb"></div>
        </div>
      </div>
      <div class="exp-canvas-wrap"><canvas class="exp-canvas" id="pwm-canvas"></canvas></div>
      <div class="exp-readout-row">
        <div class="exp-readout"><div class="exp-readout-k">analogWrite(8-bit)</div><div class="exp-readout-v" id="pwm-8bit">128 / 255</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Average Voltage</div><div class="exp-readout-v" id="pwm-vavg">1.65 V</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Period (T)</div><div class="exp-readout-v" id="pwm-period">1.00 ms</div></div>
      </div>
    `;

    const dutyEl = mount.querySelector("#pwm-duty");
    const freqEl = mount.querySelector("#pwm-freq");
    const canvas = mount.querySelector("#pwm-canvas");
    const orb = mount.querySelector("#pwm-led-orb");

    function render() {
      const c = themeColors();
      const { ctx, w, h } = setupHiDpiCanvas(canvas, 180);
      ctx.clearRect(0, 0, w, h);

      const val8 = Math.round((duty / 100) * 255);
      const vAvg = (3.3 * duty) / 100;
      const periodMs = 1000 / freq;

      mount.querySelector("#pwm-duty-lbl").textContent = duty + "%";
      mount.querySelector("#pwm-8bit").textContent = `${val8} / 255`;
      mount.querySelector("#pwm-vavg").textContent = vAvg.toFixed(2) + " V";
      mount.querySelector("#pwm-period").textContent = periodMs >= 1 ? periodMs.toFixed(2) + " ms" : (periodMs * 1000).toFixed(0) + " µs";

      const alpha = duty / 100;
      orb.style.background = `rgba(0, 180, 190, ${0.12 + alpha * 0.88})`;
      orb.style.boxShadow = alpha > 0.03 ? `0 0 ${Math.round(alpha * 26)}px rgba(45, 212, 191, ${alpha})` : "none";

      const yHigh = 32;
      const yLow = h - 36;
      const yAvg = yLow - (duty / 100) * (yLow - yHigh);
      const cycles = 4;
      const padL = 44;
      const cycleW = (w - padL - 16) / cycles;

      // Grid & labels
      ctx.fillStyle = c.muted;
      ctx.font = "11px monospace";
      ctx.fillText("3.3V", 8, yHigh + 4);
      ctx.fillText("0.0V", 8, yLow + 4);

      // Average dashed line
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = c.amber;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padL, yAvg);
      ctx.lineTo(w - 16, yAvg);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = c.amber;
      ctx.fillText(`V_avg = ${vAvg.toFixed(2)}V`, padL + 6, Math.max(yHigh + 12, yAvg - 6));

      // Square wave
      ctx.beginPath();
      ctx.strokeStyle = c.teal;
      ctx.lineWidth = 2.6;
      for (let i = 0; i < cycles; i++) {
        const x0 = padL + i * cycleW;
        const xOn = x0 + (duty / 100) * cycleW;
        const x1 = x0 + cycleW;
        if (duty === 0) {
          if (i === 0) ctx.moveTo(x0, yLow);
          ctx.lineTo(x1, yLow);
        } else if (duty === 100) {
          if (i === 0) ctx.moveTo(x0, yHigh);
          ctx.lineTo(x1, yHigh);
        } else {
          if (i === 0) ctx.moveTo(x0, yLow);
          ctx.lineTo(x0, yHigh);
          ctx.lineTo(xOn, yHigh);
          ctx.lineTo(xOn, yLow);
          ctx.lineTo(x1, yLow);
        }
      }
      ctx.stroke();
    }

    dutyEl.addEventListener("input", () => {
      duty = parseInt(dutyEl.value, 10);
      render();
    });
    freqEl.addEventListener("change", () => {
      freq = parseInt(freqEl.value, 10);
      render();
    });

    render();
    return null;
  }

  // 4. ADC & Sensor Readings
  function expAdc(mount) {
    let vRef = 3.3;
    let vIn = 1.65;

    mount.innerHTML = `
      <div class="exp-controls">
        <div class="exp-control-group">
          <label>Analog Input Voltage (V_in) <span id="adc-vin-lbl">1.65 V</span></label>
          <input type="range" id="adc-vin" min="0" max="3.3" step="0.01" value="1.65" />
        </div>
        <div class="exp-control-group">
          <label>Reference Voltage (V_ref)</label>
          <select id="adc-vref">
            <option value="3.3">3.3 V (ESP32 / RPi Pico)</option>
            <option value="5.0">5.0 V (Arduino Uno)</option>
          </select>
        </div>
      </div>
      <div class="exp-canvas-wrap"><canvas class="exp-canvas" id="adc-canvas"></canvas></div>
      <div class="exp-readout-row">
        <div class="exp-readout"><div class="exp-readout-k">10-bit Raw (0–1023)</div><div class="exp-readout-v" id="adc-10">512</div></div>
        <div class="exp-readout"><div class="exp-readout-k">12-bit Raw (0–4095)</div><div class="exp-readout-v" id="adc-12">2048</div></div>
        <div class="exp-readout"><div class="exp-readout-k">10-bit vs 12-bit LSB</div><div class="exp-readout-v" id="adc-lsb">3.23 mV / 0.81 mV</div></div>
      </div>
    `;

    const vinEl = mount.querySelector("#adc-vin");
    const vrefEl = mount.querySelector("#adc-vref");
    const canvas = mount.querySelector("#adc-canvas");

    function render() {
      const c = themeColors();
      const { ctx, w, h } = setupHiDpiCanvas(canvas, 185);
      ctx.clearRect(0, 0, w, h);

      const raw10 = Math.round((vIn / vRef) * 1023);
      const raw12 = Math.round((vIn / vRef) * 4095);
      const lsb10 = (vRef / 1023) * 1000;
      const lsb12 = (vRef / 4095) * 1000;

      mount.querySelector("#adc-vin-lbl").textContent = vIn.toFixed(2) + " V";
      mount.querySelector("#adc-10").textContent = `${raw10} (0x${raw10.toString(16).toUpperCase()})`;
      mount.querySelector("#adc-12").textContent = `${raw12} (0x${raw12.toString(16).toUpperCase()})`;
      mount.querySelector("#adc-lsb").textContent = `${lsb10.toFixed(2)} mV / ${lsb12.toFixed(2)} mV`;

      // Draw quantization staircase comparison
      const padL = 48;
      const padR = 20;
      const plotW = w - padL - padR;
      const yBot = h - 26;
      const yTop = 22;
      const plotH = yBot - yTop;

      ctx.strokeStyle = c.grid;
      ctx.strokeRect(padL, yTop, plotW, plotH);

      // Ideal continuous line
      ctx.beginPath();
      ctx.strokeStyle = c.muted;
      ctx.lineWidth = 1.5;
      ctx.moveTo(padL, yBot);
      ctx.lineTo(padL + plotW, yTop);
      ctx.stroke();

      // Coarse staircase (representing 10-bit visual steps)
      const steps = 16;
      ctx.beginPath();
      ctx.strokeStyle = c.amber;
      ctx.lineWidth = 2;
      for (let i = 0; i < steps; i++) {
        const x1 = padL + (i / steps) * plotW;
        const x2 = padL + ((i + 1) / steps) * plotW;
        const y = yBot - (i / (steps - 1)) * plotH;
        if (i === 0) ctx.moveTo(x1, y);
        else ctx.lineTo(x1, y);
        ctx.lineTo(x2, y);
      }
      ctx.stroke();

      // Current operating point
      const frac = Math.min(1, Math.max(0, vIn / vRef));
      const cx = padL + frac * plotW;
      const cy = yBot - frac * plotH;
      ctx.fillStyle = c.teal;
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = c.text;
      ctx.font = "11px monospace";
      ctx.fillText(`V_in = ${vIn.toFixed(2)}V`, Math.min(w - 110, cx + 10), Math.max(yTop + 14, cy - 8));
      ctx.fillStyle = c.muted;
      ctx.fillText("0V", padL - 22, yBot + 4);
      ctx.fillText(vRef.toFixed(1) + "V", padL - 34, yTop + 8);
    }

    vinEl.addEventListener("input", () => {
      vIn = parseFloat(vinEl.value);
      render();
    });
    vrefEl.addEventListener("change", () => {
      vRef = parseFloat(vrefEl.value);
      vinEl.max = String(vRef);
      if (vIn > vRef) vIn = vRef;
      vinEl.value = String(vIn);
      render();
    });

    render();
    return null;
  }

  // 5. External & Pin Interrupts
  function expInterrupts(mount) {
    let edge = "FALLING";
    let isrCount = 0;
    let pinState = 1;
    const history = Array.from({ length: 60 }, () => ({ pin: 1, isr: 0 }));

    mount.innerHTML = `
      <div class="exp-controls">
        <div class="exp-control-group">
          <label>Interrupt Trigger Mode</label>
          <select id="irq-mode">
            <option value="FALLING">FALLING (HIGH → LOW)</option>
            <option value="RISING">RISING (LOW → HIGH)</option>
            <option value="CHANGE">CHANGE (Both Edges)</option>
          </select>
        </div>
        <div class="exp-control-group" style="justify-content:flex-end;">
          <button type="button" class="btn btn-primary" id="irq-pulse-btn">⚡ Toggle / Pulse Pin</button>
        </div>
      </div>
      <div class="exp-canvas-wrap"><canvas class="exp-canvas" id="irq-canvas"></canvas></div>
      <div class="exp-readout-row">
        <div class="exp-readout"><div class="exp-readout-k">Current Pin State</div><div class="exp-readout-v" id="irq-pin-st">HIGH (1)</div></div>
        <div class="exp-readout"><div class="exp-readout-k">volatile isrCount</div><div class="exp-readout-v" id="irq-cnt">0</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Last Event</div><div class="exp-readout-v" id="irq-last">Waiting...</div></div>
      </div>
    `;

    const modeEl = mount.querySelector("#irq-mode");
    const pulseBtn = mount.querySelector("#irq-pulse-btn");
    const canvas = mount.querySelector("#irq-canvas");

    function render() {
      const c = themeColors();
      const { ctx, w, h } = setupHiDpiCanvas(canvas, 180);
      ctx.clearRect(0, 0, w, h);

      const padL = 56;
      const stepW = (w - padL - 12) / (history.length - 1);

      ctx.fillStyle = c.muted;
      ctx.font = "11px monospace";
      ctx.fillText("PIN", 10, 52);
      ctx.fillText("ISR", 10, 132);

      // Pin trace
      ctx.beginPath();
      ctx.strokeStyle = c.teal;
      ctx.lineWidth = 2.4;
      history.forEach((pt, i) => {
        const x = padL + i * stepW;
        const y = pt.pin ? 32 : 76;
        if (i === 0) ctx.moveTo(x, y);
        else {
          const prevY = history[i - 1].pin ? 32 : 76;
          ctx.lineTo(x, prevY);
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();

      // ISR execution spikes
      ctx.beginPath();
      ctx.strokeStyle = c.amber;
      ctx.lineWidth = 2.4;
      history.forEach((pt, i) => {
        const x = padL + i * stepW;
        const y = pt.isr ? 105 : 145;
        if (i === 0) ctx.moveTo(x, y);
        else {
          const prevY = history[i - 1].isr ? 105 : 145;
          ctx.lineTo(x, prevY);
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    }

    function pushStep(nextPin) {
      let triggered = false;
      if (edge === "FALLING" && pinState === 1 && nextPin === 0) triggered = true;
      if (edge === "RISING" && pinState === 0 && nextPin === 1) triggered = true;
      if (edge === "CHANGE" && pinState !== nextPin) triggered = true;

      pinState = nextPin;
      if (triggered) {
        isrCount++;
        mount.querySelector("#irq-last").textContent = `ISR fired (${edge})!`;
      } else {
        mount.querySelector("#irq-last").textContent = "Edge ignored";
      }

      history.shift();
      history.push({ pin: pinState, isr: triggered ? 1 : 0 });
      mount.querySelector("#irq-pin-st").textContent = pinState ? "HIGH (1)" : "LOW (0)";
      mount.querySelector("#irq-cnt").textContent = String(isrCount);
      render();
    }

    modeEl.addEventListener("change", () => {
      edge = modeEl.value;
    });
    pulseBtn.addEventListener("click", () => {
      pushStep(pinState ? 0 : 1);
    });

    render();
    return null;
  }

  // 6. Hardware Timers & Non-Blocking Code
  function expTimers(mount) {
    let mode = "millis";
    let isBlocked = false;
    let blinkOn = false;
    let btnClicks = 0;
    let missedClicks = 0;

    mount.innerHTML = `
      <div class="exp-controls">
        <div class="exp-control-group">
          <label>Timing Strategy</label>
          <select id="tmr-mode">
            <option value="millis">Non-Blocking millis() Check</option>
            <option value="delay">Blocking delay(1000)</option>
          </select>
        </div>
        <div class="exp-control-group" style="justify-content:flex-end;">
          <button type="button" class="btn btn-primary" id="tmr-btn">🔘 Press User Button Now</button>
        </div>
      </div>
      <div class="exp-readout-row">
        <div class="exp-readout"><div class="exp-readout-k">CPU State</div><div class="exp-readout-v" id="tmr-cpu">Free (Running loop)</div></div>
        <div class="exp-readout"><div class="exp-readout-k">LED Blinker</div><div class="exp-readout-v" id="tmr-led">OFF</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Button Responses</div><div class="exp-readout-v" id="tmr-hits">0</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Missed Presses</div><div class="exp-readout-v" id="tmr-miss">0</div></div>
      </div>
    `;

    const modeEl = mount.querySelector("#tmr-mode");
    const btnEl = mount.querySelector("#tmr-btn");

    const interval = setInterval(() => {
      blinkOn = !blinkOn;
      mount.querySelector("#tmr-led").textContent = blinkOn ? "🟢 ON" : "⚫ OFF";
      if (mode === "delay") {
        isBlocked = true;
        mount.querySelector("#tmr-cpu").textContent = "⛔ FROZEN in delay(1000)";
        mount.querySelector("#tmr-cpu").style.color = themeColors().red;
        setTimeout(() => {
          isBlocked = false;
        }, 850);
      } else {
        isBlocked = false;
        mount.querySelector("#tmr-cpu").textContent = "✓ Free (0 µs wait)";
        mount.querySelector("#tmr-cpu").style.color = themeColors().green;
      }
    }, 1000);

    modeEl.addEventListener("change", () => {
      mode = modeEl.value;
    });

    btnEl.addEventListener("click", () => {
      if (mode === "delay" && isBlocked) {
        missedClicks++;
        mount.querySelector("#tmr-miss").textContent = String(missedClicks);
        CircuitPlatform.showToast("Button press missed while CPU was blocked in delay()!");
      } else {
        btnClicks++;
        mount.querySelector("#tmr-hits").textContent = String(btnClicks);
      }
    });

    return () => clearInterval(interval);
  }

  // 7. UART, I2C & SPI
  function expProtocols(mount) {
    let proto = "i2c";
    let byteVal = 0x5a;

    mount.innerHTML = `
      <div class="exp-controls">
        <div class="exp-control-group">
          <label>Bus Protocol</label>
          <select id="proto-sel">
            <option value="uart">UART (Async TX/RX)</option>
            <option value="i2c" selected>I2C (SDA + SCL + Address)</option>
            <option value="spi">SPI (SCK + MOSI + CS)</option>
          </select>
        </div>
        <div class="exp-control-group">
          <label>Payload Byte (Hex)</label>
          <select id="proto-byte">
            <option value="90">0x5A (01011010)</option>
            <option value="163">0xA3 (10100011)</option>
            <option value="208">0xD0 (11010000)</option>
          </select>
        </div>
      </div>
      <div class="exp-canvas-wrap"><canvas class="exp-canvas" id="proto-canvas"></canvas></div>
      <table class="proto-table">
        <thead><tr><th>Protocol</th><th>Pins</th><th>Clock</th><th>Typical Speed</th><th>Addressing</th></tr></thead>
        <tbody>
          <tr id="row-uart"><td>UART</td><td>2 (TX, RX)</td><td>Async (Baud)</td><td>9.6k – 2 Mbps</td><td>Point-to-Point</td></tr>
          <tr id="row-i2c"><td>I2C</td><td>2 (SDA, SCL)</td><td>Sync (SCL)</td><td>100k / 400 kHz</td><td>7-bit Address</td></tr>
          <tr id="row-spi"><td>SPI</td><td>4+ (SCK, MOSI, MISO, CS)</td><td>Sync (SCK)</td><td>1 – 80 MHz</td><td>Dedicated CS Pin</td></tr>
        </tbody>
      </table>
    `;

    const protoEl = mount.querySelector("#proto-sel");
    const byteEl = mount.querySelector("#proto-byte");
    const canvas = mount.querySelector("#proto-canvas");

    function render() {
      const c = themeColors();
      const { ctx, w, h } = setupHiDpiCanvas(canvas, 175);
      ctx.clearRect(0, 0, w, h);

      ["uart", "i2c", "spi"].forEach((p) => {
        mount.querySelector(`#row-${p}`).classList.toggle("proto-active", p === proto);
      });

      const bits = [];
      for (let i = 7; i >= 0; i--) bits.push((byteVal >> i) & 1);
      const padL = 56;
      const slots = 11;
      const slotW = (w - padL - 16) / slots;

      // Draw clock if I2C or SPI
      if (proto !== "uart") {
        ctx.fillStyle = c.muted;
        ctx.font = "11px monospace";
        ctx.fillText(proto === "i2c" ? "SCL" : "SCK", 10, 46);
        ctx.beginPath();
        ctx.strokeStyle = c.blue;
        ctx.lineWidth = 2;
        for (let i = 0; i < slots; i++) {
          const x0 = padL + i * slotW;
          const xm = x0 + slotW * 0.5;
          const x1 = x0 + slotW;
          if (i === 0) ctx.moveTo(x0, 56);
          ctx.lineTo(x0, 26);
          ctx.lineTo(xm, 26);
          ctx.lineTo(xm, 56);
          ctx.lineTo(x1, 56);
        }
        ctx.stroke();
      }

      // Data line
      const dataLabel = proto === "uart" ? "TX" : proto === "i2c" ? "SDA" : "MOSI";
      ctx.fillStyle = c.muted;
      ctx.font = "11px monospace";
      ctx.fillText(dataLabel, 10, 126);

      const frame =
        proto === "uart"
          ? [0, ...bits.slice().reverse(), 1, 1]
          : proto === "i2c"
          ? [0, ...bits, 0, 1]
          : [0, ...bits, 0, 0];

      const labels =
        proto === "uart"
          ? ["ST", "D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7", "SP", "IDLE"]
          : proto === "i2c"
          ? ["S", "B7", "B6", "B5", "B4", "B3", "B2", "B1", "B0", "ACK", "P"]
          : ["CS↓", "B7", "B6", "B5", "B4", "B3", "B2", "B1", "B0", "CS↑", ""];

      ctx.beginPath();
      ctx.strokeStyle = c.teal;
      ctx.lineWidth = 2.4;
      frame.forEach((b, i) => {
        const x0 = padL + i * slotW;
        const x1 = x0 + slotW;
        const y = b ? 95 : 138;
        if (i === 0) ctx.moveTo(x0, y);
        else ctx.lineTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.fillStyle = c.text;
        ctx.font = "10px monospace";
        ctx.fillText(labels[i] || "", x0 + 6, 158);
      });
      ctx.stroke();
    }

    protoEl.addEventListener("change", () => {
      proto = protoEl.value;
      render();
    });
    byteEl.addEventListener("change", () => {
      byteVal = parseInt(byteEl.value, 10);
      render();
    });

    render();
    return null;
  }

  // 8. GPIO Pin Configuration & Multiplexing
  function expPinConfig(mount) {
    const modes = {
      pushpull: { name: "GPIO Push-Pull Output", path: "Output Latch → PMOS/NMOS", note: "Actively drives both HIGH and LOW." },
      opendrain: { name: "Open-Drain (I2C SDA/SCL)", path: "Output Latch → NMOS Only", note: "Only pulls LOW; requires external pull-up for HIGH." },
      alt_pwm: { name: "Alternate Function: PWM Timer", path: "Hardware Timer → Output Driver", note: "Timer peripheral bypasses CPU digitalWrite()." },
      analog: { name: "Analog Input (ADC MUX)", path: "Pad → Analog Switch → SAR ADC", note: "Digital Schmitt trigger disabled to prevent current leakage." }
    };
    let sel = "pushpull";

    mount.innerHTML = `
      <div class="exp-controls">
        <div class="exp-control-group">
          <label>Select Pin Multiplexer Route</label>
          <select id="mux-sel">
            <option value="pushpull">GPIO Push-Pull Output</option>
            <option value="opendrain">Open-Drain (I2C Bus)</option>
            <option value="alt_pwm">Alternate Function (PWM)</option>
            <option value="analog">Analog ADC Channel</option>
          </select>
        </div>
      </div>
      <div class="exp-readout-row">
        <div class="exp-readout"><div class="exp-readout-k">Active Mode</div><div class="exp-readout-v" id="mux-name"></div></div>
        <div class="exp-readout"><div class="exp-readout-k">Silicon Signal Path</div><div class="exp-readout-v" id="mux-path"></div></div>
        <div class="exp-readout"><div class="exp-readout-k">Engineering Note</div><div class="exp-readout-v" id="mux-note"></div></div>
      </div>
    `;

    const selEl = mount.querySelector("#mux-sel");
    function update() {
      const m = modes[sel];
      mount.querySelector("#mux-name").textContent = m.name;
      mount.querySelector("#mux-path").textContent = m.path;
      mount.querySelector("#mux-note").textContent = m.note;
    }

    selEl.addEventListener("change", () => {
      sel = selEl.value;
      update();
    });
    update();
    return null;
  }

  // 9. Pull-Up & Pull-Down Resistors
  function expPullup(mount) {
    let cfg = "pullup";
    let pressed = false;
    let tick = 0;

    mount.innerHTML = `
      <div class="exp-controls">
        <div class="exp-control-group">
          <label>Pin Resistor Configuration</label>
          <select id="pull-cfg">
            <option value="floating">INPUT (No Resistor — Floating!)</option>
            <option value="pullup" selected>INPUT_PULLUP (Internal ~45 kΩ to 3.3V)</option>
            <option value="pulldown">External Pull-Down (10 kΩ to GND)</option>
          </select>
        </div>
        <div class="exp-control-group" style="justify-content:flex-end;">
          <button type="button" class="btn btn-primary" id="pull-btn">Hold / Toggle Switch</button>
        </div>
      </div>
      <div class="exp-readout-row">
        <div class="exp-readout"><div class="exp-readout-k">Switch State</div><div class="exp-readout-v" id="pull-sw">OPEN</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Pin Voltage</div><div class="exp-readout-v" id="pull-v">3.30 V</div></div>
        <div class="exp-readout"><div class="exp-readout-k">digitalRead()</div><div class="exp-readout-v" id="pull-read">HIGH (1)</div></div>
      </div>
    `;

    const cfgEl = mount.querySelector("#pull-cfg");
    const btnEl = mount.querySelector("#pull-btn");

    function update() {
      const c = themeColors();
      const swEl = mount.querySelector("#pull-sw");
      const vEl = mount.querySelector("#pull-v");
      const rEl = mount.querySelector("#pull-read");

      swEl.textContent = pressed ? "CLOSED (Pressed)" : "OPEN (Released)";

      if (cfg === "floating" && !pressed) {
        const noiseV = 1.65 + Math.sin(tick * 1.9) * 1.3;
        const logic = noiseV > 1.7 ? "HIGH (1)" : "LOW (0)";
        vEl.textContent = `${noiseV.toFixed(2)} V (NOISE!)`;
        vEl.style.color = c.amber;
        rEl.textContent = `${logic} ⚡ Unstable`;
        rEl.style.color = c.red;
      } else if (cfg === "pullup") {
        const v = pressed ? 0.0 : 3.3;
        vEl.textContent = v.toFixed(2) + " V";
        vEl.style.color = c.text;
        rEl.textContent = pressed ? "LOW (0) — Active-Low" : "HIGH (1) — Idle";
        rEl.style.color = pressed ? c.teal : c.green;
      } else {
        const v = pressed ? 3.3 : 0.0;
        vEl.textContent = v.toFixed(2) + " V";
        vEl.style.color = c.text;
        rEl.textContent = pressed ? "HIGH (1) — Active-High" : "LOW (0) — Idle";
        rEl.style.color = pressed ? c.green : c.muted;
      }
    }

    const timer = setInterval(() => {
      tick++;
      if (cfg === "floating" && !pressed) update();
    }, 220);

    cfgEl.addEventListener("change", () => {
      cfg = cfgEl.value;
      update();
    });
    btnEl.addEventListener("click", () => {
      pressed = !pressed;
      update();
    });

    update();
    return () => clearInterval(timer);
  }

  // 10. Switch Debouncing
  function expDebounce(mount) {
    let filter = "raw";
    let bouncePattern = [1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0];

    mount.innerHTML = `
      <div class="exp-controls">
        <div class="exp-control-group">
          <label>Debounce Method</label>
          <select id="deb-mode">
            <option value="raw">No Debounce (Raw Contact)</option>
            <option value="sw">Software millis() 50ms Window</option>
            <option value="rc">Hardware RC Filter (10kΩ + 1µF)</option>
          </select>
        </div>
        <div class="exp-control-group" style="justify-content:flex-end;">
          <button type="button" class="btn btn-primary" id="deb-btn">🔘 Simulate Switch Press</button>
        </div>
      </div>
      <div class="exp-canvas-wrap"><canvas class="exp-canvas" id="deb-canvas"></canvas></div>
      <div class="exp-readout-row">
        <div class="exp-readout"><div class="exp-readout-k">Raw Falling Edges</div><div class="exp-readout-v" id="deb-raw">4 triggers</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Filtered Triggers</div><div class="exp-readout-v" id="deb-filt">4 triggers</div></div>
      </div>
    `;

    const modeEl = mount.querySelector("#deb-mode");
    const btnEl = mount.querySelector("#deb-btn");
    const canvas = mount.querySelector("#deb-canvas");

    function render() {
      const c = themeColors();
      const { ctx, w, h } = setupHiDpiCanvas(canvas, 175);
      ctx.clearRect(0, 0, w, h);

      const padL = 44;
      const stepW = (w - padL - 16) / (bouncePattern.length - 1);

      // Count raw falling edges
      let rawEdges = 0;
      for (let i = 1; i < bouncePattern.length; i++) {
        if (bouncePattern[i - 1] === 1 && bouncePattern[i] === 0) rawEdges++;
      }

      // Draw raw waveform
      ctx.beginPath();
      ctx.strokeStyle = filter === "raw" ? c.red : c.muted;
      ctx.lineWidth = filter === "raw" ? 2.4 : 1.5;
      bouncePattern.forEach((v, i) => {
        const x = padL + i * stepW;
        const y = v ? 36 : h - 36;
        if (i === 0) ctx.moveTo(x, y);
        else {
          ctx.lineTo(x, bouncePattern[i - 1] ? 36 : h - 36);
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();

      // Overlay filtered signal
      if (filter === "sw") {
        ctx.beginPath();
        ctx.strokeStyle = c.green;
        ctx.lineWidth = 2.6;
        ctx.moveTo(padL, 36);
        ctx.lineTo(padL + 11 * stepW, 36);
        ctx.lineTo(padL + 11 * stepW, h - 36);
        ctx.lineTo(w - 16, h - 36);
        ctx.stroke();
      } else if (filter === "rc") {
        ctx.beginPath();
        ctx.strokeStyle = c.teal;
        ctx.lineWidth = 2.6;
        bouncePattern.forEach((_, i) => {
          const x = padL + i * stepW;
          const t = i / (bouncePattern.length - 1);
          const v = Math.exp(-t * 4.5);
          const y = h - 36 - v * (h - 72);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }

      mount.querySelector("#deb-raw").textContent = `${rawEdges} triggers (glitchy)`;
      mount.querySelector("#deb-filt").textContent = filter === "raw" ? `${rawEdges} triggers (unfiltered)` : "1 clean press ✓";
    }

    modeEl.addEventListener("change", () => {
      filter = modeEl.value;
      render();
    });
    btnEl.addEventListener("click", () => {
      const b = [1, 1];
      for (let i = 0; i < 8; i++) b.push(Math.random() > 0.45 ? 1 : 0);
      b.push(0, 0, 0, 0, 0, 0);
      bouncePattern = b;
      render();
    });

    render();
    return null;
  }

  // 11. Memory & MCU Architecture
  function expMemory(mount) {
    let mcu = "uno";
    let stackPct = 20;

    mount.innerHTML = `
      <div class="exp-controls">
        <div class="exp-control-group">
          <label>Target Microcontroller</label>
          <select id="mem-mcu">
            <option value="uno">Arduino Uno (ATmega328P — 2 KB SRAM)</option>
            <option value="esp32">ESP32-WROOM (520 KB SRAM)</option>
          </select>
        </div>
        <div class="exp-control-group">
          <label>Simulated Call Stack / Buffer Growth <span id="mem-stk-lbl">20%</span></label>
          <input type="range" id="mem-stk" min="10" max="75" step="5" value="20" />
        </div>
      </div>
      <div class="exp-canvas-wrap" style="padding:14px;">
        <div style="font-size:12px;font-weight:700;color:var(--text-muted);">SRAM Layout (.data/.bss + Heap ↑ + Free + Stack ↓)</div>
        <div class="mem-bar-stack" id="mem-bar"></div>
        <div id="mem-warn" style="font-size:12.5px;font-weight:700;margin-top:6px;"></div>
      </div>
      <div class="exp-readout-row">
        <div class="exp-readout"><div class="exp-readout-k">Flash (Code)</div><div class="exp-readout-v" id="mem-flash">32 KB</div></div>
        <div class="exp-readout"><div class="exp-readout-k">SRAM (Runtime)</div><div class="exp-readout-v" id="mem-sram">2 KB</div></div>
        <div class="exp-readout"><div class="exp-readout-k">Non-Volatile Config</div><div class="exp-readout-v" id="mem-ee">1 KB EEPROM</div></div>
      </div>
    `;

    const mcuEl = mount.querySelector("#mem-mcu");
    const stkEl = mount.querySelector("#mem-stk");

    function update() {
      const isUno = mcu === "uno";
      const staticPct = isUno ? 25 : 15;
      const heapPct = 20;
      const freePct = Math.max(0, 100 - staticPct - heapPct - stackPct);
      const overflow = freePct <= 5;

      mount.querySelector("#mem-stk-lbl").textContent = stackPct + "%";
      mount.querySelector("#mem-flash").textContent = isUno ? "32 KB" : "4 MB";
      mount.querySelector("#mem-sram").textContent = isUno ? "2 KB" : "520 KB";
      mount.querySelector("#mem-ee").textContent = isUno ? "1 KB EEPROM" : "NVS Flash Partition";

      mount.querySelector("#mem-bar").innerHTML = `
        <div class="mem-seg" style="width:${staticPct}%;background:#0284c7;">Static</div>
        <div class="mem-seg" style="width:${heapPct}%;background:#d97706;">Heap ↑</div>
        <div class="mem-seg" style="width:${freePct}%;background:#475569;">Free</div>
        <div class="mem-seg" style="width:${stackPct}%;background:${overflow ? "#e11d48" : "#16a34a"};">↓ Stack</div>
      `;

      const warnEl = mount.querySelector("#mem-warn");
      if (overflow) {
        warnEl.textContent = "⚠ STACK OVERFLOW RISK: Stack & Heap are colliding in SRAM!";
        warnEl.style.color = themeColors().red;
      } else {
        warnEl.textContent = `✓ Healthy SRAM headroom (${freePct}% free)`;
        warnEl.style.color = themeColors().green;
      }
    }

    mcuEl.addEventListener("change", () => {
      mcu = mcuEl.value;
      update();
    });
    stkEl.addEventListener("input", () => {
      stackPct = parseInt(stkEl.value, 10);
      update();
    });

    update();
    return null;
  }

  function init() {
    CircuitPlatform.renderNav("concepts");

    const hashId = (window.location.hash || "").replace(/^#/, "");
    if (hashId && CONCEPTS.some((c) => c.id === hashId)) {
      activeId = hashId;
    }

    updateProgressUI();
    renderSidebar();
    renderConceptDetail();

    if (window.CircuitFlowcharts) {
      window.CircuitFlowcharts.renderTieredQuiz("concepts-quiz-mount", {
        kicker: "MCU ARCHITECTURE & PERIPHERALS QUIZ BANK",
        title: "Test Microcontroller & Bus Engineering",
        subtitle: "10 targeted questions covering GPIO modes, SAR ADC math, I2C pull-ups, ISR safety, ESP32 strapping, and RP2040 PIO.",
        storageKey: "circuitlab_concepts_quiz_v1",
        questions: [
          {
            level: "beginner",
            q: "How does a Push-Pull GPIO output differ from an Open-Drain GPIO output?",
            options: [
              "Push-Pull actively drives both HIGH (VCC) and LOW (GND); Open-Drain only sinks LOW and relies on a pull-up resistor for HIGH",
              "Open-Drain creates higher voltage than VCC automatically",
              "Push-Pull cannot drive LEDs",
              "Open-Drain only works for analog ADC pins"
            ],
            answer: 0,
            why: "Open-drain devices (like I2C SDA/SCL) never drive active HIGH, preventing damaging VCC-to-GND bus contention when multiple chips share wires."
          },
          {
            level: "beginner",
            q: "On reset before setup() runs, what default state do ATmega328P (Arduino Uno) GPIO pins start in?",
            options: ["High-Impedance (Hi-Z) Input", "Push-Pull HIGH output at 5V", "Hardware PWM at 50% duty", "Low-impedance GND short"],
            answer: 0,
            why: "Resetting GPIOs as Hi-Z inputs protects connected peripherals from short circuits until firmware explicitly calls pinMode(..., OUTPUT)."
          },
          {
            level: "beginner",
            q: "Where are compiled firmware instructions stored vs runtime local variables/stack during execution?",
            options: ["Code in non-volatile Flash; runtime variables & stack in volatile SRAM", "Both in EEPROM", "Code in SRAM; variables only in USB bridge", "Both erased after every loop() call"],
            answer: 0,
            why: "Flash retains compiled binary instructions when power is removed; SRAM provides fast read/write workspace for variables, buffers, and call stacks."
          },
          {
            level: "intermediate",
            q: "With a 3.30 V reference and a 12-bit SAR ADC (0–4095), approximately what voltage change equals 1 LSB step?",
            options: ["32.2 mV", "0.806 mV", "4.88 mV", "12.0 mV"],
            answer: 1,
            why: "2^12 = 4096 codes. 3.30 V / 4096 ≈ 0.0008057 V ≈ 0.806 mV quantization step per integer count."
          },
          {
            level: "intermediate",
            q: "An Arduino timer uses a 16 MHz clock and prescaler 64. How long does one timer counter tick take?",
            options: ["62.5 ns", "4.0 µs", "64 µs", "1.0 ms"],
            answer: 1,
            why: "Timer tick frequency = 16,000,000 / 64 = 250,000 Hz. Period T = 1 / 250,000 s = 4 µs per tick."
          },
          {
            level: "intermediate",
            q: "An external interrupt detects a rising edge on a water flow sensor. What should the ISR function do?",
            options: [
              "Increment a volatile counter and exit in microseconds—let loop() format Serial & OLED output",
              "Call delay(500) and Serial.println() inside the ISR",
              "Re-run setup()",
              "Disable global power rail"
            ],
            answer: 0,
            why: "Long blocking calls or Serial/I2C inside ISRs risk missed interrupts, priority deadlocks, and watchdog resets. Keep ISRs minimal and flag main code."
          },
          {
            level: "intermediate",
            q: "Why do I2C buses require external pull-up resistors even though the MCU has internal weak ~45 kΩ pull-ups?",
            options: [
              "Bus wire capacitance slows rise time with weak ~45 kΩ pull-ups; external 2.2k–4.7kΩ resistors meet fast 100/400 kHz rise-time specs",
              "Internal pull-ups pull lines down to -5V",
              "I2C pull-ups generate the clock frequency",
              "Internal pull-ups only work on SPI MOSI"
            ],
            answer: 0,
            why: "Slow RC rise (t_r ≈ 0.8473 · Rp · Cb) rounds square clock/data edges above valid timing limits; lower Rp speeds up logic-HIGH recovery."
          },
          {
            level: "advanced",
            q: "Why do hardware PWM peripherals (e.g., ESP32 LEDC or RP2040 PWM slices) maintain jitter-free signals even during heavy CPU code?",
            options: [
              "Dedicated timer counters & compare registers toggle output pins autonomously in silicon without CPU loop execution",
              "PWM uses Serial TX DMA exclusively",
              "It freezes SRAM during HIGH pulses",
              "PWM increases CPU clock to 1 GHz"
            ],
            answer: 0,
            why: "Software bit-banged delays jitter whenever interrupts or Serial prints run; hardware compare units flip pins deterministically in hardware."
          },
          {
            level: "advanced",
            q: "On ESP32-WROOM modules, pulling GPIO12 (MTDI) HIGH at boot can crash flash startup because…",
            options: [
              "GPIO12 is a strapping pin that selects 1.8V internal VDD_SDIO flash voltage instead of the module's 3.3V flash chip",
              "GPIO12 connects directly to USB D+",
              "GPIO12 disables all UART TX traffic",
              "GPIO12 switches CPU cores off"
            ],
            answer: 0,
            why: "Check Espressif's strapping table: external pull-ups on GPIO12 starve 3.3V SPI flash unless overridden via eFuse."
          },
          {
            level: "advanced",
            q: "How do Raspberry Pi Pico (RP2040) PIO blocks solve custom protocols like WS2812 NeoPixels cleanly?",
            options: [
              "Deterministic state machines execute exact cycle-accurate pin instructions independent of Cortex-M0+ CPU scheduling",
              "PIO compresses USB power into 12V",
              "PIO increases ADC resolution to 24-bit",
              "PIO replaces flash memory completely"
            ],
            answer: 0,
            why: "WS2812 needs nanosecond-accurate T0H/T1H pulses; RP2040's 8 PIO state machines bit-shift out of FIFOs with zero CPU timing jitter."
          }
        ]
      });
      window.CircuitFlowcharts.mountFlowcharts("concepts-flowcharts-mount");
    }

    // Re-render active canvas/SVG when theme is toggled
    const themeBtn = document.querySelector(".pnav-theme-btn");
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        renderConceptDetail();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
