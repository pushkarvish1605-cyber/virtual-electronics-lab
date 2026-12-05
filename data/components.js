window.CIRCUIT_COMPONENTS = {
  // --- Passive & Discrete Components ---
  resistor: {
    type: "resistor",
    category: "basic",
    name: "Resistor",
    icon: "〰️",
    sub: "220Ω / Current Limit",
    pins: [
      { id: "p1", label: "Term 1", dx: 0, dy: 0 },
      { id: "p2", label: "Term 2", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [3, 1] },
    defaultProps: { ohms: 220 }
  },
  capacitor: {
    type: "capacitor",
    category: "basic",
    name: "Capacitor",
    icon: "🔋",
    sub: "Ceramic / Electrolytic",
    pins: [
      { id: "pos", label: "+ / Lead 1", dx: 0, dy: 0 },
      { id: "neg", label: "- / Lead 2", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [2, 1] },
    defaultProps: { uF: 100, kind: "electrolytic" }
  },
  transistor: {
    type: "transistor",
    category: "basic",
    name: "NPN Transistor",
    icon: "🔺",
    sub: "2N2222 (E-B-C)",
    pins: [
      { id: "e", label: "E (Emitter)", dx: 0, dy: 0 },
      { id: "b", label: "B (Base)", dx: 1, dy: 0 },
      { id: "c", label: "C (Collector)", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [3, 1.4] },
    defaultProps: { gain: 100, conducting: false }
  },

  // --- Basic Outputs ---
  led: {
    type: "led",
    category: "basic",
    name: "LED",
    icon: "💡",
    sub: "Digital / PWM",
    pins: [
      { id: "an", label: "AN(+)", dx: 0, dy: 0 },
      { id: "cat", label: "CAT(-)", dx: 1, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [1.6, 1.4] },
    defaultProps: { color: "#dc2626", brightness: 0, currentMa: 0 }
  },
  rgb_led: {
    type: "rgb_led",
    category: "basic",
    name: "RGB LED",
    icon: "🌈",
    sub: "3-Channel PWM",
    pins: [
      { id: "r", label: "R", dx: 0, dy: 0 },
      { id: "gnd", label: "GND", dx: 1, dy: 0 },
      { id: "g", label: "G", dx: 2, dy: 0 },
      { id: "b", label: "B", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [3.2, 1.5] },
    defaultProps: { r: 0, g: 0, b: 0 }
  },
  buzzer: {
    type: "buzzer",
    category: "basic",
    name: "Piezo Buzzer",
    icon: "🔊",
    sub: "Tone / Digital",
    pins: [
      { id: "pos", label: "SIG(+)", dx: 0, dy: 0 },
      { id: "neg", label: "GND(-)", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [2.6, 2.6] },
    defaultProps: { active: false, freq: 880 }
  },
  relay: {
    type: "relay",
    category: "basic",
    name: "Relay Module",
    icon: "🔌",
    sub: "AC/DC Switch",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "in", label: "IN", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [5, 3.6] },
    defaultProps: { energized: false }
  },

  // --- Basic Inputs ---
  button: {
    type: "button",
    category: "basic",
    name: "Push Button",
    icon: "🔘",
    sub: "Momentary DIP Switch",
    pins: [
      { id: "sig", label: "1A", dx: 0, dy: 0, group: "a" },
      { id: "sig2", label: "1B", dx: 2, dy: 0, group: "a" },
      { id: "gnd", label: "2A", dx: 0, dy: 3, group: "b" },
      { id: "gnd2", label: "2B", dx: 2, dy: 3, group: "b" }
    ],
    footprint: { straddlesCenter: true, preferredRow: "e", rotatable: true, defaultRot: 0, size: [2.8, 3.5] },
    defaultProps: { pressed: false }
  },
  switch: {
    type: "switch",
    category: "basic",
    name: "Slide Switch",
    icon: "🎚️",
    sub: "Toggle SPDT",
    pins: [
      { id: "vcc", label: "Term 1", dx: 0, dy: 0 },
      { id: "out", label: "COM", dx: 1, dy: 0 },
      { id: "gnd", label: "Term 2", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [2.6, 1.5] },
    defaultProps: { on: false }
  },
  pot: {
    type: "pot",
    category: "basic",
    name: "Potentiometer",
    icon: "🎛️",
    sub: "10kΩ Analog ADC",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "sig", label: "WIPER", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [3.2, 3.2] },
    defaultProps: { value: 50, ohmsTotal: 10000 }
  },
  encoder: {
    type: "encoder",
    category: "basic",
    name: "Rotary Encoder",
    icon: "🔄",
    sub: "Steps + Button",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "clk", label: "CLK", dx: 1, dy: 0 },
      { id: "dt", label: "DT", dx: 2, dy: 0 },
      { id: "sw", label: "SW", dx: 3, dy: 0 },
      { id: "gnd", label: "GND", dx: 4, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.6, 3.6] },
    defaultProps: { steps: 0, pressed: false }
  },

  // --- Sensors ---
  dht11: {
    type: "dht11",
    category: "sensor",
    name: "DHT11 Sensor",
    icon: "🌡️",
    sub: "Blue Temp & Hum",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "data", label: "DATA", dx: 1, dy: 0 },
      { id: "nc", label: "NC", dx: 2, dy: 0 },
      { id: "gnd", label: "GND", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [3.6, 3.8] },
    defaultProps: { temp: 25.0, humidity: 50 }
  },
  dht22: {
    type: "dht22",
    category: "sensor",
    name: "DHT22 Sensor",
    icon: "🌡️",
    sub: "Temp & Humidity",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "data", label: "DATA", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [3.4, 4.0] },
    defaultProps: { temp: 24.5, humidity: 52 }
  },
  ultrasonic: {
    type: "ultrasonic",
    category: "sensor",
    name: "HC-SR04",
    icon: "📡",
    sub: "Ultrasonic Dist",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "trig", label: "TRIG", dx: 1, dy: 0 },
      { id: "echo", label: "ECHO", dx: 2, dy: 0 },
      { id: "gnd", label: "GND", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [8.8, 4.2] },
    defaultProps: { distance: 42 }
  },
  ldr: {
    type: "ldr",
    category: "sensor",
    name: "LDR Photoresistor",
    icon: "☀️",
    sub: "Light Sensor",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "ao", label: "AO", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [2.6, 2.2] },
    defaultProps: { lux: 620 }
  },
  ir_receiver: {
    type: "ir_receiver",
    category: "sensor",
    name: "IR Receiver",
    icon: "📺",
    sub: "TSOP1838 38kHz",
    pins: [
      { id: "out", label: "OUT", dx: 0, dy: 0 },
      { id: "gnd", label: "GND", dx: 1, dy: 0 },
      { id: "vcc", label: "VCC", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [2.6, 2.2] },
    defaultProps: { lastCode: "NONE", lastKey: "", activity: 0 }
  },
  pir: {
    type: "pir",
    category: "sensor",
    name: "PIR Motion",
    icon: "🏃",
    sub: "Motion Sensor",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "out", label: "OUT", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.8, 4.2] },
    defaultProps: { motion: false }
  },
  soil: {
    type: "soil",
    category: "sensor",
    name: "Soil Moisture",
    icon: "🌱",
    sub: "Analog %",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "ao", label: "AO", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [3.4, 5.2] },
    defaultProps: { moisture: 35 }
  },
  mq2: {
    type: "mq2",
    category: "sensor",
    name: "MQ-2 Gas/Smoke",
    icon: "💨",
    sub: "Relative signal demo + digital output",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "ao", label: "AO", dx: 1, dy: 0 },
      { id: "do", label: "DO", dx: 2, dy: 0 },
      { id: "gnd", label: "GND", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.4, 3.6] },
    defaultProps: { ppm: 120 }
  },
  ir_sensor: {
    type: "ir_sensor",
    category: "sensor",
    name: "IR Obstacle",
    icon: "👁️",
    sub: "Digital Detect",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "out", label: "OUT", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [3.6, 3.0] },
    defaultProps: { detected: false }
  },
  mpu6050: {
    type: "mpu6050",
    category: "sensor",
    name: "MPU6050 Gyro",
    icon: "🧭",
    sub: "I2C 6-Axis IMU",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "gnd", label: "GND", dx: 1, dy: 0 },
      { id: "scl", label: "SCL", dx: 2, dy: 0 },
      { id: "sda", label: "SDA", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.2, 3.0] },
    defaultProps: { pitch: 0, roll: 0, yaw: 0 }
  },
  rfid: {
    type: "rfid",
    category: "sensor",
    name: "RFID RC522",
    icon: "💳",
    sub: "SPI Card Reader",
    pins: [
      { id: "vcc", label: "3.3V", dx: 0, dy: 0 },
      { id: "sda", label: "SDA", dx: 1, dy: 0 },
      { id: "sck", label: "SCK", dx: 2, dy: 0 },
      { id: "gnd", label: "GND", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [6.4, 4.6] },
    defaultProps: { lastTag: "NONE" }
  },
  bmp280: {
    type: "bmp280",
    category: "sensor",
    name: "BMP280 Weather Sensor",
    icon: "🌤️",
    sub: "I2C pressure + temperature",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "gnd", label: "GND", dx: 1, dy: 0 },
      { id: "scl", label: "SCL", dx: 2, dy: 0 },
      { id: "sda", label: "SDA", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.4, 3.2] },
    defaultProps: { temp: 23.5, pressure: 1013.2 }
  },
  rain_sensor: {
    type: "rain_sensor",
    category: "sensor",
    name: "Rain Sensor Module",
    icon: "🌧️",
    sub: "Analog wetness + digital trip",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "ao", label: "AO", dx: 1, dy: 0 },
      { id: "do", label: "DO", dx: 2, dy: 0 },
      { id: "gnd", label: "GND", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [5.2, 4.0] },
    defaultProps: { wetness: 28 }
  },
  water_level: {
    type: "water_level",
    category: "sensor",
    name: "Water Level Sensor",
    icon: "💧",
    sub: "Liquid level input demo",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "sig", label: "SIG", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [3.6, 5.0] },
    defaultProps: { level: 48 }
  },
  thermistor: {
    type: "thermistor",
    category: "sensor",
    name: "Thermistor Module",
    icon: "🌡️",
    sub: "Analog heat / temperature",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "ao", label: "AO", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.2, 3.2] },
    defaultProps: { temp: 25 }
  },
  flame_sensor: {
    type: "flame_sensor",
    category: "sensor",
    name: "IR Flame Sensor",
    icon: "🔥",
    sub: "Infrared threshold module",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "ao", label: "AO", dx: 1, dy: 0 },
      { id: "do", label: "DO", dx: 2, dy: 0 },
      { id: "gnd", label: "GND", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.8, 3.4] },
    defaultProps: { flame: false, heatLevel: 12, temp: 26 }
  },
  sound_sensor: {
    type: "sound_sensor",
    category: "sensor",
    name: "Sound / Mic Sensor",
    icon: "🎤",
    sub: "KY-037 Audio Trigger",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "ao", label: "AO", dx: 1, dy: 0 },
      { id: "do", label: "DO", dx: 2, dy: 0 },
      { id: "gnd", label: "GND", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.8, 3.4] },
    defaultProps: { db: 42 }
  },
  hall_sensor: {
    type: "hall_sensor",
    category: "sensor",
    name: "Hall Magnetic Sensor",
    icon: "🧲",
    sub: "A3144 Magnet Switch",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "out", label: "OUT", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [3.6, 2.8] },
    defaultProps: { magnetic: false, gauss: 4 }
  },
  ds18b20: {
    type: "ds18b20",
    category: "sensor",
    name: "DS18B20 Waterproof Temp",
    icon: "🧊",
    sub: "1-Wire Digital ±0.5°C",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "dq", label: "DQ", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.2, 3.4] },
    defaultProps: { temp: 23.8 }
  },
  mq135: {
    type: "mq135",
    category: "sensor",
    name: "MQ-135 Air Quality",
    icon: "🌬️",
    sub: "Broad gas response · needs calibration",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "ao", label: "AO", dx: 1, dy: 0 },
      { id: "do", label: "DO", dx: 2, dy: 0 },
      { id: "gnd", label: "GND", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.8, 3.8] },
    defaultProps: { aqi: 85 }
  },
  ina219: {
    type: "ina219",
    category: "sensor",
    name: "INA219 Current / Power",
    icon: "⚡",
    sub: "I2C 26V 3.2A Shunt",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "gnd", label: "GND", dx: 1, dy: 0 },
      { id: "scl", label: "SCL", dx: 2, dy: 0 },
      { id: "sda", label: "SDA", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.6, 3.4] },
    defaultProps: { busV: 5.02, currentMa: 145, powerMw: 728 }
  },

  // --- Displays & Motors ---
  oled: {
    type: "oled",
    category: "display",
    name: "OLED 128x64",
    icon: "🖥️",
    sub: "I2C SSD1306",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "gnd", label: "GND", dx: 1, dy: 0 },
      { id: "scl", label: "SCL", dx: 2, dy: 0 },
      { id: "sda", label: "SDA", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [5.4, 4.6] },
    defaultProps: { lines: ["CircuitLab OLED", "Ready...", ""] }
  },
  tft: {
    type: "tft",
    category: "display",
    name: "TFT 2.4\" SPI",
    icon: "📱",
    sub: "ILI9341 Color LCD",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "gnd", label: "GND", dx: 1, dy: 0 },
      { id: "cs", label: "CS", dx: 2, dy: 0 },
      { id: "dc", label: "DC", dx: 3, dy: 0 },
      { id: "mosi", label: "MOSI", dx: 4, dy: 0 },
      { id: "sck", label: "SCK", dx: 5, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [7.6, 5.6] },
    defaultProps: { title: "TFT ILI9341", value: "240x320 RGB", bar: 68 }
  },
  lcd1602: {
    type: "lcd1602",
    category: "display",
    name: "LCD 16x2 I2C",
    icon: "📟",
    sub: "2x16 Character",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "gnd", label: "GND", dx: 1, dy: 0 },
      { id: "scl", label: "SCL", dx: 2, dy: 0 },
      { id: "sda", label: "SDA", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [10.4, 4.6] },
    defaultProps: { row1: "CircuitLab 16x2", row2: "System Ready" }
  },
  sevenseg: {
    type: "sevenseg",
    category: "display",
    name: "7-Segment",
    icon: "8️⃣",
    sub: "Digit Display",
    pins: [
      { id: "vcc", label: "VCC", dx: 0, dy: 0 },
      { id: "din", label: "DIN", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [3.2, 4.2] },
    defaultProps: { digit: "0" }
  },
  neopixel: {
    type: "neopixel",
    category: "display",
    name: "NeoPixel Strip",
    icon: "✨",
    sub: "8x WS2812B",
    pins: [
      { id: "vcc", label: "5V", dx: 0, dy: 0 },
      { id: "din", label: "DIN", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [9.4, 1.8] },
    defaultProps: {
      pixels: ["#1a1a1a", "#1a1a1a", "#1a1a1a", "#1a1a1a", "#1a1a1a", "#1a1a1a", "#1a1a1a", "#1a1a1a"]
    }
  },
  servo: {
    type: "servo",
    category: "motor",
    name: "SG90 Servo",
    icon: "⚙️",
    sub: "PWM 0–180°",
    pins: [
      { id: "gnd", label: "GND", dx: 0, dy: 0 },
      { id: "vcc", label: "VCC", dx: 1, dy: 0 },
      { id: "sig", label: "PWM", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [5.4, 3.8] },
    defaultProps: { angle: 90 }
  },
  dcmotor: {
    type: "dcmotor",
    category: "motor",
    name: "DC Motor",
    icon: "🌀",
    sub: "PWM Speed/Dir",
    pins: [
      { id: "in1", label: "IN1", dx: 0, dy: 0 },
      { id: "in2", label: "IN2", dx: 1, dy: 0 },
      { id: "gnd", label: "GND", dx: 2, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.2, 4.2] },
    defaultProps: { speed: 0, dir: 1 }
  },
  stepper: {
    type: "stepper",
    category: "motor",
    name: "Stepper 28BYJ",
    icon: "🔩",
    sub: "Step Angle",
    pins: [
      { id: "vcc", label: "5V", dx: 0, dy: 0 },
      { id: "step", label: "STEP", dx: 1, dy: 0 },
      { id: "dir", label: "DIR", dx: 2, dy: 0 },
      { id: "gnd", label: "GND", dx: 3, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.6, 4.2] },
    defaultProps: { angle: 0, steps: 0 }
  },
  agarbatti: {
    type: "agarbatti",
    category: "sensor",
    name: "Agarbatti (Incense Stick)",
    icon: "🪔",
    sub: "Smoke Stimulus Source",
    pins: [
      { id: "base", label: "BASE", dx: 0, dy: 0 },
      { id: "smoke", label: "SMOKE", dx: 1, dy: 0 }
    ],
    footprint: { straddlesCenter: false, rotatable: true, defaultRot: 0, size: [4.0, 3.2] },
    defaultProps: { lit: true, smokePpm: 780 }
  }
};
