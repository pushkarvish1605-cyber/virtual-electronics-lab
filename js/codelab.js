(function () {
  "use strict";

  const EXPERIMENTS = [
    {
      id: "exp-1",
      num: 1,
      title: "Blink an LED",
      subtitle: "Digital Output & Delay Timing",
      boardId: "arduino_uno",
      boardLabel: "Arduino Uno",
      pioEnv: "uno",
      pioBoard: "uno",
      concept: "GPIO Output",
      filename: "01_blink_led.ino",
      desc: "Configure Digital Pin 13 as an OUTPUT and toggle it HIGH (5V) and LOW (0V) every 500 ms to blink the onboard LED.",
      hwType: ["led"],
      code: `const int LED_PIN = 13;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("Blink Lab Ready");
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("LED -> ON");
  delay(500);

  digitalWrite(LED_PIN, LOW);
  Serial.println("LED -> OFF");
  delay(500);
}`,
      explanations: [
        { lines: [1, 1], title: "Pin Constant", text: "Defines LED_PIN = 13 (connected to the built-in amber 'L' LED on Arduino Uno)." },
        { lines: [3, 7], title: "setup() Initialization", text: "Runs once at boot: sets Pin 13 as OUTPUT so it can source current, and opens UART Serial at 9600 baud." },
        { lines: [10, 12], title: "Turn LED ON", text: "digitalWrite(LED_PIN, HIGH) drives Pin 13 to 5V, turning the LED on, then pauses 500 ms." },
        { lines: [14, 16], title: "Turn LED OFF", text: "digitalWrite(LED_PIN, LOW) pulls Pin 13 to 0V (GND), turning the LED off for 500 ms before loop() repeats." }
      ],
      debugHints: [
        { title: "LED never lights up on real hardware", text: "Check LED polarity: the longer leg (Anode) goes to Pin 13 through a 220Ω–330Ω resistor; the flat-edge shorter leg (Cathode) goes to GND." },
        { title: "Forgot pinMode(LED_PIN, OUTPUT)", text: "Without OUTPUT mode, digitalWrite(HIGH) only enables a weak internal pull-up resistor (~20kΩ), making the LED barely glow." },
        { title: "delay() blocks everything", text: "During delay(500), the CPU cannot read buttons or sensors. Use millis() for non-blocking multitasking." }
      ],
      initState: () => ({ leds: [{ label: "D13", color: "#ef4444", level: 0 }], vars: { LED_PIN: 13, D13: "LOW", millis: 0 } }),
      setupSteps: [
        { line: 4, delay: 250, run: (s) => { s.vars.LED_PIN = 13; } },
        { line: 6, delay: 250, run: (s, log) => { log("Blink Lab Ready"); } }
      ],
      loopSteps: [
        { line: 10, delay: 300, run: (s) => { s.leds[0].level = 1; s.vars.D13 = "HIGH (5V)"; } },
        { line: 11, delay: 200, run: (s, log) => { log("LED -> ON"); } },
        { line: 12, delay: 500, getDelay: (code) => parseNthDelay(code, 0, 500), run: (s, _log, d) => { s.vars.millis += d; } },
        { line: 14, delay: 300, run: (s) => { s.leds[0].level = 0; s.vars.D13 = "LOW (0V)"; } },
        { line: 15, delay: 200, run: (s, log) => { log("LED -> OFF"); } },
        { line: 16, delay: 500, getDelay: (code) => parseNthDelay(code, 1, 500), run: (s, _log, d) => { s.vars.millis += d; } }
      ],
      circuitLab: {
        name: "Exp 1: Blink an LED",
        boardId: "arduino_uno",
        boardPos: { x: 120, y: 70 },
        components: [{ id: "c1", type: "led", x: 520, y: 150, props: { color: "#ef4444", brightness: 0 } }],
        wires: [
          { id: "w1", from: "board:D13", to: "c1:an", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:cat", color: "#1e293b" }
        ],
        code: `pinMode(13, OUTPUT);\n\nasync function loop() {\n  digitalWrite(13, HIGH);\n  Serial.println("LED -> ON");\n  await delay(500);\n  digitalWrite(13, LOW);\n  Serial.println("LED -> OFF");\n  await delay(500);\n}`
      }
    },

    {
      id: "exp-2",
      num: 2,
      title: "Button-Controlled LED",
      subtitle: "Digital Input with INPUT_PULLUP",
      boardId: "arduino_uno",
      boardLabel: "Arduino Uno",
      pioEnv: "uno",
      pioBoard: "uno",
      concept: "INPUT_PULLUP",
      filename: "02_button_pullup.ino",
      desc: "Read a tactile pushbutton wired to GND using the MCU's internal pull-up resistor (INPUT_PULLUP) to avoid floating pins.",
      hwType: ["led", "button"],
      code: `const int BTN_PIN = 2;
const int LED_PIN = 13;

void setup() {
  pinMode(BTN_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int state = digitalRead(BTN_PIN);
  if (state == LOW) {
    digitalWrite(LED_PIN, HIGH);
    Serial.println("Button PRESSED -> LED ON");
  } else {
    digitalWrite(LED_PIN, LOW);
  }
  delay(100);
}`,
      explanations: [
        { lines: [1, 2], title: "Button & LED Pins", text: "Assigns Pin 2 for the pushbutton input and Pin 13 for the LED output." },
        { lines: [5, 6], title: "Internal Pull-Up Resistor", text: "INPUT_PULLUP connects an internal ~20kΩ–50kΩ resistor from Pin 2 to 5V, so unpressed reads HIGH and pressed (connected to GND) reads LOW." },
        { lines: [11, 17], title: "Active-LOW Logic", text: "Because the button pulls Pin 2 to GND when pressed, state == LOW means PRESSED, turning the LED ON." },
        { lines: [18, 18], title: "Debounce / Poll Delay", text: "A short 100 ms delay slows down Serial prints and acts as a simple debounce." }
      ],
      debugHints: [
        { title: "Random flickering when using plain INPUT", text: "A pin in INPUT mode without an external pull-down or internal INPUT_PULLUP 'floats' and picks up 50/60Hz ambient noise." },
        { title: "LED works backwards (ON when released)", text: "Remember INPUT_PULLUP is active-LOW: pressed = LOW, released = HIGH." }
      ],
      initState: () => ({
        leds: [{ label: "D13", color: "#22c55e", level: 0 }],
        buttonPressed: false,
        vars: { D2: "HIGH", state: "HIGH", D13: "LOW" }
      }),
      setupSteps: [
        { line: 5, delay: 200, run: (s) => { s.vars.D2 = s.buttonPressed ? "LOW" : "HIGH"; } },
        { line: 6, delay: 200, run: () => {} }
      ],
      loopSteps: [
        {
          line: 11,
          delay: 220,
          run: (s) => {
            const pressed = !!s.buttonPressed;
            s.vars.D2 = pressed ? "LOW" : "HIGH";
            s.vars.state = pressed ? "LOW (0)" : "HIGH (1)";
          }
        },
        {
          line: 12,
          delay: 220,
          run: (s, log) => {
            if (s.buttonPressed) {
              s.leds[0].level = 1;
              s.vars.D13 = "HIGH";
              log("Button PRESSED -> LED ON");
            } else {
              s.leds[0].level = 0;
              s.vars.D13 = "LOW";
            }
          }
        },
        { line: 18, delay: 180, run: () => {} }
      ],
      circuitLab: {
        name: "Exp 2: Button INPUT_PULLUP",
        boardId: "arduino_uno",
        boardPos: { x: 120, y: 70 },
        components: [
          { id: "c1", type: "button", x: 520, y: 110, props: { pressed: false } },
          { id: "c2", type: "led", x: 520, y: 270, props: { color: "#22c55e", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:D2", to: "c1:sig", color: "#eab308" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D13", to: "c2:an", color: "#22c55e" },
          { id: "w4", from: "board:GND1", to: "c2:cat", color: "#1e293b" }
        ],
        code: `pinMode(2, INPUT_PULLUP);\npinMode(13, OUTPUT);\n\nasync function loop() {\n  const state = digitalRead(2);\n  if (state === LOW) {\n    digitalWrite(13, HIGH);\n    Serial.println("Button PRESSED -> LED ON");\n  } else {\n    digitalWrite(13, LOW);\n  }\n  await delay(120);\n}`
      }
    },

    {
      id: "exp-3",
      num: 3,
      title: "Traffic Light Controller",
      subtitle: "Red / Yellow / Green State Timing",
      boardId: "arduino_uno",
      boardLabel: "Arduino Uno",
      pioEnv: "uno",
      pioBoard: "uno",
      concept: "Finite State Machine",
      filename: "03_traffic_light.ino",
      desc: "Sequence three LEDs (Green, Yellow, Red) on Pins 9, 10, and 11 with deterministic state transitions and Serial logging.",
      hwType: ["traffic"],
      code: `const int RED_PIN = 11;
const int YEL_PIN = 10;
const int GRN_PIN = 9;

void setup() {
  pinMode(RED_PIN, OUTPUT);
  pinMode(YEL_PIN, OUTPUT);
  pinMode(GRN_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  // GREEN State
  digitalWrite(RED_PIN, LOW);
  digitalWrite(GRN_PIN, HIGH);
  Serial.println("STATE: GREEN (GO)");
  delay(2000);

  // YELLOW State
  digitalWrite(GRN_PIN, LOW);
  digitalWrite(YEL_PIN, HIGH);
  Serial.println("STATE: YELLOW (CAUTION)");
  delay(800);

  // RED State
  digitalWrite(YEL_PIN, LOW);
  digitalWrite(RED_PIN, HIGH);
  Serial.println("STATE: RED (STOP)");
  delay(2000);
}`,
      explanations: [
        { lines: [1, 3], title: "Traffic Signal Pins", text: "Maps Red -> D11, Yellow -> D10, Green -> D9." },
        { lines: [5, 10], title: "Configure Outputs", text: "Sets all three pins as OUTPUT and initializes Serial Monitor." },
        { lines: [13, 17], title: "GREEN Phase", text: "Turns OFF Red, turns ON Green, logs state, and waits 2000 ms." },
        { lines: [19, 23], title: "YELLOW Phase", text: "Turns OFF Green, turns ON Yellow for a brief 800 ms caution interval." },
        { lines: [25, 29], title: "RED Phase", text: "Turns OFF Yellow and turns ON Red for 2000 ms before cycling back to Green." }
      ],
      debugHints: [
        { title: "Two lights stay ON at the same time", text: "Always explicitly call digitalWrite(prevPin, LOW) before or right as you turn ON the next color." },
        { title: "Using one shared resistor for all 3 LEDs", text: "Give each LED its own 220Ω resistor—otherwise Red (1.8V Vf) can starve Green/Blue or cause uneven brightness." }
      ],
      initState: () => ({
        traffic: { red: 0, yellow: 0, green: 0 },
        vars: { state: "INIT", D11_RED: 0, D10_YEL: 0, D9_GRN: 0 }
      }),
      setupSteps: [
        { line: 6, delay: 200, run: (s) => { s.vars.state = "READY"; } }
      ],
      loopSteps: [
        {
          line: 15,
          delay: 300,
          run: (s, log) => {
            s.traffic = { red: 0, yellow: 0, green: 1 };
            s.vars = { state: "GREEN", D11_RED: 0, D10_YEL: 0, D9_GRN: 1 };
            log("STATE: GREEN (GO)");
          }
        },
        { line: 17, delay: 900, run: () => {} },
        {
          line: 21,
          delay: 300,
          run: (s, log) => {
            s.traffic = { red: 0, yellow: 1, green: 0 };
            s.vars = { state: "YELLOW", D11_RED: 0, D10_YEL: 1, D9_GRN: 0 };
            log("STATE: YELLOW (CAUTION)");
          }
        },
        { line: 23, delay: 600, run: () => {} },
        {
          line: 27,
          delay: 300,
          run: (s, log) => {
            s.traffic = { red: 1, yellow: 0, green: 0 };
            s.vars = { state: "RED", D11_RED: 1, D10_YEL: 0, D9_GRN: 0 };
            log("STATE: RED (STOP)");
          }
        },
        { line: 29, delay: 900, run: () => {} }
      ],
      circuitLab: {
        name: "Exp 3: Traffic Light Controller",
        boardId: "arduino_uno",
        boardPos: { x: 120, y: 70 },
        components: [
          { id: "c1", type: "led", x: 520, y: 80, props: { color: "#ef4444", brightness: 0 } },
          { id: "c2", type: "led", x: 520, y: 220, props: { color: "#eab308", brightness: 0 } },
          { id: "c3", type: "led", x: 520, y: 360, props: { color: "#22c55e", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:D11", to: "c1:an", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:cat", color: "#1e293b" },
          { id: "w3", from: "board:D10", to: "c2:an", color: "#eab308" },
          { id: "w4", from: "board:GND1", to: "c2:cat", color: "#1e293b" },
          { id: "w5", from: "board:D9", to: "c3:an", color: "#22c55e" },
          { id: "w6", from: "board:GND1", to: "c3:cat", color: "#1e293b" }
        ],
        code: `pinMode(11, OUTPUT);\npinMode(10, OUTPUT);\npinMode(9, OUTPUT);\n\nasync function loop() {\n  digitalWrite(11, LOW); digitalWrite(9, HIGH);\n  Serial.println("GREEN"); await delay(1200);\n  digitalWrite(9, LOW); digitalWrite(10, HIGH);\n  Serial.println("YELLOW"); await delay(600);\n  digitalWrite(10, LOW); digitalWrite(11, HIGH);\n  Serial.println("RED"); await delay(1200);\n}`
      }
    },

    {
      id: "exp-4",
      num: 4,
      title: "PWM LED Dimming",
      subtitle: "8-bit Duty Cycle Fade (0–255)",
      boardId: "arduino_uno",
      boardLabel: "Arduino Uno",
      pioEnv: "uno",
      pioBoard: "uno",
      concept: "PWM (analogWrite)",
      filename: "04_pwm_fade.ino",
      desc: "Vary LED perceived brightness smoothly using 8-bit Pulse Width Modulation (0 to 255) on PWM-capable Pin 9.",
      hwType: ["led"],
      code: `const int PWM_PIN = 9; // Must be ~PWM pin

void setup() {
  pinMode(PWM_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  for (int duty = 0; duty <= 255; duty += 51) {
    analogWrite(PWM_PIN, duty);
    Serial.print("Fade Up PWM: ");
    Serial.println(duty);
    delay(150);
  }
  for (int duty = 255; duty >= 0; duty -= 51) {
    analogWrite(PWM_PIN, duty);
    Serial.print("Fade Down PWM: ");
    Serial.println(duty);
    delay(150);
  }
}`,
      explanations: [
        { lines: [1, 1], title: "PWM-Capable Pin", text: "On Arduino Uno, only pins marked with ~ (3, 5, 6, 9, 10, 11) support hardware analogWrite()." },
        { lines: [9, 14], title: "Fade Up Loop", text: "Increments duty from 0 (0% ON) to 255 (100% ON) in steps of 51 (20% per step)." },
        { lines: [15, 20], title: "Fade Down Loop", text: "Decrements duty from 255 back to 0, smoothly dimming the LED." }
      ],
      debugHints: [
        { title: "LED snaps ON/OFF instead of fading", text: "You likely wired to a non-PWM pin (like D2, D4, D7, D8, D12, or D13 on Uno). Move to D9 or D10." },
        { title: "Value wraps around at 255", text: "analogWrite() takes an 8-bit value (0–255). Passing 256 wraps to 0!" }
      ],
      initState: () => ({
        leds: [{ label: "D9 (PWM)", color: "#38bdf8", level: 0 }],
        vars: { duty: 0, dutyPct: "0%" }
      }),
      setupSteps: [
        { line: 4, delay: 200, run: () => {} }
      ],
      loopSteps: [
        ...[0, 51, 102, 153, 204, 255].map((val) => ({
          line: 10,
          delay: 240,
          run: (s, log) => {
            s.leds[0].level = val / 255;
            s.vars.duty = val;
            s.vars.dutyPct = Math.round((val / 255) * 100) + "%";
            log(`Fade Up PWM: ${val} (${s.vars.dutyPct})`);
          }
        })),
        ...[204, 153, 102, 51, 0].map((val) => ({
          line: 16,
          delay: 240,
          run: (s, log) => {
            s.leds[0].level = val / 255;
            s.vars.duty = val;
            s.vars.dutyPct = Math.round((val / 255) * 100) + "%";
            log(`Fade Down PWM: ${val} (${s.vars.dutyPct})`);
          }
        }))
      ],
      circuitLab: {
        name: "Exp 4: PWM LED Dimming",
        boardId: "arduino_uno",
        boardPos: { x: 120, y: 70 },
        components: [{ id: "c1", type: "led", x: 520, y: 150, props: { color: "#38bdf8", brightness: 0 } }],
        wires: [
          { id: "w1", from: "board:D9", to: "c1:an", color: "#38bdf8" },
          { id: "w2", from: "board:GND1", to: "c1:cat", color: "#1e293b" }
        ],
        code: `pinMode(9, OUTPUT);\n\nasync function loop() {\n  for (let d = 0; d <= 255; d += 51) {\n    analogWrite(9, d);\n    Serial.println("PWM: " + d);\n    await delay(180);\n  }\n  for (let d = 255; d >= 0; d -= 51) {\n    analogWrite(9, d);\n    Serial.println("PWM: " + d);\n    await delay(180);\n  }\n}`
      }
    },

    {
      id: "exp-5",
      num: 5,
      title: "Potentiometer-Controlled Output",
      subtitle: "10-bit ADC analogRead -> PWM",
      boardId: "arduino_uno",
      boardLabel: "Arduino Uno",
      pioEnv: "uno",
      pioBoard: "uno",
      concept: "ADC + map()",
      filename: "05_pot_adc_pwm.ino",
      desc: "Sample an analog potentiometer on Pin A0 (0–1023), scale it with map() to 0–255, and drive a PWM LED on Pin 9.",
      hwType: ["pot", "led"],
      code: `const int POT_PIN = A0;
const int LED_PIN = 9;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int adcRaw = analogRead(POT_PIN);         // 0 - 1023
  int pwmVal = map(adcRaw, 0, 1023, 0, 255); // 0 - 255
  analogWrite(LED_PIN, pwmVal);

  Serial.print("ADC: ");
  Serial.print(adcRaw);
  Serial.print(" -> PWM: ");
  Serial.println(pwmVal);
  delay(200);
}`,
      explanations: [
        { lines: [1, 2], title: "ADC & PWM Pins", text: "A0 connects to the potentiometer wiper (middle pin); D9 drives the LED." },
        { lines: [10, 10], title: "10-bit ADC Sampling", text: "analogRead(A0) converts 0V–5V into an integer from 0 to 1023 (2^10 - 1)." },
        { lines: [11, 12], title: "Scaling with map()", text: "Rescales 0–1023 down to 0–255 so it fits 8-bit analogWrite()." },
        { lines: [14, 18], title: "Telemetry Output", text: "Streams raw ADC and mapped PWM values to Serial Monitor every 200 ms." }
      ],
      debugHints: [
        { title: "ADC stuck at 0 or 1023", text: "Make sure the outer two pins of the potentiometer go to 5V and GND, and ONLY the center wiper pin goes to A0." },
        { title: "ESP32 ADC difference", text: "On ESP32, the ADC is 12-bit (0–4095) instead of 10-bit (0–1023), so map(raw, 0, 4095, 0, 255) is required." }
      ],
      initState: () => ({
        pot: 512,
        leds: [{ label: "D9 (PWM)", color: "#eab308", level: 0.5 }],
        vars: { A0_raw: 512, pwmVal: 127, volts: "2.50V" }
      }),
      setupSteps: [
        { line: 5, delay: 200, run: () => {} }
      ],
      loopSteps: [
        {
          line: 10,
          delay: 200,
          run: (s) => {
            s.vars.A0_raw = s.pot;
            s.vars.volts = ((s.pot / 1023) * 5).toFixed(2) + "V";
          }
        },
        {
          line: 11,
          delay: 200,
          run: (s) => {
            s.vars.pwmVal = Math.round((s.pot / 1023) * 255);
          }
        },
        {
          line: 12,
          delay: 200,
          run: (s) => {
            s.leds[0].level = s.vars.pwmVal / 255;
          }
        },
        {
          line: 17,
          delay: 250,
          run: (s, log) => {
            log(`ADC: ${s.vars.A0_raw} (${s.vars.volts}) -> PWM: ${s.vars.pwmVal}`);
          }
        }
      ],
      circuitLab: {
        name: "Exp 5: Potentiometer ADC -> PWM",
        boardId: "arduino_uno",
        boardPos: { x: 120, y: 70 },
        components: [
          { id: "c1", type: "pot", x: 520, y: 110, props: { value: 50 } },
          { id: "c2", type: "led", x: 520, y: 270, props: { color: "#eab308", brightness: 0.5 } }
        ],
        wires: [
          { id: "w1", from: "board:5V", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:A0", to: "c1:sig", color: "#eab308" },
          { id: "w4", from: "board:D9", to: "c2:an", color: "#22c55e" },
          { id: "w5", from: "board:GND1", to: "c2:cat", color: "#1e293b" }
        ],
        code: `pinMode(9, OUTPUT);\n\nasync function loop() {\n  const raw = analogRead(0);\n  const pwm = Math.round((raw / 1023) * 255);\n  analogWrite(9, pwm);\n  Serial.println("ADC: " + raw + " -> PWM: " + pwm);\n  await delay(200);\n}`
      }
    },

    {
      id: "exp-6",
      num: 6,
      title: "Temperature Sensor Monitoring",
      subtitle: "DHT22 & Threshold Alert",
      boardId: "esp32",
      boardLabel: "ESP32 DevKit",
      pioEnv: "esp32dev",
      pioBoard: "esp32dev",
      concept: "1-Wire Sensor & Threshold",
      filename: "06_dht22_alert.ino",
      desc: "Read temperature and humidity from a DHT22 sensor on ESP32 GPIO4, and trigger an overheat alert LED on GPIO2 above 30.0°C.",
      hwType: ["dht22", "agarbatti", "led"],
      code: `#include <DHT.h>
#define DHTPIN 4
#define DHTTYPE DHT22
const int ALERT_LED = 2;

DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(115200);
  pinMode(ALERT_LED, OUTPUT);
  dht.begin();
}

void loop() {
  float temp = dht.readTemperature();
  float hum  = dht.readHumidity();

  Serial.print("Temp: "); Serial.print(temp);
  Serial.print(" C | Hum: "); Serial.print(hum); Serial.println("%");

  if (temp > 30.0) {
    digitalWrite(ALERT_LED, HIGH);
    Serial.println("ALERT: Over-temperature!");
  } else {
    digitalWrite(ALERT_LED, LOW);
  }
  delay(1000);
}`,
      explanations: [
        { lines: [1, 6], title: "DHT22 Library Setup", text: "Includes the DHT library, defines GPIO4 for single-wire data, and instantiates the DHT22 object." },
        { lines: [8, 12], title: "Boot Initialization", text: "Starts ESP32 Serial at 115200 baud, configures GPIO2 (onboard blue LED), and initializes DHT22." },
        { lines: [15, 19], title: "Sample & Log Telemetry", text: "Reads floating-point °C temperature and % relative humidity." },
        { lines: [21, 26], title: "Threshold Comparator", text: "Turns ON the Alert LED if temperature exceeds 30.0°C, otherwise keeps it OFF." }
      ],
      debugHints: [
        { title: "Sensor returns NaN (Not a Number)", text: "DHT22 requires a 4.7kΩ–10kΩ pull-up resistor on DATA, and needs at least 2 seconds between real hardware reads." },
        { title: "Garbled characters in Serial Monitor", text: "ESP32 uses 115200 baud here—make sure your Serial Monitor baud rate matches Serial.begin(115200)." }
      ],
      initState: () => ({
        temp: 25.5,
        humidity: 54,
        agarbattiLit: false,
        smoke: 140,
        leds: [{ label: "GPIO2 Alert", color: "#ef4444", level: 0 }],
        vars: { temp: "25.5 C", hum: "54%", ALERT_LED: "LOW" }
      }),
      setupSteps: [
        { line: 11, delay: 250, run: (_s, log) => { log("DHT22 initialized on GPIO4"); } }
      ],
      loopSteps: [
        {
          line: 15,
          delay: 250,
          run: (s) => {
            s.vars.temp = s.temp.toFixed(1) + " C";
            s.vars.hum = s.humidity + "%";
          }
        },
        {
          line: 19,
          delay: 220,
          run: (s, log) => {
            log(`Temp: ${s.temp.toFixed(1)} C | Hum: ${s.humidity}%`);
          }
        },
        {
          line: 21,
          delay: 260,
          run: (s, log, _d, code) => {
            const thresh = parseThreshold(code, 30.0);
            if (s.temp > thresh) {
              s.leds[0].level = 1;
              s.vars.ALERT_LED = "HIGH";
              log(`ALERT: Over-temperature (> ${thresh} C)!`);
            } else {
              s.leds[0].level = 0;
              s.vars.ALERT_LED = "LOW";
            }
          }
        },
        { line: 27, delay: 500, run: () => {} }
      ],
      circuitLab: {
        name: "Exp 6: DHT22 Temp Alert",
        boardId: "esp32",
        boardPos: { x: 120, y: 70 },
        components: [
          { id: "c1", type: "dht22", x: 520, y: 100, props: { temp: 25.5, humidity: 54 } },
          { id: "c2", type: "led", x: 520, y: 290, props: { color: "#ef4444", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D4", to: "c1:data", color: "#eab308" },
          { id: "w4", from: "board:D2", to: "c2:an", color: "#ef4444" },
          { id: "w5", from: "board:GND1", to: "c2:cat", color: "#1e293b" }
        ],
        code: `pinMode(2, OUTPUT);\n\nasync function loop() {\n  const { temp, humidity } = readDHT(4);\n  Serial.println("Temp: " + temp.toFixed(1) + "C | Hum: " + humidity + "%");\n  digitalWrite(2, temp > 30 ? HIGH : LOW);\n  await delay(800);\n}`
      }
    },

    {
      id: "exp-7",
      num: 7,
      title: "Ultrasonic Distance (HC-SR04)",
      subtitle: "Trigger Pulse & Echo Time-of-Flight",
      boardId: "arduino_uno",
      boardLabel: "Arduino Uno",
      pioEnv: "uno",
      pioBoard: "uno",
      concept: "Time-of-Flight Math",
      filename: "07_hcsr04_distance.ino",
      desc: "Send a 10 µs ultrasonic trigger pulse, measure the echo duration with pulseIn(), and compute distance using the speed of sound (0.034 cm/µs).",
      hwType: ["ultrasonic", "led"],
      code: `const int TRIG_PIN = 7;
const int ECHO_PIN = 8;
const int WARN_LED = 13;

void setup() {
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(WARN_LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH);
  float distCm = duration * 0.034 / 2.0;

  Serial.print("Echo: "); Serial.print(duration);
  Serial.print(" us -> Dist: "); Serial.print(distCm); Serial.println(" cm");

  digitalWrite(WARN_LED, distCm < 25.0 ? HIGH : LOW);
  delay(300);
}`,
      explanations: [
        { lines: [1, 3], title: "Sensor & Warning Pins", text: "TRIG on D7 sends the 40kHz burst; ECHO on D8 returns a HIGH pulse proportional to round-trip time." },
        { lines: [13, 17], title: "10 µs Trigger Pulse", text: "Clears TRIG LOW for 2 µs, pulses HIGH for 10 µs, then drops LOW to fire the ultrasonic chirp." },
        { lines: [19, 20], title: "Speed-of-Sound Math", text: "Sound travels ~0.034 cm/µs. Dividing by 2 converts round-trip time to one-way distance." },
        { lines: [25, 25], title: "Proximity Warning", text: "Lights the Warning LED when an object is closer than 25 cm." }
      ],
      debugHints: [
        { title: "Distance always reads 0 cm", text: "HC-SR04 requires a 5V VCC supply (not 3.3V) and a timeout parameter on pulseIn(ECHO, HIGH, 30000) prevents 1-second stalls if no echo returns." },
        { title: "Unstable readings on soft surfaces", text: "Fabric or angled walls deflect sound waves away from the receiver." }
      ],
      initState: () => ({
        distance: 42,
        leds: [{ label: "D13 Warn", color: "#f59e0b", level: 0 }],
        vars: { duration_us: 2471, distCm: "42.0 cm", WARN_LED: "LOW" }
      }),
      setupSteps: [
        { line: 9, delay: 200, run: (_s, log) => { log("HC-SR04 Ready (TRIG=D7, ECHO=D8)"); } }
      ],
      loopSteps: [
        { line: 15, delay: 200, run: () => {} },
        {
          line: 19,
          delay: 220,
          run: (s) => {
            s.vars.duration_us = Math.round((s.distance * 2) / 0.034);
          }
        },
        {
          line: 20,
          delay: 220,
          run: (s, log) => {
            const dist = (s.vars.duration_us * 0.034) / 2;
            s.vars.distCm = dist.toFixed(1) + " cm";
            log(`Echo: ${s.vars.duration_us} us -> Dist: ${s.vars.distCm}`);
          }
        },
        {
          line: 25,
          delay: 260,
          run: (s) => {
            const near = s.distance < 25;
            s.leds[0].level = near ? 1 : 0;
            s.vars.WARN_LED = near ? "HIGH" : "LOW";
          }
        }
      ],
      circuitLab: {
        name: "Exp 7: HC-SR04 Distance",
        boardId: "arduino_uno",
        boardPos: { x: 120, y: 70 },
        components: [
          { id: "c1", type: "ultrasonic", x: 520, y: 100, props: { distance: 42 } },
          { id: "c2", type: "led", x: 520, y: 290, props: { color: "#f59e0b", brightness: 0 } }
        ],
        wires: [
          { id: "w1", from: "board:5V", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D7", to: "c1:trig", color: "#38bdf8" },
          { id: "w4", from: "board:D8", to: "c1:echo", color: "#eab308" },
          { id: "w5", from: "board:D13", to: "c2:an", color: "#f59e0b" },
          { id: "w6", from: "board:GND1", to: "c2:cat", color: "#1e293b" }
        ],
        code: `pinMode(13, OUTPUT);\n\nasync function loop() {\n  const dist = readUltrasonic(7, 8);\n  Serial.println("Dist: " + dist.toFixed(1) + " cm");\n  digitalWrite(13, dist < 25 ? HIGH : LOW);\n  await delay(300);\n}`
      }
    },

    {
      id: "exp-8",
      num: 8,
      title: "Servo Motor Control",
      subtitle: "0°–180° Sweep via 50 Hz Pulse",
      boardId: "arduino_uno",
      boardLabel: "Arduino Uno",
      pioEnv: "uno",
      pioBoard: "uno",
      concept: "Servo PWM (50Hz)",
      filename: "08_servo_sweep.ino",
      desc: "Use the Servo library to command an SG90 micro-servo across 0° to 180° using 1.0 ms – 2.0 ms control pulses at 50 Hz.",
      hwType: ["servo"],
      code: `#include <Servo.h>

Servo myServo;
const int SERVO_PIN = 9;

void setup() {
  myServo.attach(SERVO_PIN);
  Serial.begin(9600);
}

void loop() {
  for (int angle = 0; angle <= 180; angle += 45) {
    myServo.write(angle);
    Serial.print("Servo Angle: ");
    Serial.println(angle);
    delay(400);
  }
  for (int angle = 135; angle >= 45; angle -= 45) {
    myServo.write(angle);
    Serial.print("Servo Angle: ");
    Serial.println(angle);
    delay(400);
  }
}`,
      explanations: [
        { lines: [1, 4], title: "Servo Object", text: "Includes <Servo.h> and creates a Servo instance attached to Pin 9." },
        { lines: [7, 8], title: "Attach Timer", text: "myServo.attach(9) configures a hardware timer to emit 50 Hz pulses (every 20 ms)." },
        { lines: [12, 17], title: "Forward Sweep (0° -> 180°)", text: "Steps the servo horn from 0° (1.0 ms pulse) to 180° (2.0 ms pulse) in 45° increments." },
        { lines: [18, 23], title: "Return Sweep", text: "Moves smoothly back toward 0° so the loop repeats seamlessly." }
      ],
      debugHints: [
        { title: "Arduino resets when servo moves", text: "Servos draw high stall current (500–800 mA). Power large servos from an external 5V supply with a shared GND." },
        { title: "PWM on Pins 9 & 10 stops working", text: "On Uno, Servo.h uses Timer1, which disables standard analogWrite() PWM on Pins 9 and 10." }
      ],
      initState: () => ({
        servoAngle: 0,
        vars: { angle: "0°", pulse_us: "1000 us" }
      }),
      setupSteps: [
        { line: 7, delay: 220, run: (_s, log) => { log("Servo attached to D9 (50 Hz)"); } }
      ],
      loopSteps: [
        ...[0, 45, 90, 135, 180].map((deg) => ({
          line: 13,
          delay: 360,
          run: (s, log) => {
            s.servoAngle = deg;
            s.vars.angle = deg + "°";
            s.vars.pulse_us = Math.round(1000 + (deg / 180) * 1000) + " us";
            log(`Servo Angle: ${deg}° (pulse ${s.vars.pulse_us})`);
          }
        })),
        ...[135, 90, 45].map((deg) => ({
          line: 19,
          delay: 360,
          run: (s, log) => {
            s.servoAngle = deg;
            s.vars.angle = deg + "°";
            s.vars.pulse_us = Math.round(1000 + (deg / 180) * 1000) + " us";
            log(`Servo Angle: ${deg}° (pulse ${s.vars.pulse_us})`);
          }
        }))
      ],
      circuitLab: {
        name: "Exp 8: Servo 0-180 Sweep",
        boardId: "arduino_uno",
        boardPos: { x: 120, y: 70 },
        components: [{ id: "c1", type: "servo", x: 520, y: 150, props: { angle: 90 } }],
        wires: [
          { id: "w1", from: "board:5V", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D9", to: "c1:sig", color: "#eab308" }
        ],
        code: `pinMode(9, OUTPUT);\n\nasync function loop() {\n  for (let a = 0; a <= 180; a += 45) {\n    servoWrite(9, a);\n    Serial.println("Angle: " + a);\n    await delay(400);\n  }\n}`
      }
    },

    {
      id: "exp-9",
      num: 9,
      title: "I2C Display Interface",
      subtitle: "Wire.h + SSD1306 OLED Output",
      boardId: "esp32",
      boardLabel: "ESP32 DevKit",
      pioEnv: "esp32dev",
      pioBoard: "esp32dev",
      concept: "I2C Bus (0x3C)",
      filename: "09_i2c_oled.ino",
      desc: "Communicate over the 2-wire I2C bus (SDA=GPIO21, SCL=GPIO22) at address 0x3C to render live telemetry on an OLED 128×64 display.",
      hwType: ["oled"],
      code: `#include <Wire.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 oled(128, 64, &Wire, -1);
int packetCount = 0;

void setup() {
  Serial.begin(115200);
  Wire.begin(); // SDA=21, SCL=22
  oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  oled.clearDisplay();
}

void loop() {
  packetCount++;
  oled.clearDisplay();
  oled.setCursor(0, 0);
  oled.println("CircuitLab I2C");
  oled.print("Addr: 0x3C | #"); oled.println(packetCount);
  oled.print("Uptime: "); oled.print(millis() / 1000); oled.println("s");
  oled.display();

  Serial.print("OLED Frame #"); Serial.println(packetCount);
  delay(800);
}`,
      explanations: [
        { lines: [1, 4], title: "I2C & Display Driver", text: "Wire.h handles the 2-wire I2C protocol; Adafruit_SSD1306 renders text & graphics to the 128×64 buffer." },
        { lines: [9, 10], title: "Bus & Address 0x3C", text: "Wire.begin() starts I2C on ESP32 GPIO21 (SDA) & GPIO22 (SCL), addressing the OLED at 0x3C." },
        { lines: [16, 21], title: "Framebuffer & display()", text: "Drawing commands write to RAM first; oled.display() pushes the buffer over I2C to light the pixels." }
      ],
      debugHints: [
        { title: "Screen stays completely black", text: "Verify the I2C address (some modules use 0x3D instead of 0x3C) and make sure SDA/SCL aren't swapped." },
        { title: "Forgot oled.display()", text: "Without calling display(), text only sits in the microcontroller's RAM buffer and never reaches the OLED." }
      ],
      initState: () => ({
        oledLines: ["CircuitLab OLED", "Waiting for I2C...", ""],
        vars: { i2cAddr: "0x3C", packetCount: 0, uptime_s: 0 }
      }),
      setupSteps: [
        { line: 9, delay: 220, run: (_s, log) => { log("Wire.begin() -> SDA=21, SCL=22"); } },
        {
          line: 10,
          delay: 240,
          run: (s, log) => {
            s.oledLines = ["OLED 0x3C Ready", "Buffer cleared", ""];
            log("SSD1306 OLED initialized at 0x3C");
          }
        }
      ],
      loopSteps: [
        {
          line: 15,
          delay: 200,
          run: (s) => {
            s.vars.packetCount += 1;
            s.vars.uptime_s += 1;
          }
        },
        {
          line: 21,
          delay: 300,
          run: (s, log) => {
            s.oledLines = [
              "CircuitLab I2C",
              `Addr: 0x3C | #${s.vars.packetCount}`,
              `Uptime: ${s.vars.uptime_s}s`
            ];
            log(`OLED Frame #${s.vars.packetCount} pushed`);
          }
        },
        { line: 24, delay: 550, run: () => {} }
      ],
      circuitLab: {
        name: "Exp 9: I2C OLED Display",
        boardId: "esp32",
        boardPos: { x: 120, y: 70 },
        components: [{ id: "c1", type: "oled", x: 520, y: 150, props: { lines: ["CircuitLab I2C", "Addr: 0x3C", "Ready"] } }],
        wires: [
          { id: "w1", from: "board:3V3", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "board:D22", to: "c1:scl", color: "#38bdf8" },
          { id: "w4", from: "board:D21", to: "c1:sda", color: "#a855f7" }
        ],
        code: `let count = 0;\n\nasync function loop() {\n  count++;\n  oledPrint("CircuitLab I2C", "Addr: 0x3C | #" + count, "Active");\n  Serial.println("Frame #" + count);\n  await delay(800);\n}`
      }
    },

    {
      id: "exp-10",
      num: 10,
      title: "UART Communication",
      subtitle: "Serial Command Parser ('1', '0', 'S')",
      boardId: "arduino_uno",
      boardLabel: "Arduino Uno",
      pioEnv: "uno",
      pioBoard: "uno",
      concept: "UART RX/TX Protocol",
      filename: "10_uart_parser.ino",
      desc: "Listen for incoming UART bytes over USB Serial and parse single-character commands: '1' (LED ON), '0' (LED OFF), and 'S' (Status).",
      hwType: ["led", "uart_quick"],
      code: `const int LED_PIN = 13;
bool ledOn = false;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
  Serial.println("UART Ready: Send '1' (ON), '0' (OFF), 'S' (Status)");
}

void loop() {
  if (Serial.available() > 0) {
    char cmd = Serial.read();
    if (cmd == '1') {
      ledOn = true;
      digitalWrite(LED_PIN, HIGH);
      Serial.println("ACK: LED turned ON");
    } else if (cmd == '0') {
      ledOn = false;
      digitalWrite(LED_PIN, LOW);
      Serial.println("ACK: LED turned OFF");
    } else if (cmd == 'S' || cmd == 's') {
      Serial.print("STATUS: LED is ");
      Serial.println(ledOn ? "ON" : "OFF");
    }
  }
  delay(50);
}`,
      explanations: [
        { lines: [1, 2], title: "State Tracking", text: "Tracks LED state in a boolean variable ledOn so the 'S' command can report it." },
        { lines: [11, 12], title: "Non-Blocking UART Check", text: "Serial.available() > 0 checks if at least 1 byte is waiting in the 64-byte hardware RX ring buffer." },
        { lines: [13, 24], title: "Command Dispatcher", text: "Parses '1' to turn ON, '0' to turn OFF, and 'S'/'s' to print the current status." }
      ],
      debugHints: [
        { title: "Extra newline character triggers else branch", text: "Serial Monitors often append '\\n' or '\\r'. Ignore whitespace characters (cmd == '\\n' || cmd == '\\r') in production parsers." },
        { title: "Baud rate mismatch", text: "Both transmitter and receiver must agree on baud rate (9600 bps) and framing (8N1)." }
      ],
      initState: () => ({
        leds: [{ label: "D13", color: "#22c55e", level: 0 }],
        uartQueue: [],
        ledOn: false,
        vars: { available: 0, cmd: "-", ledOn: "false" }
      }),
      setupSteps: [
        { line: 7, delay: 220, run: (_s, log) => { log("UART Ready: Send '1' (ON), '0' (OFF), 'S' (Status)"); } }
      ],
      loopSteps: [
        {
          line: 11,
          delay: 180,
          run: (s) => {
            s.vars.available = s.uartQueue.length;
          }
        },
        {
          line: 12,
          delay: 220,
          run: (s, log) => {
            if (s.uartQueue.length === 0) return;
            const ch = s.uartQueue.shift();
            s.vars.available = s.uartQueue.length;
            s.vars.cmd = `'${ch}'`;
            if (ch === "1") {
              s.ledOn = true;
              s.leds[0].level = 1;
              s.vars.ledOn = "true";
              log("ACK: LED turned ON");
            } else if (ch === "0") {
              s.ledOn = false;
              s.leds[0].level = 0;
              s.vars.ledOn = "false";
              log("ACK: LED turned OFF");
            } else if (ch === "S" || ch === "s") {
              log(`STATUS: LED is ${s.ledOn ? "ON" : "OFF"}`);
            } else {
              log(`WARN: Unknown command '${ch}' (try 1, 0, S)`);
            }
          }
        }
      ],
      circuitLab: {
        name: "Exp 10: UART Command Parser",
        boardId: "arduino_uno",
        boardPos: { x: 120, y: 70 },
        components: [{ id: "c1", type: "led", x: 520, y: 150, props: { color: "#22c55e", brightness: 0 } }],
        wires: [
          { id: "w1", from: "board:D13", to: "c1:an", color: "#22c55e" },
          { id: "w2", from: "board:GND1", to: "c1:cat", color: "#1e293b" }
        ],
        code: `pinMode(13, OUTPUT);\nlet on = false;\n\nasync function loop() {\n  on = !on;\n  digitalWrite(13, on ? HIGH : LOW);\n  Serial.println("STATUS: LED is " + (on ? "ON" : "OFF"));\n  await delay(700);\n}`
      }
    },

    {
      id: "exp-11",
      num: 11,
      title: "Agarbatti Smoke Detector",
      subtitle: "MQ-2 ADC Threshold & Buzzer Alert",
      boardId: "esp32",
      boardLabel: "ESP32 DevKit",
      pioEnv: "esp32dev",
      pioBoard: "esp32dev",
      concept: "Chemiresistive ADC + Hysteresis",
      filename: "11_agarbatti_smoke.ino",
      desc: "Simulate an Agarbatti (incense stick) smoke plume above an MQ-2 sensor on ESP32 GPIO34 (via resistor divider), logging analog values and sounding a piezo alarm above threshold.",
      hwType: ["agarbatti", "led"],
      code: `const int MQ2_AO = 34;
const int LED_PIN = 2;
const int BUZ_PIN = 26;
const int SMOKE_THRESH = 420;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUZ_PIN, OUTPUT);
  Serial.begin(115200);
}

void loop() {
  int smokeLevel = analogRead(MQ2_AO);
  Serial.print("MQ-2 Smoke: ");
  Serial.println(smokeLevel);

  if (smokeLevel >= SMOKE_THRESH) {
    digitalWrite(LED_PIN, HIGH);
    tone(BUZ_PIN, 1480, 180);
    Serial.println("ALERT: Agarbatti smoke detected!");
  } else {
    digitalWrite(LED_PIN, LOW);
    noTone(BUZ_PIN);
  }
  delay(350);
}`,
      explanations: [
        { lines: [1, 4], title: "Safe ADC1 Pin Selection", text: "GPIO34 is on ESP32 ADC1 (unaffected by Wi-Fi) and connects to the MQ-2 1kΩ/2kΩ voltage divider." },
        { lines: [12, 14], title: "Sample Gas/Smoke Signal", text: "Reads the divided chemiresistive voltage corresponding to relative smoke concentration." },
        { lines: [16, 20], title: "Alarm Threshold & Output", text: "When signal exceeds SMOKE_THRESH (420 demo threshold), drives Alert LED and 1480 Hz buzzer." }
      ],
      debugHints: [
        { title: "Reading stays high continuously", text: "Extinguish the virtual Agarbatti or drop the smoke slider below 420, and verify common GND between MQ-2, divider, and ESP32." },
        { title: "ADC always reads 0 during Wi-Fi", text: "You wired to an ADC2 pin (GPIO0/2/4/12-15/25-27). Always use ADC1 (GPIO32-GPIO39) on ESP32." }
      ],
      initState: () => ({
        agarbattiLit: false,
        smoke: 140,
        leds: [{ label: "GPIO2 Alarm", color: "#ef4444", level: 0 }],
        vars: { GPIO34_smoke: 140, agarbatti: "OFF", alarm: "IDLE" }
      }),
      setupSteps: [
        { line: 8, delay: 250, run: (_s, log) => { log("MQ-2 & Agarbatti smoke monitor initialized (115200 baud)"); } }
      ],
      loopSteps: [
        {
          line: 12,
          delay: 240,
          run: (s) => {
            const val = s.agarbattiLit ? Math.max(s.smoke || 780, 780) : (s.smoke || 140);
            s.vars.GPIO34_smoke = val;
            s.vars.agarbatti = s.agarbattiLit ? "LIT" : "OFF";
          }
        },
        {
          line: 14,
          delay: 220,
          run: (s, log) => {
            log(`MQ-2 Smoke: ${s.vars.GPIO34_smoke} (Agarbatti: ${s.vars.agarbatti})`);
          }
        },
        {
          line: 16,
          delay: 280,
          run: (s, log, _d, code) => {
            const thresh = parseThreshold(code, 420);
            if (s.vars.GPIO34_smoke >= thresh) {
              s.leds[0].level = 1;
              s.vars.alarm = "BEEPING (1480Hz)";
              log(`ALERT: Agarbatti smoke detected (>= ${thresh})!`);
            } else {
              s.leds[0].level = 0;
              s.vars.alarm = "IDLE";
            }
          }
        }
      ],
      circuitLab: {
        name: "Exp 11: Agarbatti Smoke Detector",
        boardId: "esp32",
        boardPos: { x: 120, y: 70 },
        components: [
          { id: "c1", type: "mq2", x: 350, y: 120, props: { ppm: 140, agarbatti: false } },
          { id: "c2", type: "agarbatti", x: 350, y: 290, props: { lit: false, smokePpm: 820 } },
          { id: "c3", type: "resistor", x: 475, y: 260, props: { ohms: 1000 } },
          { id: "c4", type: "resistor", x: 475, y: 390, props: { ohms: 2000 } },
          { id: "c5", type: "buzzer", x: 590, y: 260, props: { active: false, freq: 1480 } }
        ],
        wires: [
          { id: "w1", from: "board:VIN", to: "c1:vcc", color: "#ef4444" },
          { id: "w2", from: "board:GND1", to: "c1:gnd", color: "#1e293b" },
          { id: "w3", from: "c1:ao", to: "c3:p1", color: "#eab308" },
          { id: "w4", from: "c3:p2", to: "board:D34", color: "#eab308" },
          { id: "w5", from: "board:D34", to: "c4:p1", color: "#eab308" },
          { id: "w6", from: "c4:p2", to: "board:GND2", color: "#1e293b" },
          { id: "w7", from: "board:D26", to: "c5:pos", color: "#0284c7" },
          { id: "w8", from: "board:GND2", to: "c5:neg", color: "#1e293b" }
        ],
        code: `pinMode(26, OUTPUT);\n\nasync function loop() {\n  const sig = readGas(34);\n  Serial.println("Smoke signal: " + sig);\n  if (sig >= 420) {\n    tone(26, 1480, 180);\n  } else {\n    noTone(26);\n  }\n  await delay(350);\n}`
      }
    }
  ];

  /* Helpers to read simple user-edited parameters from C++ code */
  function parseNthDelay(code, index, fallback) {
    const matches = [...String(code || "").matchAll(/delay\s*\(\s*(\d+)\s*\)/g)];
    if (matches[index]) {
      const val = parseInt(matches[index][1], 10);
      if (!Number.isNaN(val) && val >= 20 && val <= 10000) return val;
    }
    return fallback;
  }

  function parseThreshold(code, fallback) {
    const m = String(code || "").match(/temp\s*>\s*(\d+(?:\.\d+)?)/);
    if (m) {
      const val = parseFloat(m[1]);
      if (!Number.isNaN(val)) return val;
    }
    return fallback;
  }

  /* State */
  let activeExpIndex = 0;
  let editMode = false;
  let customCodes = {};
  let simState = null;
  let simRunning = false;
  let simTimer = null;
  let setupDone = false;
  let stepCursor = 0;
  let loopCount = 0;
  let activeLine = null;
  let serialLines = [];

  /* DOM Refs */
  const elExpList = document.getElementById("exp-list");
  const elProgressChip = document.getElementById("lab-progress-chip");
  const elBoardBadge = document.getElementById("exp-board-badge");
  const elConceptBadge = document.getElementById("exp-concept-badge");
  const elDoneBadge = document.getElementById("exp-done-badge");
  const elTitle = document.getElementById("exp-title");
  const elDesc = document.getElementById("exp-desc");
  const elCodeFilename = document.getElementById("code-filename");
  const elSimStatus = document.getElementById("sim-status-label");
  const elCodeLines = document.getElementById("code-lines");
  const elCodeEditor = document.getElementById("code-editor");
  const elBtnToggleEdit = document.getElementById("btn-toggle-edit");
  const elBtnRestoreCode = document.getElementById("btn-restore-code");
  const elBtnRun = document.getElementById("btn-run");
  const elBtnStep = document.getElementById("btn-step");
  const elBtnStop = document.getElementById("btn-stop");
  const elBtnReset = document.getElementById("btn-reset");
  const elBtnOpen3D = document.getElementById("btn-open-3d");
  const elBtnMarkDone = document.getElementById("btn-mark-done");
  const elBtnExportIno = document.getElementById("btn-export-ino");
  const elBtnExportPio = document.getElementById("btn-export-pio");
  const elHwDevices = document.getElementById("hw-devices");
  const elHwCycle = document.getElementById("hw-cycle-badge");
  const elVarWatch = document.getElementById("var-watch");
  const elSerialOutput = document.getElementById("serial-output");
  const elSerialInput = document.getElementById("serial-input");
  const elBtnSendSerial = document.getElementById("btn-send-serial");
  const elBtnClearSerial = document.getElementById("btn-clear-serial");
  const elExplainList = document.getElementById("explain-list");
  const elDebugList = document.getElementById("debug-list");

  function getExp() {
    return EXPERIMENTS[activeExpIndex];
  }

  function getCurrentCode() {
    const exp = getExp();
    return customCodes[exp.id] !== undefined ? customCodes[exp.id] : exp.code;
  }

  function appendSerial(msg) {
    const ts = new Date().toLocaleTimeString([], { hour12: false, minute: "2-digit", second: "2-digit" });
    serialLines.push(`[${ts}] ${msg}`);
    if (serialLines.length > 80) serialLines.shift();
    elSerialOutput.textContent = serialLines.join("\n");
    elSerialOutput.scrollTop = elSerialOutput.scrollHeight;
  }

  function renderSidebar() {
    const stats = CircuitPlatform.getStats();
    elProgressChip.textContent = `${stats.experiments.done} / ${stats.experiments.total} Completed`;

    elExpList.innerHTML = EXPERIMENTS.map((exp, idx) => {
      const done = CircuitPlatform.isComplete("experiments", exp.id);
      const isActive = idx === activeExpIndex;
      return `
        <button type="button" class="exp-item${isActive ? " active" : ""}${done ? " done" : ""}" data-idx="${idx}">
          <span class="exp-num">${done ? "✓" : exp.num}</span>
          <div class="exp-meta">
            <div class="exp-title">${exp.title}</div>
            <div class="exp-sub">${exp.subtitle}</div>
          </div>
        </button>
      `;
    }).join("");

    elExpList.querySelectorAll(".exp-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectExperiment(parseInt(btn.dataset.idx, 10));
      });
    });
  }

  function renderCodeView() {
    const code = getCurrentCode();
    const lines = code.split("\n");

    if (editMode) {
      elCodeLines.style.display = "none";
      elCodeEditor.style.display = "block";
      elCodeEditor.value = code;
      elBtnToggleEdit.textContent = "👁 View Highlighted";
      elBtnRestoreCode.style.display = customCodes[getExp().id] !== undefined ? "inline-flex" : "none";
    } else {
      elCodeEditor.style.display = "none";
      elCodeLines.style.display = "block";
      elBtnToggleEdit.textContent = "✏️ Edit Code";
      elBtnRestoreCode.style.display = customCodes[getExp().id] !== undefined ? "inline-flex" : "none";

      elCodeLines.innerHTML = lines
        .map((line, i) => {
          const ln = i + 1;
          const highlighted = CircuitPlatform.highlightCpp(line || " ");
          const isStep = activeLine === ln;
          return `<div class="code-line${isStep ? " active-step" : ""}" data-ln="${ln}"><span class="code-ln">${ln}</span><span class="code-text">${highlighted}</span></div>`;
        })
        .join("");

      if (activeLine) {
        const activeEl = elCodeLines.querySelector(`.code-line[data-ln="${activeLine}"]`);
        if (activeEl) activeEl.scrollIntoView({ block: "nearest" });
      }
    }
  }

  function renderExplanations() {
    const exp = getExp();
    elExplainList.innerHTML = exp.explanations
      .map((ex) => {
        const isHit = activeLine && activeLine >= ex.lines[0] && activeLine <= ex.lines[1];
        const rangeLabel = ex.lines[0] === ex.lines[1] ? `Line ${ex.lines[0]}` : `Lines ${ex.lines[0]}–${ex.lines[1]}`;
        return `
          <div class="explain-item${isHit ? " active" : ""}">
            <span class="explain-lines-tag">${rangeLabel}</span>
            <div style="font-weight:700;margin-bottom:2px;">${ex.title}</div>
            <div style="color:var(--text-muted);">${ex.text}</div>
          </div>
        `;
      })
      .join("");
  }

  function renderDebugHints() {
    const exp = getExp();
    elDebugList.innerHTML = exp.debugHints
      .map(
        (h) => `
        <div class="debug-item">
          <div style="font-weight:700;margin-bottom:3px;">⚠ ${h.title}</div>
          <div style="color:var(--text-muted);">${h.text}</div>
        </div>
      `
      )
      .join("");
  }

  function renderVarWatch() {
    if (!simState || !simState.vars) {
      elVarWatch.innerHTML = "";
      return;
    }
    elVarWatch.innerHTML = Object.entries(simState.vars)
      .map(([k, v]) => `<div class="var-pill">${k}: <span>${v}</span></div>`)
      .join("");
    elHwCycle.textContent = `Loop: ${loopCount}`;
  }

  function makeLedStyle(color, level) {
    if (!level || level <= 0) {
      return `background: #334155; box-shadow: none;`;
    }
    const alpha = Math.max(0.25, Math.min(1, level));
    const glow = Math.round(alpha * 18);
    return `background: ${color}; opacity: ${0.35 + alpha * 0.65}; box-shadow: 0 0 ${glow}px ${color}, 0 0 ${Math.round(glow / 2)}px #ffffff;`;
  }

  function renderHardwarePanel() {
    const exp = getExp();
    const s = simState;
    const parts = [];

    if (s.leds) {
      s.leds.forEach((led) => {
        const pct = Math.round((led.level || 0) * 100);
        parts.push(`
          <div class="v-led-box">
            <div class="v-led-bulb" style="${makeLedStyle(led.color, led.level)}"></div>
            <div class="v-led-label">${led.label}</div>
            <div style="font-size:10.5px;color:var(--text-muted);">${pct > 0 ? pct + "%" : "OFF"}</div>
          </div>
        `);
      });
    }

    if (s.traffic) {
      parts.push(`
        <div class="v-traffic-housing" aria-label="Traffic Light">
          <div class="v-led-bulb" title="Red (D11)" style="${makeLedStyle("#ef4444", s.traffic.red)}"></div>
          <div class="v-led-bulb" title="Yellow (D10)" style="${makeLedStyle("#eab308", s.traffic.yellow)}"></div>
          <div class="v-led-bulb" title="Green (D9)" style="${makeLedStyle("#22c55e", s.traffic.green)}"></div>
        </div>
      `);
    }

    if (exp.hwType.includes("button")) {
      parts.push(`
        <button type="button" class="v-btn-hw${s.buttonPressed ? " pressed" : ""}" id="hw-btn-toggle">
          <span>${s.buttonPressed ? "🔘 PRESSED (LOW)" : "⚪ RELEASED (HIGH)"}</span>
          <span style="font-size:11px;color:var(--text-muted);">Click to toggle D2</span>
        </button>
      `);
    }

    if (exp.hwType.includes("pot")) {
      parts.push(`
        <div class="v-slider-group">
          <div class="v-slider-head"><span>🎛️ Potentiometer (A0)</span><span>${s.pot} / 1023</span></div>
          <input type="range" id="hw-pot-slider" min="0" max="1023" value="${s.pot}" />
        </div>
      `);
    }

    if (exp.hwType.includes("dht22")) {
      parts.push(`
        <div class="v-slider-group">
          <div class="v-slider-head"><span>🌡️ Temperature</span><span>${s.temp.toFixed(1)} °C</span></div>
          <input type="range" id="hw-temp-slider" min="10" max="50" step="0.5" value="${s.temp}" />
          <div class="v-slider-head" style="margin-top:4px;"><span>💧 Humidity</span><span>${s.humidity}%</span></div>
          <input type="range" id="hw-hum-slider" min="20" max="95" step="1" value="${s.humidity}" />
        </div>
      `);
    }

    if (exp.hwType.includes("agarbatti")) {
      const lit = Boolean(s.agarbattiLit);
      const smokeVal = lit ? Math.max(s.smoke || 780, 780) : (s.smoke ?? 140);
      parts.push(`
        <div class="v-slider-group" style="display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span style="font-size:12px;font-weight:700;">🪔 Agarbatti (Incense Stick)</span>
            <button type="button" id="hw-agarbatti-toggle" class="btn btn-sm ${lit ? "btn-red" : "btn-primary"}">${lit ? "💨 Extinguish Agarbatti" : "🪔 Light Agarbatti"}</button>
          </div>
          <div class="v-slider-head"><span>Smoke Density (MQ-2)</span><span>${smokeVal} demo</span></div>
          <input type="range" id="hw-smoke-slider" min="80" max="1000" step="10" value="${smokeVal}" />
        </div>
      `);
    }

    if (exp.hwType.includes("ultrasonic")) {
      parts.push(`
        <div class="v-slider-group">
          <div class="v-slider-head"><span>📡 Target Distance</span><span>${s.distance} cm</span></div>
          <input type="range" id="hw-dist-slider" min="2" max="200" step="1" value="${s.distance}" />
        </div>
      `);
    }

    if (exp.hwType.includes("servo")) {
      const deg = s.servoAngle || 0;
      const rad = ((180 - deg) * Math.PI) / 180;
      const x2 = 60 + Math.cos(rad) * 42;
      const y2 = 62 - Math.sin(rad) * 42;
      parts.push(`
        <div class="v-servo-box">
          <svg width="120" height="72" viewBox="0 0 120 72" aria-label="Servo angle gauge">
            <path d="M 14 62 A 46 46 0 0 1 106 62" fill="none" stroke="var(--border-strong)" stroke-width="6" stroke-linecap="round" />
            <line x1="60" y1="62" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--accent-teal)" stroke-width="4" stroke-linecap="round" />
            <circle cx="60" cy="62" r="5" fill="var(--text-main)" />
          </svg>
          <div>
            <div style="font-size:11.5px;color:var(--text-muted);font-weight:700;">SG90 Servo (D9)</div>
            <div style="font-size:20px;font-weight:800;font-family:var(--font-mono);">${deg}°</div>
          </div>
        </div>
      `);
    }

    if (exp.hwType.includes("oled")) {
      const lines = s.oledLines || ["", "", ""];
      parts.push(`
        <div class="v-oled" aria-label="OLED 128x64 Preview">
          ${lines.map((l) => `<div class="v-oled-line">${l || "&nbsp;"}</div>`).join("")}
        </div>
      `);
    }

    if (exp.hwType.includes("uart_quick")) {
      parts.push(`
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          <span style="font-size:12px;font-weight:700;color:var(--text-muted);">Quick UART:</span>
          <button type="button" class="btn btn-secondary btn-sm hw-uart-quick" data-cmd="1">Send '1' (ON)</button>
          <button type="button" class="btn btn-secondary btn-sm hw-uart-quick" data-cmd="0">Send '0' (OFF)</button>
          <button type="button" class="btn btn-secondary btn-sm hw-uart-quick" data-cmd="S">Send 'S' (Status)</button>
        </div>
      `);
    }

    elHwDevices.innerHTML = parts.join("");

    // Bind interactive hardware controls
    const btnToggle = document.getElementById("hw-btn-toggle");
    if (btnToggle) {
      btnToggle.addEventListener("click", () => {
        simState.buttonPressed = !simState.buttonPressed;
        simState.vars.D2 = simState.buttonPressed ? "LOW" : "HIGH";
        renderHardwarePanel();
        renderVarWatch();
      });
    }

    const potSlider = document.getElementById("hw-pot-slider");
    if (potSlider) {
      potSlider.addEventListener("input", (e) => {
        simState.pot = parseInt(e.target.value, 10);
        renderHardwarePanel();
      });
    }

    const tempSlider = document.getElementById("hw-temp-slider");
    if (tempSlider) {
      tempSlider.addEventListener("input", (e) => {
        simState.temp = parseFloat(e.target.value);
        renderHardwarePanel();
      });
    }

    const humSlider = document.getElementById("hw-hum-slider");
    if (humSlider) {
      humSlider.addEventListener("input", (e) => {
        simState.humidity = parseInt(e.target.value, 10);
        renderHardwarePanel();
      });
    }

    const agarbattiBtn = document.getElementById("hw-agarbatti-toggle");
    if (agarbattiBtn) {
      agarbattiBtn.addEventListener("click", () => {
        simState.agarbattiLit = !simState.agarbattiLit;
        simState.smoke = simState.agarbattiLit ? 820 : 140;
        if (simState.agarbattiLit && simState.temp !== undefined) {
          simState.temp = Math.min(45, +(simState.temp + 2.5).toFixed(1));
        }
        renderHardwarePanel();
        renderVarWatch();
      });
    }

    const smokeSlider = document.getElementById("hw-smoke-slider");
    if (smokeSlider) {
      smokeSlider.addEventListener("input", (e) => {
        simState.smoke = parseInt(e.target.value, 10);
        simState.agarbattiLit = simState.smoke >= 450;
        renderHardwarePanel();
      });
    }

    const distSlider = document.getElementById("hw-dist-slider");
    if (distSlider) {
      distSlider.addEventListener("input", (e) => {
        simState.distance = parseInt(e.target.value, 10);
        renderHardwarePanel();
      });
    }

    elHwDevices.querySelectorAll(".hw-uart-quick").forEach((b) => {
      b.addEventListener("click", () => queueUartCommand(b.dataset.cmd));
    });
  }

  function queueUartCommand(raw) {
    const text = String(raw || "").trim();
    if (!text) return;
    if (!simState.uartQueue) simState.uartQueue = [];
    for (const ch of text) {
      simState.uartQueue.push(ch);
    }
    appendSerial(`TX >> '${text}'`);
    if (!simRunning) {
      // Immediately step through UART check if paused so user sees instant feedback
      executeOneStep();
      executeOneStep();
    }
  }

  function executeOneStep() {
    const exp = getExp();
    const code = getCurrentCode();
    let stepObj;

    if (!setupDone) {
      if (stepCursor < exp.setupSteps.length) {
        stepObj = exp.setupSteps[stepCursor];
        stepCursor++;
        if (stepCursor >= exp.setupSteps.length) {
          setupDone = true;
          stepCursor = 0;
        }
      } else {
        setupDone = true;
        stepCursor = 0;
      }
    }

    if (!stepObj) {
      if (stepCursor === 0) loopCount++;
      stepObj = exp.loopSteps[stepCursor];
      stepCursor = (stepCursor + 1) % exp.loopSteps.length;
    }

    activeLine = stepObj.line;
    const stepDelay = stepObj.getDelay ? stepObj.getDelay(code) : stepObj.delay;
    stepObj.run(simState, appendSerial, stepDelay, code);

    elSimStatus.textContent = `${simRunning ? "Running" : "Stepping"} · Line ${activeLine}`;
    renderCodeView();
    renderExplanations();
    renderHardwarePanel();
    renderVarWatch();

    return Math.min(1200, Math.max(120, stepDelay || 300));
  }

  function runLoop() {
    if (!simRunning) return;
    const waitMs = executeOneStep();
    simTimer = setTimeout(runLoop, waitMs);
  }

  function startSimulation() {
    if (simRunning) return;
    if (editMode) {
      customCodes[getExp().id] = elCodeEditor.value;
      editMode = false;
    }
    simRunning = true;
    elBtnRun.disabled = true;
    elBtnStop.disabled = false;
    elSimStatus.textContent = "Running Simulation...";
    runLoop();
  }

  function stopSimulation() {
    simRunning = false;
    if (simTimer) {
      clearTimeout(simTimer);
      simTimer = null;
    }
    elBtnRun.disabled = false;
    elBtnStop.disabled = true;
    elSimStatus.textContent = activeLine ? `Paused at Line ${activeLine}` : "Stopped";
  }

  function resetSimulation() {
    stopSimulation();
    const exp = getExp();
    simState = exp.initState();
    setupDone = false;
    stepCursor = 0;
    loopCount = 0;
    activeLine = null;
    serialLines = [];
    elSerialOutput.textContent = "";
    elSimStatus.textContent = "Idle · Ready to Run or Step";
    renderCodeView();
    renderExplanations();
    renderHardwarePanel();
    renderVarWatch();
  }

  function selectExperiment(idx) {
    stopSimulation();
    activeExpIndex = idx;
    editMode = false;
    const exp = getExp();

    elBoardBadge.textContent = exp.boardLabel;
    elConceptBadge.textContent = exp.concept;
    elTitle.textContent = `${exp.num}. ${exp.title}`;
    elDesc.textContent = exp.desc;
    elCodeFilename.textContent = exp.filename;

    const done = CircuitPlatform.isComplete("experiments", exp.id);
    elDoneBadge.style.display = done ? "inline-flex" : "none";
    elBtnMarkDone.textContent = done ? "✓ Completed" : "✓ Mark Experiment Completed";

    renderSidebar();
    renderDebugHints();
    resetSimulation();
  }

  function downloadFile(filename, content) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /* Event Bindings */
  elBtnRun.addEventListener("click", startSimulation);

  elBtnStep.addEventListener("click", () => {
    if (simRunning) stopSimulation();
    if (editMode) {
      customCodes[getExp().id] = elCodeEditor.value;
      editMode = false;
    }
    executeOneStep();
  });

  elBtnStop.addEventListener("click", stopSimulation);
  elBtnReset.addEventListener("click", resetSimulation);

  elBtnToggleEdit.addEventListener("click", () => {
    if (simRunning) stopSimulation();
    if (editMode) {
      customCodes[getExp().id] = elCodeEditor.value;
      editMode = false;
    } else {
      editMode = true;
    }
    renderCodeView();
  });

  elCodeEditor.addEventListener("input", () => {
    customCodes[getExp().id] = elCodeEditor.value;
    elBtnRestoreCode.style.display = "inline-flex";
  });

  elBtnRestoreCode.addEventListener("click", () => {
    delete customCodes[getExp().id];
    renderCodeView();
    CircuitPlatform.showToast("Default code restored.");
  });

  elBtnClearSerial.addEventListener("click", () => {
    serialLines = [];
    elSerialOutput.textContent = "";
  });

  elBtnSendSerial.addEventListener("click", () => {
    queueUartCommand(elSerialInput.value);
    elSerialInput.value = "";
  });

  elSerialInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      queueUartCommand(elSerialInput.value);
      elSerialInput.value = "";
    }
  });

  elBtnExportIno.addEventListener("click", () => {
    const exp = getExp();
    downloadFile(exp.filename, getCurrentCode());
    CircuitPlatform.showToast(`Downloaded ${exp.filename}`);
  });

  elBtnExportPio.addEventListener("click", () => {
    const exp = getExp();
    const code = getCurrentCode();
    const mainCpp = code.includes("<Arduino.h>") ? code : `#include <Arduino.h>\n\n${code}`;
    const framework = "arduino";
    const platform = exp.pioBoard === "esp32dev" ? "espressif32" : "atmelavr";
    const monitorSpeed = code.includes("115200") ? "115200" : "9600";
    const ini = `[env:${exp.pioEnv}]\nplatform = ${platform}\nboard = ${exp.pioBoard}\nframework = ${framework}\nmonitor_speed = ${monitorSpeed}\n`;

    downloadFile("main.cpp", mainCpp);
    setTimeout(() => downloadFile("platformio.ini", ini), 180);
    CircuitPlatform.showToast("Downloaded main.cpp + platformio.ini");
  });

  elBtnOpen3D.addEventListener("click", () => {
    const exp = getExp();
    CircuitPlatform.openInCircuitLab(exp.circuitLab);
  });

  elBtnMarkDone.addEventListener("click", () => {
    const exp = getExp();
    CircuitPlatform.markComplete("experiments", exp.id);
    elDoneBadge.style.display = "inline-flex";
    elBtnMarkDone.textContent = "✓ Completed";
    renderSidebar();
    CircuitPlatform.showToast(`Experiment ${exp.num} marked completed!`);
  });

  /* Init */
  CircuitPlatform.renderNav("codelab");
  selectExperiment(0);
})();
