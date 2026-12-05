(function () {
  "use strict";

  let audioCtx = null;
  function playPiezoBeep(freq = 1480, durMs = 170) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durMs / 1000);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + durMs / 1000);
    } catch (_) {}
  }

  function playWaterDropChime() {
    playPiezoBeep(620, 75);
    setTimeout(() => playPiezoBeep(920, 90), 85);
  }

  const BUILDS = [
    {
      id: "rain-watch",
      title: "Rain & Surface Wetness Alert",
      kind: "RAIN SENSOR + OLED",
      level: "Beginner",
      time: "1 session",
      model: "rain",
      template: "tpl-rain-alert",
      control: {
        label: "Virtual rain plate wetness",
        min: 0,
        max: 100,
        value: 18,
        unit: "% surface wet",
        key: "rain",
        actionLabel: "🌧️ Simulate Rain",
        actionKind: "rain"
      },
      desc: "Raise the virtual rain plate value to see the OLED, current-limited LED, and buzzer respond as wetness increases.",
      purpose: "Connects a rain plate module to an ESP32 analog input and gives a local wetness alert. It measures the sensor's plate response, not rainfall volume or a weather forecast.",
      parts: [
        ["ESP32 DevKit", "Reads analog wetness on ADC1 GPIO35 and drives the example outputs."],
        ["Rain Sensor Module", "Resistive plate and comparator board; calibrate its analog response for the environment."],
        ["I2C OLED", "Shows the simulated wetness value and a simple dry/wet message."],
        ["LED + 220Ω Resistor", "Protected visual indicator on GPIO2."],
        ["Piezo Buzzer", "Sounds above the example wetness threshold on GPIO26."]
      ],
      principles: ["ADC Calibration", "Analog Thresholds", "I2C Display", "Output Current Limiting", "Sensor Placement"],
      wiring: [
        ["ESP32 3V3 / GND", "Rain module VCC / GND", "Use a module compatible with 3.3V supply and output levels."],
        ["ESP32 GPIO35 (ADC1)", "Rain module AO", "Analog plate response; calibrate dry and wet values."],
        ["ESP32 GPIO21 / GPIO22", "OLED SDA / SCL", "I2C display bus."],
        ["ESP32 GPIO2 -> 220Ω -> LED Anode", "LED Cathode -> GND", "Limits the LED current."],
        ["ESP32 GPIO26", "Buzzer (+); buzzer (-) to GND", "Example alert output only."]
      ],
      code: `// ESP32 rain-plate demo. Calibrate raw dry/wet bounds for your sensor.
const int RAIN_PIN = 35, LED_PIN = 2, BUZZER_PIN = 26;
const int DRY_RAW = 500, WET_RAW = 3000; // Example bounds only
void setup() {
  Serial.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
}
void loop() {
  int raw = analogRead(RAIN_PIN);
  int wetness = constrain(map(raw, DRY_RAW, WET_RAW, 0, 100), 0, 100);
  digitalWrite(LED_PIN, wetness > 55 ? HIGH : LOW);
  if (wetness > 75) tone(BUZZER_PIN, 1150, 160);
  else noTone(BUZZER_PIN);
  Serial.printf("Plate wetness: %d%%\\n", wetness);
  delay(500);
}`,
      codeNote: "Module output polarity and ADC range vary. Measure dry and wet values first; percentage is a calibrated estimate for that plate only.",
      safety: "Keep the ESP32, display, and breadboard dry. Only expose a suitable sensor plate to moisture; follow the module voltage limits.",
      resources: [
        ["Espressif ADC Programming Guide", "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/adc_oneshot.html"],
        ["Arduino analogRead() Reference", "https://docs.arduino.cc/language-reference/en/functions/analog-io/analogRead/"]
      ]
    },
    {
      id: "plant-monitor",
      title: "Plant Monitor & Water Jar",
      kind: "SOIL + RESERVOIR",
      level: "Beginner",
      time: "1 session",
      model: "plant",
      template: "tpl-plant-jar",
      control: {
        label: "Virtual Soil Moisture",
        min: 0,
        max: 100,
        value: 28,
        unit: "% moisture",
        key: "water",
        actionLabel: "🫗 Pour Water Jar (+30%)",
        actionKind: "jar"
      },
      desc: "Watch soil moisture and reservoir level together. Pour from the virtual Water Jar to see moisture jump and the OLED update live.",
      purpose: "Connects a capacitive soil probe and reservoir level sensor to an OLED and a current-limited watering status LED. The jar is a virtual learning control; no pump is connected.",
      parts: [
        ["ESP32 DevKit", "3.3V dual-core MCU reading capacitive ADC on GPIO34 (input-only ADC1)."],
        ["Capacitive Soil Sensor", "Non-corrosive analog probe reading soil dielectric moisture."],
        ["Water Level Sensor", "Provides a simulated 0–100% reservoir reading on GPIO35; calibrate a physical probe."],
        ["I2C OLED (SSD1306)", "Displays live soil and reservoir readings over SDA/SCL."],
        ["Watering Status LED + 220Ω Resistor", "Current-limited indicator on GPIO2 when soil is below its example threshold."],
        ["Color-Coded Jumper Wires", "Red (3.3V), Black (GND), Yellow (GPIO34), Blue/Purple (SCL/SDA)."]
      ],
      principles: ["ADC Calibration", "I2C Bus", "Threshold Control", "Dry vs Wet Mapping", "3.3V Power Rails"],
      wiring: [
        ["ESP32 3V3 -> Red Rail (+)", "Soil VCC, water sensor VCC & OLED VCC", "Clean 3.3V rail powers the sensor modules and display logic."],
        ["ESP32 GND -> Blue Rail (-)", "Sensor grounds, OLED GND & LED Cathode", "Common ground reference for stable readings."],
        ["ESP32 GPIO34 (ADC1)", "Soil Sensor AO (Yellow Wire)", "Analog voltage decreases smoothly as moisture rises."],
        ["ESP32 GPIO35 (ADC1)", "Water Sensor SIG", "Analog level input; protect the board and calibrate the sensor in use."],
        ["ESP32 GPIO21 / GPIO22", "OLED SDA (Purple) / SCL (Blue)", "Hardware I2C at 400 kHz fast mode."],
        ["ESP32 GPIO2 -> 220Ω -> LED Anode", "Blue LED Cathode -> GND", "Series resistor limits LED current; lights for dry soil in the example."]
      ],
      code: `// ESP32 Plant Pal (+ Water Jar Telemetry)
const int SOIL_PIN = 34;
const int WATER_PIN = 35;
const int STATUS_LED = 2;
void setup() {
  Serial.begin(115200);
  pinMode(STATUS_LED, OUTPUT);
}
void loop() {
  int raw = analogRead(SOIL_PIN);
  int moisture = constrain(map(raw, 3300, 1400, 0, 100), 0, 100);
  int reservoir = constrain(map(analogRead(WATER_PIN), 0, 4095, 0, 100), 0, 100);
  digitalWrite(STATUS_LED, moisture < 45 ? HIGH : LOW);
  Serial.printf("Soil: %d%% | Reservoir: %d%% | Watering indicator: %s\\n", moisture, reservoir, moisture < 45 ? "ON" : "OFF");
  delay(800);
}`,
      codeNote: "Calibrate dry/wet ADC bounds and water-level bounds with the exact sensors. The displayed percentages are examples, not calibrated measurements.",
      safety: "Keep ESP32 electronics dry inside an enclosure; submerge only the striped lower tip of the soil probe.",
      resources: [
        ["ESP32 ADC Calibration Docs", "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/adc/index.html"],
        ["SSD1306 I2C OLED Guide", "https://randomnerdtutorials.com/esp32-ssd1306-oled-display-arduino-ide/"]
      ]
    },
    {
      id: "smoke-alarm",
      title: "Agarbatti & MQ-2 Smoke Alert",
      kind: "AGARBATTI + MQ-2",
      level: "Intermediate",
      time: "1 session",
      model: "smoke",
      template: "tpl-smoke-agarbatti",
      control: {
        label: "Agarbatti smoke plume level (MQ-2)",
        min: 50,
        max: 1000,
        value: 140,
        unit: " demo units",
        key: "smoke",
        actionLabel: "🪔 Light Virtual Agarbatti",
        actionKind: "smoke"
      },
      desc: "Raise the virtual MQ-2 input to see the signal respond and hear an alert. Real sensor values need warm-up, calibration, and a suitable test setup.",
      purpose: "Shows the signal path from an MQ-2 module through a 1 kΩ / 2 kΩ divider to an ESP32 ADC input and buzzer. The simulator value is not ppm and this is not a certified safety alarm.",
      parts: [
        ["ESP32 DevKit", "Samples the divided analog sensor signal and drives a piezo buzzer."],
        ["MQ-2 Smoke / Gas Module", "Heated sensing element; requires warm-up and calibration."],
        ["1 kΩ + 2 kΩ Divider", "Scales the module's 5V analog output for a 3.3V ADC input; verify the module's maximum output."],
        ["Piezo Buzzer", "Sounds when the example threshold is crossed; it is not a certified warning device."],
        ["830-Point Breadboard + Jumpers", "Keeps the 5V heater supply and low-voltage signal path clear."]
      ],
      principles: ["Chemiresistive Sensing", "Warm-Up Drift", "Analog Threshold", "Piezo PWM Tone", "Alert Hysteresis"],
      wiring: [
        ["ESP32 VIN (5V)", "MQ-2 VCC (Red Wire)", "Internal SnO2 heater requires a stable 5V rail."],
        ["ESP32 GND", "MQ-2 GND, lower divider resistor & buzzer (-)", "Shared return ground on the ground rail."],
        ["MQ-2 AO -> 1 kΩ -> GPIO34 node", "2 kΩ from GPIO34 node to GND", "Divider ratio is 2:3; check the selected module's maximum AO voltage."],
        ["ESP32 GPIO26", "Buzzer (+)", "Example alert tone uses a relative threshold, never a ppm reading."]
      ],
      code: `// MQ-2 smoke alert example — calibrate for the module; not ppm or a certified alarm.
const int MQ2_PIN = 34;
const int BUZZER_PIN = 26;
const int EXAMPLE_THRESHOLD = 1400;
void setup() { Serial.begin(115200); pinMode(BUZZER_PIN, OUTPUT); }
void loop() {
  int raw = analogRead(MQ2_PIN);
  Serial.printf("MQ-2 ADC example value: %d\\n", raw);
  if (raw >= EXAMPLE_THRESHOLD) {
    tone(BUZZER_PIN, 1480, 180);
  } else {
    noTone(BUZZER_PIN);
  }
  delay(300);
}`,
      codeNote: "MQ-2 modules need warm-up and calibration. This threshold is illustrative and cannot report ppm or certify air safety.",
      safety: "Use only the on-screen smoke control. Do not burn incense or introduce smoke near electronics; MQ-2 modules also contain a powered heater.",
      resources: [
        ["ESP32 ADC Analog Input Reference", "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/adc_oneshot.html"],
        ["Arduino tone() Reference", "https://docs.arduino.cc/language-reference/en/functions/advanced-io/tone/"]
      ]
    },
    {
      id: "thermal-watch",
      title: "Thermal & IR Alert (virtual heat)",
      kind: "HEAT + IR SENSOR",
      level: "Beginner",
      time: "1 session",
      model: "thermal",
      template: "tpl-flame-lighter",
      control: {
        label: "Simulated IR sensor level",
        min: 10,
        max: 100,
        value: 24,
        unit: " % signal",
        key: "temperature",
        actionLabel: "🌡️ Add Virtual Heat",
        actionKind: "thermal"
      },
      desc: "Move the virtual IR input to watch the simulated sensor reading and buzzer respond. The demo needs no real flame or heat source.",
      purpose: "Explores how an IR flame module's photodiode and comparator can signal a controller. A separate temperature sensor is needed for actual temperature measurement.",
      parts: [
        ["Arduino Uno R3 (ATmega328P)", "10-bit ADC (A0) samples analog flame intensity every 250 ms."],
        ["IR Flame Sensor Module", "Black IR photodiode + LM393 sensitivity pot + DO/AO outputs."],
        ["Piezo Buzzer (D8)", "Drives 1850 Hz alarm beep when flame/heat exceeds threshold."],
        ["Red Indicator LED + 220Ω Resistor", "Current-limited status output on D13."],
        ["Jumper Wires", "5V Red, GND Black, Orange A0 signal, Yellow D8 buzzer line."]
      ],
      principles: ["760–1100nm IR Spectrum", "10-bit ADC", "LM393 Comparator", "Alarm Latching", "Acoustic Feedback"],
      wiring: [
        ["Uno 5V -> Red Rail (+)", "Flame Sensor VCC", "Powered from regulated 5V rail."],
        ["Uno GND -> Blue Rail (-)", "Flame GND, Buzzer (-), LED (-)", "Common ground across board and breadboard."],
        ["Uno A0", "Flame Sensor AO (Orange Wire)", "Stronger IR flame lowers photodiode drop -> higher reading."],
        ["Uno D13 -> 220Ω -> LED Anode", "LED Cathode -> GND", "Limits LED current."],
        ["Uno D8", "Buzzer (+)", "Sounds for the example threshold."]
      ],
      code: `// Arduino Uno IR Flame & Thermal Alarm
const int FLAME_A0 = A0;
const int LED_PIN  = 13;
const int BUZ_PIN  = 8;
void setup() { pinMode(LED_PIN, OUTPUT); Serial.begin(9600); }
void loop() {
  int heat = analogRead(FLAME_A0);
  if (heat > 550) {
    digitalWrite(LED_PIN, HIGH);
    tone(BUZ_PIN, 1850, 180);
  } else {
    digitalWrite(LED_PIN, LOW);
    noTone(BUZ_PIN);
  }
  delay(250);
}`,
      codeNote: "Sunlight and incandescent bulbs contain 800 nm IR light too — shield the photodiode or compare D0 + ambient baseline.",
      safety: "Use the virtual heat slider only. Never bring a real lighter or open flame near a breadboard, battery, or sensor module.",
      resources: [
        ["Arduino Analog Input Guide", "https://docs.arduino.cc/language-reference/en/functions/analog-io/analogRead/"],
        ["LM393 Dual Comparator Datasheet", "https://www.ti.com/lit/ds/symlink/lm393.pdf"]
      ]
    },
    {
      id: "weather-station",
      title: "Humidity & Weather Station",
      kind: "DHT22 + OLED",
      level: "Intermediate",
      time: "1–2 sessions",
      model: "weather",
      template: "tpl-esp32-weather",
      control: {
        label: "Virtual relative humidity",
        min: 0,
        max: 100,
        value: 64,
        unit: " % RH",
        key: "rain",
        actionLabel: "💧 Raise Virtual Humidity",
        actionKind: "weather"
      },
      desc: "Adjust simulated humidity to update the DHT22 reading, OLED, and a current-limited status LED. This starter model reads temperature and relative humidity.",
      purpose: "Combines a DHT22 digital temperature/humidity sensor with an SSD1306 I2C display. It is a classroom simulation, not an outdoor forecast or calibrated weather instrument.",
      parts: [
        ["ESP32 DevKit", "Fast floating-point math & hardware I2C on GPIO21/GPIO22."],
        ["DHT22 Humidity & Temp Sensor", "0–100% RH (±2%) and -40..80°C calibrated digital readout."],
        ["SSD1306 I2C OLED (128x64)", "Displays the simulated temperature and humidity readings."],
        ["Status LED + 220Ω Resistor", "Current-limited indicator for the example humidity threshold."],
        ["10kΩ Pull-up Resistor", "Pulls the bare DHT22 data line to 3.3V; some breakout boards include one already."]
      ],
      principles: ["Single-Wire Sensor Timing", "I2C OLED", "Humidity Thresholds", "Sensor Polling Rate", "3.3V Logic"],
      wiring: [
        ["ESP32 3V3 -> Red Rail (+)", "DHT22 VCC & OLED VCC", "Clean 3.3V power bus."],
        ["ESP32 GND -> Blue Rail (-)", "DHT22 GND, OLED GND & LED (-)", "Common breadboard ground."],
        ["ESP32 GPIO4", "DHT22 DATA + 10kΩ pull-up to 3.3V", "Connect the pull-up when using a bare 4-pin sensor; skip it if built into the module."],
        ["ESP32 GPIO2 -> 220Ω -> LED Anode", "LED Cathode -> GND", "Limits indicator current."],
        ["ESP32 GPIO21 / GPIO22", "OLED SDA / SCL", "Hardware I2C at 0x3C address."]
      ],
      code: `// ESP32 Humidity & Weather OLED Station
#include <DHT.h>
DHT dht(4, DHT22);
void setup() { Serial.begin(115200); dht.begin(); }
void loop() {
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  Serial.printf("Temp: %.1f C | Humidity: %.0f %%\\n", t, h);
  delay(2000); // DHT22 requires >= 2s between samples
}`,
      codeNote: "DHT22 internally refreshes every ~2 seconds; polling faster returns cached values or NaN checksum errors.",
      safety: "Keep the sensor and breadboard dry. For outdoor use, add a suitable ventilated weather shield and verify the installed sensor's range.",
      resources: [
        ["DHT22 Sensor Datasheet (Aosong)", "https://www.sparkfun.com/datasheets/Sensors/Temperature/DHT22.pdf"],
        ["Espressif I2C Driver Guide", "https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/i2c.html"]
      ]
    },
    {
      id: "parking-radar",
      title: "HC-SR04 Ultrasonic Parking Radar",
      kind: "DISTANCE + AUDIO",
      level: "Beginner",
      time: "1 session",
      model: "parking",
      template: "tpl-esp32-parking",
      control: {
        label: "Obstacle Distance to Bumper",
        min: 2,
        max: 150,
        value: 45,
        unit: " cm",
        key: "distance",
        actionLabel: "🚗 Back Up Close (12 cm)",
        actionKind: "parking"
      },
      desc: "Bounce 40 kHz ultrasound pulses off objects, calculate time-of-flight distance, and trigger escalating bumper beeps below 30 cm.",
      purpose: "Shows acoustic time-of-flight ranging: TRIG 10 µs pulse -> 8×40kHz burst -> ECHO pulse width ÷ 58 = cm.",
      parts: [
        ["ESP32 DevKit", "Measures microsecond ECHO duration accurately via pulseIn()."],
        ["HC-SR04 Ultrasonic Sensor", "Dual 40kHz transducer cans (2 cm to 400 cm range)."],
        ["1kΩ / 2kΩ Divider Resistors", "Drops 5V ECHO down to 3.3V safe level for ESP32 GPIO18."],
        ["Amber Warning LED + Buzzer", "Audio + visual alert whenever distance < 30 cm."]
      ],
      principles: ["Time-of-Flight", "Speed of Sound (343 m/s)", "Voltage Divider", "Acoustic Burst"],
      wiring: [
        ["ESP32 VIN (5V)", "HC-SR04 VCC", "Sensor ultrasonic transmitter requires 5V."],
        ["ESP32 GPIO5", "HC-SR04 TRIG (Blue Wire)", "Receives 10µs start trigger from MCU."],
        ["ESP32 GPIO18 (via divider)", "HC-SR04 ECHO (Yellow Wire)", "Measures return pulse duration safely step-down to 3.3V."],
        ["ESP32 GPIO15 / GPIO2", "Buzzer (+) / Warning LED (+)", "Alarms when car approaches < 30 cm."]
      ],
      code: `// ESP32 Ultrasonic Bumper Radar
const int TRIG = 5, ECHO = 18, BUZZER = 15;
void loop() {
  digitalWrite(TRIG, LOW); delayMicroseconds(2);
  digitalWrite(TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long us = pulseIn(ECHO, HIGH, 25000);
  int cm = us * 0.0343 / 2;
  if (cm > 0 && cm < 30) tone(BUZZER, 1100, 140);
  delay(250);
}`,
      codeNote: "Add a 25ms timeout to pulseIn() so missing echoes don't freeze your main loop for 1 full second.",
      safety: "Never tie 5V ECHO straight into a 3.3V MCU pin without a 1kΩ+2kΩ resistor divider or level shifter.",
      resources: [
        ["HC-SR04 Ultrasonic Datasheet", "https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf"],
        ["Voltage Divider Calculator & Guide", "https://learn.sparkfun.com/tutorials/voltage-dividers"]
      ]
    },
    {
      id: "pico-servo",
      title: "Raspberry Pi Pico Servo Gimbal",
      kind: "RP2040 PWM",
      level: "Beginner",
      time: "1 session",
      model: "servo",
      template: "tpl-pico-servo",
      control: {
        label: "Potentiometer Dial -> Servo Angle",
        min: 0,
        max: 100,
        value: 50,
        unit: "% dial",
        key: "pot",
        actionLabel: "⚙️ Sweep 150° Target",
        actionKind: "servo"
      },
      desc: "Turn a rotary potentiometer into RP2040 ADC0 (GP26) to smoothly position an SG90 servo motor from 0° to 180°.",
      purpose: "Teaches 12-bit analog-to-digital conversion paired with 50 Hz servo pulse-width modulation (1000–2000 µs pulse width).",
      parts: [
        ["Raspberry Pi Pico (RP2040)", "Dual Cortex-M0+ MCU with 12-bit SAR ADC and dedicated PWM slices."],
        ["Rotary Potentiometer (10kΩ)", "Ratiometric voltage divider wired to 3.3V & GND -> GP26."],
        ["SG90 Micro Servo Motor", "Geared DC motor with internal H-bridge + feedback pot."],
        ["Jumper Wires", "Separate servo VBUS (5V) supply from clean 3.3V ADC reference."]
      ],
      principles: ["50Hz Servo PWM", "12-Bit ADC (0–4095)", "Proportional Mapping", "Clean Analog Reference"],
      wiring: [
        ["Pico 3V3 -> Pot VCC", "10kΩ Pot Outer Pin", "Clean 3.3V reference for noise-free ADC readings."],
        ["Pico GP26 (ADC0)", "Pot Wiper SIG (Yellow Wire)", "Analog voltage from 0V to 3.3V."],
        ["Pico VBUS (5V)", "Servo Red Wire", "Supplies higher current servo motor from USB 5V bus."],
        ["Pico GP15", "Servo Signal Orange/Green", "20ms frame with 1ms–2ms HIGH pulse."]
      ],
      code: `// RPi Pico Analog Knob -> Servo Control
#include <Servo.h>
Servo gimbal;
void setup() { gimbal.attach(15); analogReadResolution(12); }
void loop() {
  int raw = analogRead(26);
  int deg = map(raw, 0, 4095, 0, 180);
  gimbal.write(deg);
  delay(20);
}`,
      codeNote: "Drive multiple servos from an external regulated 5V supply sharing GND — USB ports brown out under high servo torque.",
      safety: "Keep fingers clear of the servo horn when sweeping suddenly from 0° to 180°.",
      resources: [
        ["RP2040 Official Datasheet (PDF)", "https://datasheets.raspberrypi.com/rp2040/rp2040-datasheet.pdf"],
        ["Raspberry Pi Pico C/C++ SDK Docs (PDF)", "https://datasheets.raspberrypi.com/pico/raspberry-pi-pico-c-sdk.pdf"]
      ]
    },
    {
      id: "smart-rover",
      title: "Rover Obstacle Sensor & Alert",
      kind: "ROVER SENSOR SYSTEM",
      level: "Intermediate",
      time: "1–2 sessions",
      model: "rover",
      image: "assets/blueprints/ultrasonic-rover.jpg",
      template: "tpl-esp32-parking",
      desc: "Build the preconnected obstacle-sensing and warning stage for a smart rover. The 3D breadboard preset covers safe distance sensing and alerts; wheel motors are a separate expansion.",
      purpose: "This beginner-friendly rover project starts with an HC-SR04, a protected ESP32 input, and an alert output. Add a motor driver and external motor supply only after the sensor stage works; the preset does not drive wheels.",
      parts: [
        ["ESP32 DevKit", "Reads the distance sensor and controls the warning outputs."],
        ["HC-SR04 Ultrasonic Sensor", "Estimates distance from the echo travel time."],
        ["1 kΩ + 2 kΩ Divider", "Scales the sensor's 5V ECHO output for the ESP32's 3.3V GPIO."],
        ["Buzzer + Warning LED", "Gives an audio and visual warning below the example distance threshold."],
        ["Optional rover expansion", "A dual H-bridge, two motors, and a separately rated motor supply are needed for wheel control; they are not in this breadboard preset."]
      ],
      principles: ["Ultrasonic Time-of-Flight", "Voltage Divider", "Distance Threshold", "GPIO Output", "Motor Driver as a Next Step"],
      wiring: [
        ["ESP32 VIN (5V) + GND", "HC-SR04 VCC + GND", "Common ground with the controller."],
        ["ESP32 GPIO5", "HC-SR04 TRIG", "Sends the short ultrasonic trigger pulse."],
        ["HC-SR04 ECHO -> 1 kΩ -> GPIO18 node", "2 kΩ from GPIO18 node to GND", "Reduces the 5V echo signal before it reaches the 3.3V ESP32 input."],
        ["ESP32 GPIO2 -> 220Ω -> LED", "LED cathode -> GND", "Current-limited warning indicator."],
        ["ESP32 GPIO15", "Buzzer signal; buzzer ground to GND", "Sounds when an obstacle is closer than the threshold."]
      ],
      code: `// ESP32 rover obstacle sensor stage — wheel motors are not included.
const int TRIG = 5, ECHO = 18, LED_PIN = 2, BUZZER_PIN = 15;
void setup() {
  pinMode(TRIG, OUTPUT); pinMode(ECHO, INPUT);
  pinMode(LED_PIN, OUTPUT); pinMode(BUZZER_PIN, OUTPUT);
}
void loop() {
  digitalWrite(TRIG, LOW); delayMicroseconds(2);
  digitalWrite(TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  unsigned long us = pulseIn(ECHO, HIGH, 25000);
  float cm = us * 0.0343f / 2.0f;
  bool close = us > 0 && cm < 30;
  digitalWrite(LED_PIN, close ? HIGH : LOW);
  if (close) tone(BUZZER_PIN, 1100, 140); else noTone(BUZZER_PIN);
  delay(80);
}`,
      codeNote: "The HC-SR04 ECHO divider is required for the ESP32. Add a motor-driver stage separately; never connect motor terminals directly to GPIO pins.",
      safety: "The preset only simulates sensing and alerts. For a motorized rover, use a rated H-bridge, separate motor power, shared ground, and lift wheels during testing.",
      resources: [
        ["HC-SR04 Sensor Datasheet", "https://cdn.sparkfun.com/datasheets/Sensors/Proximity/HCSR04.pdf"],
        ["Voltage Divider Guide", "https://learn.sparkfun.com/tutorials/voltage-dividers"]
      ]
    },
    {
      id: "fpv-drone",
      title: "5-Inch FPV Quadcopter Avionics",
      kind: "FLIGHT SYSTEM",
      level: "Advanced",
      time: "Weekend build",
      model: "drone",
      image: "assets/blueprints/fpv-drone.jpeg",
      desc: "Study how an F4/F7 flight controller, MPU6050 gyro/IMU, 4-in-1 ESC, brushless motors, and radio failsafes fit together.",
      purpose: "Architecture blueprint showing IMU orientation fusion, PID mixer math, DShot ESC commutation, and high-discharge LiPo power distribution.",
      parts: [
        ["F4/F7 Flight Controller + IMU", "Reads 4–8 kHz gyroscope data and mixes roll/pitch/yaw into 4 ESC outputs."],
        ["4-in-1 BLHeli32 ESC", "Four 3-phase MOSFET bridges driving brushless outrunner motors."],
        ["4S / 6S LiPo + XT60 + Low-ESR Cap", "35V 1000µF capacitor absorbs regenerative voltage spikes on throttle chops."],
        ["Radio RX + VTX Antenna", "Crossfire/ELRS UART link with strict zero-throttle radio failsafe."]
      ],
      principles: ["PID Control Loop", "Sensor Fusion", "3-Phase BLDC", "Capacitor Snubbing", "Failsafe Interlock"],
      wiring: [
        ["LiPo XT60 +/-", "ESC Main Pads + 1000µF Cap", "Solder carefully with XT60 smoke-stopper before first test."],
        ["FC S1..S4 + GND", "ESC Harness Connector", "Double-check pinout order between brands to prevent 12V-to-MCU shorts."],
        ["Radio RX TX/RX", "FC Spare UART", "Inverted/uninverted UART depending on receiver protocol."]
      ],
      code: `// Conceptual Flight Loop Pipeline (8 kHz)
readGyroAccel(gx, gy, gz);
pidError = targetRate - gyroFiltered;
motorOut[0..3] = throttle + mixPID(pidError);
sendDShotPackets(motorOut);`,
      codeNote: "Production quads run Betaflight / INAV / PX4 / ArduPilot firmware — never fly unverified custom mixer loops outdoors.",
      safety: "ALWAYS remove propellers on the bench when powered over USB or LiPo. Use a smoke-stopper on first battery plug-in.",
      resources: [
        ["PX4 Multicopter Assembly Docs", "https://docs.px4.io/main/en/assembly/assembly_mc"],
        ["Betaflight Official Documentation", "https://betaflight.com/docs/wiki"]
      ]
    }
  ];

  const grid = document.getElementById("featured-build-grid");
  const detail = document.getElementById("featured-build-detail");
  if (!grid || !detail) return;
  const STEP_KEY = "circuitlab_blueprint_steps_v2";
  function readSteps() { try { return JSON.parse(localStorage.getItem(STEP_KEY) || "{}"); } catch (_) { return {}; } }
  function saveStep(id, index, checked) { const all = readSteps(); all[id] = Array.isArray(all[id]) ? all[id] : []; all[id][index] = checked; try { localStorage.setItem(STEP_KEY, JSON.stringify(all)); } catch (_) {} }
  const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function modelSvg(kind) {
    const gridLines = `<path class="model-grid" d="M30 55 180 15 330 55 180 95z M30 95 180 55 330 95 180 135z M30 135 180 95 330 135 180 175z M30 175 180 135 330 175 180 215z M30 215 180 175 330 215 180 255z"/>`;
    if (kind === "plant") {
      return `<svg viewBox="0 0 360 300" role="img" aria-label="Interactive 3D style plant monitor with Water Jar">${gridLines}<g>
        <path d="m90 140 70-26 63 24-68 26z" fill="#b7c5c6" stroke="#71838b"/>
        <path d="m113 152 88-1-10 80-66 0z" fill="#c77a4b" stroke="#99532f" stroke-width="3"/>
        <ellipse cx="157" cy="151" rx="44" ry="15" fill="#4b382e"/>
        <path d="M157 145v-57m0 32c-25 0-37-13-38-30 22 0 36 9 38 30m0-15c2-23 17-35 39-36-1 23-15 36-39 36" fill="none" stroke="#338b58" stroke-width="8" stroke-linecap="round"/>
        <path d="M157 148v45m8-40v40" stroke="#d0a34e" stroke-width="4"/>
        <!-- Virtual Water Jar -->
        <g class="demo-jar">
          <path d="m232 145 44-12 34 11-44 13z" fill="#eff8fa" stroke="#90aab2" stroke-width="1.5"/>
          <path d="m235 148 70 1v76l-70-1z" fill="rgba(216,240,244,0.85)" stroke="#7ea2ac" stroke-width="2.2"/>
          <path d="m237 195 66 1v27l-66-1z" fill="#38bdf8" class="demo-water-fill"/>
          <path d="M235 152h6v18h-6z" fill="#94a3b8"/>
          <path d="M204 128 Q220 132 230 148" fill="none" stroke="#38bdf8" stroke-width="4" stroke-dasharray="4 4" class="demo-pour-stream"/>
        </g>
        <rect x="64" y="210" width="44" height="24" rx="4" fill="#176b58"/>
        <rect x="74" y="201" width="24" height="14" rx="2" fill="#141e27"/>
        <path d="M92 200V165" stroke="#d3a543" stroke-width="3"/>
        <text x="86" y="248" class="model-label" text-anchor="middle">ESP32</text>
        <text x="158" y="250" class="model-label" text-anchor="middle">SOIL PROBE</text>
        <text x="270" y="244" class="model-label" text-anchor="middle">WATER JAR</text>
      </g></svg>`;
    }
    if (kind === "rain") {
      return `<svg viewBox="0 0 360 300" role="img" aria-label="Interactive rain sensor alert with OLED, buzzer, and ESP32">${gridLines}<g>
        <path d="m55 211 226-54 43 18-228 57z" fill="#cbd8d9" stroke="#819398"/>
        <rect x="83" y="126" width="75" height="72" rx="6" fill="#176d55" stroke="#0f4538" stroke-width="3" transform="skewY(-12)"/>
        <path d="M95 135h51m-54 13h53m-56 13h54m-57 13h53" stroke="#d0ac54" stroke-width="3" class="demo-rain"/>
        <path d="M102 89c0-12 10-21 22-21s22 9 22 21h-44z" fill="#e1edf0" stroke="#8ca2a9" stroke-width="2"/>
        <path d="M108 94v21m14-21v21m14-21v21" stroke="#2196c8" stroke-width="3" stroke-dasharray="3 4" class="demo-rain"/>
        <rect x="202" y="95" width="74" height="58" rx="6" fill="#172d3b" stroke="#41d2c1" stroke-width="3"/>
        <rect x="211" y="104" width="56" height="38" rx="3" fill="#b8f0df"/>
        <text x="239" y="121" text-anchor="middle" class="model-label">RAIN WATCH</text>
        <text x="239" y="134" text-anchor="middle" class="model-label">18% WET</text>
        <rect x="195" y="174" width="48" height="30" rx="6" fill="#202b35" stroke="#697b83" stroke-width="2"/>
        <circle cx="219" cy="184" r="7" fill="#111820" stroke="#d3b34f" stroke-width="2"/>
        <path d="M249 180q14 7 0 14m8-20q23 13 0 27" fill="none" stroke="#d3b34f" stroke-width="2.5" class="demo-alarm"/>
        <text x="219" y="218" class="model-label" text-anchor="middle">BUZZER</text>
        <text x="119" y="228" class="model-label" text-anchor="middle">RAIN PLATE</text>
        <text x="239" y="168" class="model-label" text-anchor="middle">OLED + ESP32</text>
      </g></svg>`;
    }
    if (kind === "weather") {
      return `<svg viewBox="0 0 360 300" role="img" aria-label="Interactive Humidity & Weather Station">${gridLines}<g>
        <path d="m70 214 218-54 43 19-220 58z" fill="#c6d4d4" stroke="#819398"/>
        <path d="m111 218 61-14v-87l-61 15z" fill="#1a3140" stroke="#476270" stroke-width="3"/>
        <rect x="121" y="133" width="42" height="30" rx="3" fill="#a8f0df"/>
        <text x="142" y="146" text-anchor="middle" class="model-label">26.4°C</text>
        <text x="142" y="157" text-anchor="middle" class="model-label">64% RH</text>
        <path d="M230 136c0-14 12-26 26-26s26 12 26 26h-52z" fill="#e3edf0" stroke="#90a5ab"/>
        <path d="M237 145v16m15-16v16m15-16v16" stroke="#2a8fc1" stroke-width="3" stroke-dasharray="4 5" class="demo-rain"/>
        <rect x="220" y="182" width="54" height="24" rx="4" fill="#0284c7" stroke="#0369a1" stroke-width="2"/>
        <path d="M230 185h34m-34 6h34m-34 6h34" stroke="#bae6fd" stroke-width="2"/>
        <text x="247" y="226" class="model-label" text-anchor="middle">DHT22 SENSOR</text>
        <text x="141" y="234" class="model-label" text-anchor="middle">ESP32 + OLED</text>
      </g></svg>`;
    }
    if (kind === "smoke") {
      return `<svg viewBox="0 0 360 300" role="img" aria-label="Interactive MQ-2 smoke alert with virtual smoke input">${gridLines}<g>
        <path d="m62 208 228-54 35 18-229 57z" fill="#ccd8d9" stroke="#829398"/>
        <path d="m91 205 78-20v-69l-78 21z" fill="#9b3438" stroke="#69252a" stroke-width="3"/>
        <ellipse cx="131" cy="133" rx="23" ry="10" fill="#111820"/>
        <path d="M109 132c1-23 9-38 22-40 14 2 22 17 23 40z" fill="#839093" stroke="#d2d9d9" stroke-width="4"/>
        <path d="M113 125h36m-34-8h32m-28-9h24" stroke="#ccd6d7" stroke-width="2"/>
        <text x="132" y="174" class="model-label" text-anchor="middle">MQ-2</text>
        <!-- Virtual incense prop: smoke is a simulated input, not a real flame. -->
        <ellipse cx="182" cy="186" rx="14" ry="5" fill="#78350f"/>
        <line x1="182" y1="185" x2="176" y2="105" stroke="#573b26" stroke-width="4" stroke-linecap="round"/>
        <circle cx="176" cy="105" r="4" fill="#94a3b8" class="demo-ember"/>
        <path d="M176 99c-14-14 12-20 0-36M186 102c-12-14 12-18 0-34M167 104c-14-12 10-18 0-34" fill="none" stroke="#94a3b8" stroke-width="4.5" stroke-linecap="round" class="demo-smoke"/>
        <text x="182" y="205" class="model-label" text-anchor="middle">VIRTUAL SMOKE</text>
        <!-- Buzzer -->
        <rect x="218" y="154" width="58" height="44" rx="8" fill="#202b35" stroke="#697b83" stroke-width="3"/>
        <circle cx="247" cy="166" r="11" fill="#1a2229" stroke="#8999a0" stroke-width="3"/>
        <path d="M236 180q11-9 22 0m-28 8q17-13 34 0" fill="none" stroke="#d2b356" stroke-width="3" class="demo-alarm"/>
        <text x="247" y="216" class="model-label" text-anchor="middle">BUZZER</text>
      </g></svg>`;
    }
    if (kind === "thermal") {
      return `<svg viewBox="0 0 360 300" role="img" aria-label="Interactive flame sensor with virtual heat input">${gridLines}<g>
        <path d="m55 210 228-55 40 17-230 59z" fill="#cbd6d8" stroke="#829398"/>
        <path d="m80 208 83-21v-67l-83 21z" fill="#18569b" stroke="#123c70" stroke-width="3"/>
        <rect x="100" y="150" width="38" height="28" rx="4" fill="#121a23"/>
        <circle cx="119" cy="126" r="9" fill="#0f172a" stroke="#94a3b8" stroke-width="3"/>
        <text x="120" y="203" class="model-label" text-anchor="middle">FLAME SENSOR</text>
        <!-- Virtual heat prop for the on-screen sensor demo. -->
        <rect x="148" y="138" width="24" height="52" rx="4" fill="#dc2626" stroke="#991b1b" stroke-width="2"/>
        <rect x="150" y="128" width="20" height="12" rx="2" fill="#cbd5e1" stroke="#64748b"/>
        <path d="M160 126 C150 112 154 96 160 88 C166 96 170 112 160 126 Z" fill="#f97316" class="demo-flame"/>
        <path d="M160 123 C155 114 157 104 160 98 C163 104 165 114 160 123 Z" fill="#fef08a" class="demo-flame"/>
        <text x="160" y="205" class="model-label" text-anchor="middle">VIRTUAL HEAT</text>
        <!-- Buzzer -->
        <rect x="205" y="142" width="48" height="36" rx="8" fill="#202b35" stroke="#788991" stroke-width="3"/>
        <circle cx="229" cy="153" r="9" fill="#111820" stroke="#d3b34f" stroke-width="2"/>
        <path d="M219 167q10-8 20 0" fill="none" stroke="#d3b34f" stroke-width="3" class="demo-alarm"/>
        <text x="229" y="196" class="model-label" text-anchor="middle">BUZZER</text>
      </g></svg>`;
    }
    if (kind === "parking") {
      return `<svg viewBox="0 0 360 300" role="img" aria-label="Ultrasonic Parking Radar Model">${gridLines}<g>
        <path d="m62 208 228-54 35 18-229 57z" fill="#cbd6d8" stroke="#829398"/>
        <rect x="85" y="112" width="110" height="48" rx="6" fill="#0284c7" stroke="#0369a1" stroke-width="3"/>
        <circle cx="114" cy="136" r="16" fill="#cbd5e1" stroke="#475569" stroke-width="3"/>
        <circle cx="166" cy="136" r="16" fill="#cbd5e1" stroke="#475569" stroke-width="3"/>
        <path d="M206 122 q16 14 0 28 M222 114 q22 22 0 44 M238 106 q28 30 0 60" fill="none" stroke="#0891b2" stroke-width="3.5" stroke-linecap="round" class="demo-alarm"/>
        <rect x="260" y="110" width="22" height="58" rx="4" fill="#d97706" stroke="#92400e" stroke-width="2"/>
        <text x="140" y="182" class="model-label" text-anchor="middle">HC-SR04</text>
        <text x="271" y="188" class="model-label" text-anchor="middle">WALL</text>
      </g></svg>`;
    }
    if (kind === "servo") {
      return `<svg viewBox="0 0 360 300" role="img" aria-label="Raspberry Pi Pico Servo Gimbal Model">${gridLines}<g>
        <path d="m62 208 228-54 35 18-229 57z" fill="#cbd6d8" stroke="#829398"/>
        <rect x="84" y="140" width="90" height="44" rx="5" fill="#15803d" stroke="#14532d" stroke-width="2.5"/>
        <text x="129" y="166" text-anchor="middle" class="model-label" style="fill:#fff;">RPI PICO</text>
        <rect x="206" y="122" width="52" height="62" rx="6" fill="#0284c7" stroke="#075985" stroke-width="2.5"/>
        <circle cx="232" cy="138" r="10" fill="#f8fafc" stroke="#334155" stroke-width="2"/>
        <g class="demo-servo-arm" style="transform-origin:232px 138px">
          <rect x="228" y="108" width="8" height="32" rx="4" fill="#f8fafc" stroke="#334155" stroke-width="2"/>
        </g>
        <text x="232" y="204" class="model-label" text-anchor="middle">SG90 SERVO</text>
      </g></svg>`;
    }
    return `<svg viewBox="0 0 360 300" role="img" aria-label="Interactive 3D style four-motor FPV drone model">${gridLines}<g><path d="M180 150 90 76M180 150 270 76M180 150 90 224M180 150 270 224" stroke="#263542" stroke-width="19" stroke-linecap="round"/><rect x="146" y="119" width="68" height="63" rx="8" fill="#112b3a" stroke="#41d2c1" stroke-width="3"/><rect x="159" y="93" width="42" height="23" rx="5" fill="#303a44" stroke="#f4b942" stroke-width="2"/><circle cx="90" cy="76" r="18" fill="#81939b"/><circle cx="270" cy="76" r="18" fill="#81939b"/><circle cx="90" cy="224" r="18" fill="#81939b"/><circle cx="270" cy="224" r="18" fill="#81939b"/><path class="model-prop" d="M54 76q36-20 72 0-36 20-72 0M234 76q36-20 72 0-36 20-72 0M54 224q36-20 72 0-36 20-72 0M234 224q36-20 72 0-36 20-72 0"/><text x="180" y="154" text-anchor="middle" class="model-label">FC + ESC</text></g></svg>`;
  }

  function modelView(build) {
    const visual = build.image
      ? `<img src="${escape(build.image)}" alt="Reference image of the ${escape(build.title)}" loading="lazy">`
      : modelSvg(build.model);
    return `<span class="blueprint-model ${build.image ? "blueprint-photo" : "blueprint-generated"}" data-model="${escape(build.model)}"><span class="model-badge">${escape(build.kind)} · 3D VIEW</span>${visual}<span class="model-caption">Drag/hover model · live preview</span></span>`;
  }

  function renderCards() {
    grid.innerHTML = BUILDS.map((build) => {
      const done = (window.CircuitPlatform?.getProgress().projects || []).includes(build.id);
      return `<button type="button" class="featured-build-card" data-blueprint="${escape(build.id)}" aria-label="Open ${escape(build.title)} blueprint">${modelView(build)}<span class="featured-build-copy"><span class="featured-build-meta"><span>${escape(build.level)}</span><span>${escape(build.time)}</span>${done ? "<span>✓ Completed</span>" : ""}</span><h3>${escape(build.title)}</h3><p>${escape(build.desc)}</p><span class="featured-build-open">${build.template ? "Open 3D model, code & stimulus →" : "Open project blueprint →"}</span></span></button>`;
    }).join("");
    grid.querySelectorAll("[data-blueprint]").forEach((button) => button.addEventListener("click", () => openBlueprint(button.dataset.blueprint, true)));
  }

  function openBlueprint(id, updateHash) {
    const build = BUILDS.find((item) => item.id === id);
    if (!build) return;
    const saved = window.CircuitPlatform?.getProgress() || { projects: [] };
    const done = (saved.projects || []).includes(build.id);
    const checks = readSteps()[build.id] || [];
    const wiringRows = build.wiring.map((row) => `<tr><th scope="row">${escape(row[0])}</th><td>${escape(row[1])}</td><td>${escape(row[2])}</td></tr>`).join("");
    const resourceLinks = build.resources.map(([label, href]) => `<a href="${escape(href)}" target="_blank" rel="noopener noreferrer">${escape(label)}<span aria-hidden="true">↗</span></a>`).join("");
    const controls = build.control
      ? `<section class="blueprint-demo-control">
           <label for="blueprint-demo-range"><strong>${escape(build.control.label)}</strong><span id="blueprint-demo-readout">${build.control.value}${escape(build.control.unit)}</span></label>
           <input id="blueprint-demo-range" type="range" min="${build.control.min}" max="${build.control.max}" value="${build.control.value}" data-demo-key="${escape(build.control.key)}">
           ${build.control.actionLabel ? `<div class="blueprint-stim-btns"><button type="button" class="btn btn-primary btn-sm" id="blueprint-stim-action" data-action="${escape(build.control.actionKind || "")}">${escape(build.control.actionLabel)}</button></div>` : ""}
           <small>Use the virtual jar, smoke, heat, weather, or distance controls to see the model respond. No real flame or smoke is used.</small>
         </section>`
      : `<p class="blueprint-demo-control"><strong>Hardware Blueprint:</strong> Inspect the wiring map, power rails, and control code below.</p>`;
    const labAction = build.template
      ? `<a class="btn btn-primary" href="lab.html?template=${encodeURIComponent(build.template)}&mode=3d">🧊 Open Connected 3D Circuit in Lab ↗</a>`
      : `<a class="btn btn-primary" href="lab.html?mode=explore">🔬 Inspect MCU Boards in 3D Lab ↗</a>`;

    detail.hidden = false;
    detail.innerHTML = `<div class="blueprint-detail-visual">${modelView(build)}${controls}<div class="blueprint-safety"><strong>Safety &amp; Smart Checks:</strong> ${escape(build.safety)}</div></div><div class="blueprint-detail-content"><div class="featured-build-meta"><span>${escape(build.level)}</span><span>${escape(build.time)}</span><span>${build.parts.length} Core Parts</span></div><h2>${escape(build.title)}</h2><p>${escape(build.purpose)}</p><h3>Parts &amp; Hardware Roles</h3><div class="blueprint-parts">${build.parts.map((part) => `<div class="blueprint-part"><strong>${escape(part[0])}</strong><span>${escape(part[1])}</span></div>`).join("")}</div><h3>Pin-to-Pin Jumper Wiring</h3><div class="blueprint-wiring-wrap"><table class="blueprint-wiring"><thead><tr><th>MCU Pin / Rail</th><th>Connected To</th><th>Notes</th></tr></thead><tbody>${wiringRows}</tbody></table></div><h3>Key Engineering Principles</h3><div class="blueprint-principles">${build.principles.map((principle) => `<span>${escape(principle)}</span>`).join("")}</div><h3>Reference Firmware Code</h3><p>${escape(build.codeNote)}</p><pre class="blueprint-code"><code>${escape(build.code)}</code></pre><h3>Bench Verification Checklist</h3><div class="blueprint-steps">${build.parts.slice(0, 5).map((part, i) => `<label class="blueprint-step"><input type="checkbox" data-build-step="${i}" ${checks[i] ? "checked" : ""} ${done ? "disabled" : ""}><span><strong>Step ${i + 1}.</strong> ${escape(i === 0 ? `Inspect ${part[0]} pinout and logic voltage (3.3V vs 5V).` : i === 1 ? `Check ${part[0]} supply current & GND continuity.` : i === 2 ? `Wire ${part[0]} cleanly onto breadboard without overlapping pins.` : i === 3 ? `Confirm zero rail shorts before energizing USB.` : `Test sensor stimulus and verify expected Serial + output response.`)}</span></label>`).join("")}</div><h3>Datasheets &amp; Study Resources</h3><div class="blueprint-resource-links">${resourceLinks}</div><div class="blueprint-detail-actions">${labAction}<button type="button" class="btn btn-secondary" id="blueprint-complete" ${done || checks.filter(Boolean).length < Math.min(build.parts.length, 5) ? "disabled" : ""}>${done ? "✓ Completed" : "Mark Build Complete"}</button><button type="button" class="btn btn-ghost" id="blueprint-close">Close</button></div></div>`;

    if (updateHash) history.replaceState(null, "", `#blueprint=${encodeURIComponent(id)}`);
    detail.querySelectorAll("[data-build-step]").forEach((box) => box.addEventListener("change", () => {
      saveStep(id, Number(box.dataset.buildStep), box.checked);
      const all = Array.from(detail.querySelectorAll("[data-build-step]"));
      detail.querySelector("#blueprint-complete").disabled = all.some((input) => !input.checked);
    }));
    detail.querySelectorAll(".blueprint-model").forEach((model) => {
      model.addEventListener("pointermove", (event) => {
        const rect = model.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - .5;
        const y = (event.clientY - rect.top) / rect.height - .5;
        model.style.setProperty("--model-yaw", `${-25 + x * 12}deg`);
        model.style.setProperty("--model-pitch", `${54 - y * 8}deg`);
      });
      model.addEventListener("pointerleave", () => { model.style.removeProperty("--model-yaw"); model.style.removeProperty("--model-pitch"); });
    });

    const range = detail.querySelector("#blueprint-demo-range");
    if (range) range.addEventListener("input", () => updateDemo(build, Number(range.value)));

    const stimBtn = detail.querySelector("#blueprint-stim-action");
    if (stimBtn && range) {
      stimBtn.addEventListener("click", () => {
        const kind = stimBtn.dataset.action;
        if (kind === "jar") {
          const next = Math.min(100, Number(range.value) + 30);
          range.value = String(next);
          updateDemo(build, next);
          const m = detail.querySelector(".blueprint-model");
          m?.classList.add("demo-pouring");
          playWaterDropChime();
          setTimeout(() => m?.classList.remove("demo-pouring"), 1600);
        } else if (kind === "smoke") {
          const lit = Number(range.value) < 600;
          const next = lit ? 790 : 120;
          range.value = String(next);
          updateDemo(build, next);
          stimBtn.textContent = lit ? "💨 Clear Virtual Smoke" : "💨 Add Virtual Smoke";
          if (lit) playPiezoBeep(1480, 220);
        } else if (kind === "thermal") {
          const lit = Number(range.value) < 65;
          const next = lit ? 96 : 24;
          range.value = String(next);
          updateDemo(build, next);
          stimBtn.textContent = lit ? "🌡️ Reset Virtual Heat" : "🌡️ Add Virtual Heat";
          if (lit) playPiezoBeep(1850, 220);
        } else if (kind === "weather" || kind === "rain") {
          const next = kind === "rain" && Number(range.value) >= 55 ? 18 : 88;
          range.value = String(next);
          updateDemo(build, next);
        } else if (kind === "parking") {
          const next = Number(range.value) > 25 ? 12 : 65;
          range.value = String(next);
          updateDemo(build, next);
          if (next < 30) playPiezoBeep(1100, 180);
        } else if (kind === "servo") {
          const next = Number(range.value) > 70 ? 25 : 85;
          range.value = String(next);
          updateDemo(build, next);
        }
      });
    }

    detail.querySelector("#blueprint-complete").addEventListener("click", () => {
      if (done || !window.CircuitPlatform) return;
      window.CircuitPlatform.markComplete("projects", build.id);
      window.CircuitPlatform.showToast(`Saved ${build.title} as complete`);
      renderCounts();
      renderCards();
      openBlueprint(id, false);
    });
    detail.querySelector("#blueprint-close").addEventListener("click", () => { detail.hidden = true; history.replaceState(null, "", location.pathname + location.search); });
    if (build.control) updateDemo(build, build.control.value);
    detail.querySelector(".blueprint-model")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function updateDemo(build, value) {
    const control = build.control;
    if (!control) return;
    const readout = detail.querySelector("#blueprint-demo-readout");
    if (readout) readout.textContent = `${value}${control.unit}`;
    const model = detail.querySelector(".blueprint-model");
    const normalized = Math.max(0, Math.min(1, (value - control.min) / (control.max - control.min)));
    model?.classList.toggle("demo-alarm-active", (control.key === "smoke" && value >= 350) || (control.key === "temperature" && value >= 55) || (control.key === "distance" && value <= 30) || (control.key === "rain" && value > 75));
    model?.classList.toggle("demo-rain-active", control.key === "rain" && value >= 55);
    if (control.key === "water") {
      const fill = model?.querySelector(".demo-water-fill");
      if (fill) { fill.setAttribute("transform", `translate(0 ${30 * (1 - normalized)}) scale(1 ${Math.max(.12, normalized)})`); }
      model?.classList.toggle("demo-water-low", value < 25);
    }
    if (control.key === "pot") {
      const arm = model?.querySelector(".demo-servo-arm");
      if (arm) arm.style.transform = `rotate(${Math.round(-75 + normalized * 150)}deg)`;
    }
  }

  function renderCounts() {
    const done = (window.CircuitPlatform?.getProgress().projects || []).length;
    const el = document.getElementById("proj-completed-count");
    if (el) el.textContent = `${Math.min(done, BUILDS.length)} / ${BUILDS.length}`;
    const count = document.querySelector(".blueprints-count");
    if (count) count.textContent = `${BUILDS.length} guided builds`;
  }

  renderCards();
  renderCounts();
  const hash = location.hash.match(/^#blueprint=(.+)$/);
  if (hash) { const id = decodeURIComponent(hash[1]); if (BUILDS.some((build) => build.id === id)) openBlueprint(id, false); }
  window.addEventListener("hashchange", () => {
    const match = location.hash.match(/^#blueprint=(.+)$/);
    if (match && BUILDS.some((build) => build.id === decodeURIComponent(match[1]))) openBlueprint(decodeURIComponent(match[1]), false);
  });
})();
