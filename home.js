(function () {
  "use strict";

  const SHOWCASE_BOARDS = {
    esp32: {
      badge: "ESP32 DEVKIT V1 · 3.3V",
      img: "assets/boards/esp32.jpg",
      spec1: "Dual-Core 240 MHz",
      spec2: "18× ADC · Wi-Fi + BLE",
      name: "ESP32 DevKit V1 (30-Pin)",
      desc: "Xtensa Dual-Core 240 MHz microcontroller with integrated Wi-Fi/BLE, 12-bit ADCs, hardware I2C/SPI/UART, and 3.3V logic rails."
    },
    arduino_uno: {
      badge: "ARDUINO UNO R3 · 5.0V",
      img: "assets/boards/arduino-uno-pcb.svg",
      spec1: "ATmega328P 16 MHz",
      spec2: "14× GPIO · 6× 10-bit ADC",
      name: "Arduino Uno Rev3",
      desc: "Classic 5V 8-bit AVR board with ATmega16U2 USB bridge, barrel jack regulator, and rugged 20mA-rated breadboard header sockets."
    },
    esp8266: {
      badge: "ESP8266 NODEMCU · 3.3V",
      img: "assets/boards/esp8266.webp",
      spec1: "Tensilica L106 80/160 MHz",
      spec2: "2.4 GHz Wi-Fi · PCB Antenna",
      name: "ESP8266 NodeMCU v1.0",
      desc: "Compact breadboard-friendly Wi-Fi microcontroller with AMS1117 3.3V regulator, CP2102 USB-UART chip, and golden meandering PCB antenna."
    },
    pico: {
      badge: "RASPBERRY PI PICO · 3.3V",
      img: "assets/boards/raspberry-pi-pico.jpeg",
      spec1: "RP2040 Dual Cortex-M0+ 133 MHz",
      spec2: "PIO State Machines · 12-bit ADC",
      name: "Raspberry Pi Pico",
      desc: "Dual-core ARM Cortex-M0+ chip featuring flexible PIO hardware peripherals, buck-boost SMPS power, and castellated breadboard headers."
    }
  };

  document.addEventListener("DOMContentLoaded", function () {
    if (window.CircuitPlatform) {
      window.CircuitPlatform.renderNav("home");
      const stats = window.CircuitPlatform.getStats();
      const percent = Math.max(0, Math.min(100, Number(stats.percent) || 0));
      const meter = document.getElementById("home-progress-bar");
      const fill = document.getElementById("home-progress-fill");
      const percentLabel = document.getElementById("home-progress-percent");
      const countLabel = document.getElementById("home-progress-count");
      const summary = document.getElementById("progress-summary");
      if (meter) meter.setAttribute("aria-valuenow", String(percent));
      if (fill) fill.style.width = percent + "%";
      if (percentLabel) percentLabel.textContent = percent + "%";
      if (countLabel) countLabel.textContent = stats.completedItems + " of " + stats.totalItems + " items";
      if (summary) summary.textContent = stats.completedItems ? "Nice work—your completed modules & builds are saved locally." : "Start with a guided project or coding lab; progress saves automatically.";
    }

    // Hero Hardware Switcher
    const heroImg = document.getElementById("hero-hw-img");
    const heroBadge = document.getElementById("hero-hw-badge");
    const heroSpec1 = document.getElementById("hero-hw-spec1");
    const heroSpec2 = document.getElementById("hero-hw-spec2");
    const heroThumbs = document.querySelectorAll(".hw-thumb");
    heroThumbs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const info = SHOWCASE_BOARDS[btn.dataset.hw];
        if (!info) return;
        heroThumbs.forEach((b) => b.classList.toggle("active", b === btn));
        if (heroImg) { heroImg.src = info.img; heroImg.alt = `${info.name} microcontroller board`; }
        if (heroBadge) heroBadge.textContent = info.badge;
        if (heroSpec1) heroSpec1.textContent = info.spec1;
        if (heroSpec2) heroSpec2.textContent = info.spec2;
      });
    });

    // Lower Board Band Switcher
    const bandBtns = document.querySelectorAll("[data-board-card]");
    const bandImg = document.getElementById("band-board-img");
    const bandName = document.getElementById("band-board-name");
    const bandDesc = document.getElementById("band-board-desc");
    bandBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const info = SHOWCASE_BOARDS[btn.dataset.boardCard];
        if (!info) return;
        bandBtns.forEach((b) => b.classList.toggle("active", b === btn));
        if (bandImg) { bandImg.src = info.img; bandImg.alt = `${info.name} hardware board`; }
        if (bandName) bandName.textContent = info.name;
        if (bandDesc) bandDesc.textContent = info.desc;
      });
    });
  });
})();
