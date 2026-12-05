(function () {
  "use strict";

  const sets = {
    moderate: [
      { q: "A button uses INPUT_PULLUP. What does the pin usually read while the button is not pressed?", options: ["LOW", "HIGH", "A changing analog value", "It becomes an output"], answer: 1, why: "The internal pull-up holds the input HIGH. Pressing a button wired to GND pulls it LOW, so the logic is active-low." },
      { q: "Why put a resistor in series with a small indicator LED?", options: ["To set the LED color", "To limit current and protect the LED and GPIO", "To turn digital output into I2C", "To increase the board voltage"], answer: 1, why: "An LED needs current limiting. The resistor value depends on the supply, LED forward voltage, and desired current." },
      { q: "What range does a 10-bit ADC produce?", options: ["0–255", "0–512", "0–1023", "0–4095"], answer: 2, why: "A 10-bit converter has 2¹⁰ distinct codes: 0 through 1023. The ESP32 ADC is commonly configured at a different resolution." },
      { q: "A DHT22 read fails when code polls it many times per second. What should you check first?", options: ["Reduce the read rate to the sensor's supported interval", "Change the board clock to 1 MHz", "Remove the data wire", "Set the GPIO to analog output"], answer: 0, why: "DHT22 readings should be spaced out (commonly at least about 2 seconds). Also verify the exact module wiring and its data-line pull-up." },
      { q: "PWM dimming changes average LED brightness mainly by changing…", options: ["the GPIO logic voltage", "the duty cycle", "the I2C address", "the ADC resolution"], answer: 1, why: "PWM rapidly switches the output. Duty cycle is the fraction of each cycle spent HIGH and controls average delivered power." },
      { q: "You power an HC-SR04 from 5V and connect ECHO to an ESP32. What is the safer wiring choice?", options: ["Connect ECHO directly to any GPIO", "Use a suitable divider or level shifter on ECHO", "Connect ECHO to 3V3", "Use a longer jumper wire"], answer: 1, why: "A common HC-SR04 ECHO output can be 5V, while ESP32 GPIO is 3.3V logic. Check your module and reduce the signal level before the input." },
      { q: "Several I2C devices can normally share which wires?", options: ["SDA and SCL, when addresses and voltage are compatible", "MOSI and MISO only", "One unique clock wire per device", "Any two GPIO pins with no pull-ups"], answer: 0, why: "I2C devices share SDA and SCL. Each device needs a non-conflicting address and compatible logic voltage; pull-ups are also required." },
      { q: "A servo makes an MCU reset as it starts moving. What is a sensible next check?", options: ["Use the signal pin as the servo power source", "Check current needs and consider a separate rated supply with shared ground", "Remove the ground wire", "Increase the code delay"], answer: 1, why: "Servos can draw current spikes. The power source must meet the servo's needs, and a separate supply generally needs a common ground with the MCU signal." },
      { q: "Why can millis()-based timing help when a sketch must read a button while blinking?", options: ["It avoids waiting inside a blocking delay", "It makes every pin analog", "It removes the need for a loop", "It doubles CPU frequency"], answer: 0, why: "A blocking delay pauses the main loop. Elapsed-time checks with millis() let the sketch keep checking other inputs." },
      { q: "Why calibrate an analog soil sensor before calling a reading a moisture percentage?", options: ["The ADC always measures percent directly", "Probe, soil, supply, and sensor differences change the raw range", "Calibration increases GPIO voltage", "Soil sensors use a fixed I2C address"], answer: 1, why: "The ADC returns a raw count, not a universal moisture percentage. Measure reference dry and wet conditions for the chosen sensor and setup." },
      { q: "Why does an MQ-2 or MQ-135 gas/smoke module draw noticeable current and warm up to ~40–60°C?", options: ["Its SnO₂ chemiresistive bead contains an internal heating coil that needs 5V", "It uses an internal ultrasonic transducer", "Because Serial.begin() heats the pin", "It regulates the battery"], answer: 0, why: "MOX sensors like MQ-2 heat a tin-dioxide sensing layer so combustible gas/smoke molecules react reliably at its surface. Never power the heater from a GPIO pin." },
      { q: "In an HC-SR04 ultrasonic module, how is raw echo pulse duration `us` (in microseconds) converted to centimeters?", options: ["us * 2", "us / 58 (or us * 0.0343 / 2)", "analogRead(ECHO) / 10", "us * 100"], answer: 1, why: "Sound travels ~343 m/s (0.0343 cm/us). Because the wave makes a round trip to the obstacle and back, dividing total round-trip microseconds by ~58 gives one-way cm." },
      { q: "You power a servo from an external 5V battery while powering the Arduino from USB. Which extra wire is essential for servo pulses to work?", options: ["A short between 5V and 3.3V", "Connect external battery GND to Arduino GND (common reference)", "Connect servo VCC to A0", "Remove TX and RX wires"], answer: 1, why: "PWM control voltage only has meaning relative to a shared reference potential. Without common ground between MCU and servo supply, the signal floats erratically." },
      { q: "If Serial Monitor shows garbled characters like `⸮x!@` immediately on boot, what is the first thing to verify?", options: ["Baud rate mismatch between Serial.begin(...) and Serial Monitor", "Resistor color bands are reversed", "The LED anode is connected to PWM", "Flash memory is full"], answer: 0, why: "Asynchronous UART has no clock wire; both transmitter and receiver must agree on identical bit timing (e.g. 9600 or 115200 baud)." },
      { q: "Why do capacitive soil moisture probes typically outlast bare copper resistive probes in wet pots?", options: ["Capacitive probes measure dielectric permittivity through insulation with no exposed copper electrolysis", "Capacitive probes heat the water away", "Resistive probes output I2C instead of analog", "Capacitive probes use 24V AC"], answer: 0, why: "DC current through wet exposed metal tracks causes galvanic corrosion and copper leaching within weeks. Solder-mask-coated capacitive probes avoid electrochemical decay." }
    ],
    advanced: [
      { q: "On a classic ESP32, what is special about GPIO34–GPIO39?", options: ["They are input-only and lack internal pull-up/down resistors", "They are 5V tolerant outputs", "They only work for I2C", "They are all connected to the onboard LED"], answer: 0, why: "On the original ESP32, GPIO34–39 are input-only and do not provide internal pull-up or pull-down resistors. Verify the exact chip and module variant." },
      { q: "A variable is updated in an interrupt handler and read in the main loop. What does volatile do?", options: ["Makes multi-byte access automatically atomic", "Tells the compiler the value may change outside normal flow", "Prevents electrical noise", "Turns the variable into a hardware register"], answer: 1, why: "volatile prevents some compiler caching assumptions. It does not make a multi-byte read or write atomic; use the platform's critical-section or atomic pattern where needed." },
      { q: "Which is a sound debounce approach for a mechanical button?", options: ["Accept every edge as a new press", "Require the input to remain stable for a short interval", "Add a 1 kΩ resistor across the switch", "Sample only once at boot"], answer: 1, why: "A switch can bounce between states for a few milliseconds. A stable-time check or suitable hardware filter avoids multiple false transitions." },
      { q: "Two I2C sensors have the same fixed address. What should you investigate?", options: ["Use an I2C multiplexer or a configurable-address variant", "Swap SDA and SCL", "Increase the serial baud rate", "Connect both devices to separate grounds"], answer: 0, why: "Devices with the same address conflict on one bus. A mux or a device variant with another address can separate them." },
      { q: "A 5V sensor output drives an ESP32 GPIO directly. What should happen before testing?", options: ["Check the sensor output and use a suitable level shifter or divider if it can exceed the GPIO limit", "Assume all GPIOs accept 5V", "Add a capacitor only", "Change the code to INPUT_PULLUP"], answer: 0, why: "ESP32 GPIO is not generally 5V tolerant. Software cannot make an over-voltage input safe; confirm the exact output range and level-shift it." },
      { q: "An NTC thermistor is read with an ADC. Why are calibration values needed?", options: ["Resistance-temperature response and circuit values set the conversion", "NTC sensors output a universal Celsius number", "The ADC cannot read resistance", "Calibration is only needed for digital sensors"], answer: 0, why: "An NTC's resistance changes nonlinearly with temperature. The divider resistor, ADC behavior, and sensor beta/curve determine the conversion." },
      { q: "A firmware loop occasionally hangs while waiting for a sensor. What improves resilience?", options: ["A bounded timeout and a defined error/recovery path", "An infinite wait until data arrives", "More Serial prints inside the wait", "Disable all safety checks"], answer: 0, why: "Bounded waits let the program recover, report a fault, and keep other time-sensitive work running." },
      { q: "What is a safe default when a robot controller boots or loses its sensor link?", options: ["Keep motor outputs disabled until checks pass", "Drive every motor at full speed", "Reuse the last command forever", "Set all pins to HIGH"], answer: 0, why: "A fail-safe startup and link-loss state should move the system to a known low-risk condition, such as disarming motor outputs." },
      { q: "An ESP32 resets when Wi-Fi transmits and a motor starts. Which explanation is most plausible?", options: ["The supply or wiring may not handle peak current and voltage drop", "The PWM frequency is always too low", "The I2C address is invalid", "The ADC is 10-bit"], answer: 0, why: "Radio bursts and motors can create substantial current transients. Check the regulator, supply headroom, grounding, decoupling, and motor-driver path." },
      { q: "A MOSFET switches a small inductive DC load. What protection is commonly required across the load?", options: ["A correctly rated flyback diode for a DC coil/load", "A second GPIO in parallel", "A 10 kΩ resistor across the MCU supply", "An I2C pull-up"], answer: 0, why: "An inductive load can create a high voltage spike when switched off. A suitably rated flyback path protects the switching device; follow the load and driver design." },
      { q: "On ESP32, what happens if an analog sensor is connected to ADC2 (e.g., GPIO12 or GPIO25) while Wi-Fi is active?", options: ["Wi-Fi radio blocks ADC2 access and reads fail or glitch", "ADC2 switches automatically to 16-bit resolution", "Wi-Fi speed doubles", "GPIO switches into 5V tolerant mode"], answer: 0, why: "On classic ESP32 silicon, ADC2 is shared with the Wi-Fi RF subsystem. Move analog sensors to ADC1 (GPIO32–GPIO39) whenever Wi-Fi is enabled." },
      { q: "Per TI App Note SLVA704, why can using an overly large I2C pull-up resistor (e.g. 100 kΩ on a long bus) corrupt 400 kHz Fast Mode communication?", options: ["Slow RC rise time t_r = 0.8473 · Rp · Cb violates I2C logic-HIGH threshold before the clock edge", "The SDA wire becomes an inductor that burns out the MCU", "Pull-ups only work on SPI buses", "Large resistors lower the slave address"], answer: 0, why: "With bus capacitance Cb and high Rp, rising edges stay rounded too long, violating the 300 ns Fast-Mode rise-time spec. Typical 3.3V pull-ups sit around 2.2 kΩ–4.7 kΩ." },
      { q: "A FreeRTOS task tight-loops without delay() or vTaskDelay(). What system failure frequently follows on ESP32?", options: ["Task Watchdog Timer (TWDT) resets the MCU because the IDLE task is starved", "I2C address changes to 0x00", "UART baud drops by half", "ADC sampling becomes differential"], answer: 0, why: "Every CPU core's IDLE task must run periodically to feed the Task Watchdog Timer. Yield via vTaskDelay(), blocking queues, or event groups." },
      { q: "Why should a 100 nF ceramic decoupling capacitor sit as close as possible to an MCU's VCC/GND pins?", options: ["It provides a low-inductance local charge reservoir for nanosecond digital switching transients", "It converts 5V DC directly to 3.3V DC", "It increases Serial.print() speed", "It debounces mechanical buttons on other boards"], answer: 0, why: "Long wires add inductance that resists sudden di/dt current spikes from CMOS gates or RF TX bursts, causing local voltage droop (brown-out)." },
      { q: "You want crisp hardware PWM on ESP32 using the LEDC peripheral while keeping loop() busy with sensors. Why does hardware PWM still stay rock-steady?", options: ["Timer comparators toggle the pin hardware autonomously without CPU intervention each cycle", "analogWrite() disables interrupts forever", "The Serial buffer caches PWM edges", "GPIO switches to analog DAC voltage"], answer: 0, why: "Once duty and frequency registers are configured, dedicated timer hardware updates the output waveform at exact microsecond precision independently of loop()." }
    ]
  };

  const STORAGE_KEY = "circuitlab_knowledge_checks_v1";
  const stage = document.getElementById("quiz-stage");
  const progress = document.getElementById("quiz-progress");
  const tabs = Array.from(document.querySelectorAll(".quiz-tab"));
  if (!stage || !progress || !tabs.length) return;

  let scores = {};
  try { scores = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch (_) { scores = {}; }
  let level = "moderate";
  let index = 0;
  let answers = [];
  let selections = [];
  let checked = false;

  const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const advancedUnlocked = () => true;

  function updateTabs() {
    const advTotal = sets.advanced.length;
    const modTotal = sets.moderate.length;
    const advanced = document.getElementById("quiz-tab-advanced");
    if (advanced) {
      advanced.disabled = false;
      advanced.setAttribute("aria-label", `High / Advanced questions, ${advTotal} questions`);
      advanced.innerHTML = `High / Advanced <span>${advTotal}</span>${scores.advanced !== undefined ? ` · best ${scores.advanced}/${advTotal}` : ""}`;
    }
    const moderate = document.getElementById("quiz-tab-moderate");
    if (moderate) {
      moderate.innerHTML = `Moderate <span>${modTotal}</span>${scores.moderate !== undefined ? ` · best ${scores.moderate}/${modTotal}` : ""}`;
    }
  }

  function render() {
    updateTabs();
    tabs.forEach((tab) => {
      const active = tab.dataset.level === level;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    const questions = sets[level];
    progress.textContent = `${level === "moderate" ? "Moderate" : "Advanced"} · ${index < questions.length ? `Question ${index + 1} of ${questions.length}` : "Complete"}`;

    if (index >= questions.length) {
      const score = answers.filter(Boolean).length;
      const best = Number(scores[level] || 0);
      if (score > best || scores[level] === undefined) scores[level] = score;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(scores)); } catch (_) {}
      try { window.CircuitPlatform?.saveQuizScore?.(`codelab_${level}`, score, questions.length); } catch (_) {}
      updateTabs();
      const passMark = Math.ceil(questions.length * 0.7);
      const passed = score >= passMark;
      stage.innerHTML = `<div class="quiz-result"><strong>${score} / ${questions.length}</strong><h3>${passed ? "Lovely work — strong engineering judgment." : "Good practice. Try another round."}</h3><p>${level === "moderate" ? (passed ? "You cleared the Moderate set! Try High / Advanced next." : `Review the explanations and revisit experiments to strengthen weak spots (target ${passMark}+ / ${questions.length}).`) : (passed ? "You handled the deeper embedded design choices well." : "The advanced questions are meant to stretch you. Review the explanations and try again.")}</p><button type="button" class="btn btn-primary" data-quiz-restart>Try this level again</button></div>`;
      stage.querySelector("[data-quiz-restart]").addEventListener("click", () => { index = 0; answers = []; selections = []; checked = false; render(); });
      return;
    }

    const item = questions[index];
    const percent = index / questions.length * 100;
    const picked = selections[index];
    const feedback = checked ? `<div class="quiz-feedback ${picked === item.answer ? "correct" : "incorrect"}" role="status"><strong>${picked === item.answer ? "Correct." : `Not quite. The best answer is ${String.fromCharCode(65 + item.answer)}.`}</strong> ${escape(item.why)}</div>` : "";
    stage.innerHTML = `<div class="quiz-meta"><span>${level === "moderate" ? "BUILD ON YOUR BASICS" : "ENGINEERING JUDGMENT"}</span><span>${index + 1} / ${questions.length}</span></div><div class="quiz-meter" aria-label="Quiz progress"><span style="width:${percent}%"></span></div><h3 class="quiz-question">${escape(item.q)}</h3><fieldset class="quiz-options" ${checked ? "disabled" : ""}><legend class="visually-hidden">Choose one answer</legend>${item.options.map((option, i) => `<label class="quiz-option"><input type="radio" name="quiz-answer" value="${i}" ${picked === i ? "checked" : ""} ${checked ? "disabled" : ""}><span><strong>${String.fromCharCode(65 + i)}.</strong> ${escape(option)}</span></label>`).join("")}</fieldset>${feedback}<div class="quiz-actions"><span class="quiz-score">${answers.filter((answer) => answer === true).length} correct so far</span><button type="button" class="btn ${checked ? "btn-primary" : "btn-secondary"}" id="quiz-action">${checked ? (index === questions.length - 1 ? "See my score" : "Next question →") : "Check answer"}</button></div>`;
    const action = stage.querySelector("#quiz-action");
    action.addEventListener("click", () => {
      if (!checked) {
        const selected = stage.querySelector("input[name='quiz-answer']:checked");
        if (!selected) {
          progress.textContent = "Choose an answer to continue";
          return;
        }
        const answer = Number(selected.value);
        answers[index] = answer === item.answer;
        selections[index] = answer;
        checked = true;
        render();
      } else {
        index += 1;
        checked = false;
        render();
      }
    });
  }

  tabs.forEach((tab) => tab.addEventListener("click", () => {
    if (tab.disabled) return;
    level = tab.dataset.level;
    index = 0;
    answers = [];
    selections = [];
    checked = false;
    render();
  }));
  render();
})();
