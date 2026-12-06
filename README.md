# virtual-electronics-lab

An interactive virtual electronics laboratory (**CircuitLab Studio**) for learning circuits, microcontrollers, and embedded systems through realistic components, breadboard simulations, and hands-on experiments.

**Live Demo:** https://virtual-electronics-labs.netlify.app

## Features
- **Circuit Lab (`lab.html`)**: Built-in virtual breadboard, 3D Three.js circuit viewer, microcontroller explorer (`ESP32`, `Arduino Uno`, `ESP8266`, `RPi Pico`), drag-and-drop components (including sensors, actuators, displays, and virtual tools like Agarbatti smoke & Water Jar), live simulation, and safety/fire-risk checks.
- **Learning Path (`learning.html`, `fundamentals.html`, `concepts.html`)**: Structured electronics fundamentals, MCU concepts, verified datasheets/flowcharts (`assets/flowcharts/`), and knowledge-check quizzes.
- **Coding Lab (`codelab.html`)**: Guided coding experiments and progressive challenges from beginner to advanced.
- **Projects & Progress (`projects.html`, `progress.html`)**: Guided hardware projects and browser/local mastery tracking.

## Running Locally
Start the local backend server using PowerShell:
```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```
Or using Node.js:
```bash
node serve.js
```
Then open `http://127.0.0.1:8765/` in your browser.

## Deploying on Netlify
This project works as a static site (`publish = "."` configured in `netlify.toml`), falling back automatically to browser `localStorage` for saved circuits and progress.
