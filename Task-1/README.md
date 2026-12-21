# Task-1: Temperature Converter — Dynamic Environmental Window

A lightweight, zero-dependency Temperature Converter where a locked living-room window composition smoothly transitions across **7 temperature-driven weather states**, from thick freezing frost and icicles to blazing molten glass.

## Features

### Temperature Converter
* **Three Fixed Unit Boxes** side by side for **Celsius (°C)**, **Fahrenheit (°F)**, and **Kelvin (K)**—edit any box to convert the other two instantly as you type.
* Accurate C/F/K conversion formulas supporting decimals and negative temperatures.
* Minimal **Clear** button to reset all three fields at once.
* Quick-jump temperature presets in the top bar (`−100°C`, `−15°C`, `5°C`, `20°C`, `32°C`, `48°C`, `120°C`).
* Blocks physically impossible temperatures below absolute zero (`−273.15°C` / `−459.67°F` / `0 K`, with floating-point tolerance so `−459.67°F` is accepted).
* Runs 100% client-side with zero external dependencies or backend API calls.

### Dynamic Environmental Background (7 States)
All four living-room window reference images (`clear.jpg`, `cold.jpg`, `ice.jpg`, `heat.jpg`) share the exact same camera angle, window mullions, furniture, and room layout, smoothly cross-faded via continuous keyframe interpolation in both directions:

| State | Range | Visual Atmosphere |
| :--- | :--- | :--- |
| **Extreme Freezing** | `−273°C to −30°C` | Thick frost, intricate ice crystals, icicles, progressive corner frost growth & drifting snow |
| **Freezing Cold** | `−30°C to 0°C` | Gradually forming frost, snowy exterior, cool blue lighting |
| **Cold** | `0°C to 12°C` | Water condensation beads, sliding droplets with wet trails, soft edge fog, muted blue-grey light |
| **Comfortable** | `12°C to 25°C` | Clear glass, warm calm interior lighting, balanced neutral palette |
| **Warm** | `25°C to 38°C` | Slight haze, golden-orange sunlight glow |
| **Extreme Heat** | `38°C to 60°C` | Intense orange sunlight, subtle SVG heat-wave displacement, rising embers |
| **Apocalyptic Heat** | `60°C and above` | Molten-glass window appearance, warping reflections, strong heat haze, dense embers |

> *Note:* Visual state ranges are artistic design categories rather than literal material melting points.

### Engineering & Design Highlights
* **Clean Modular Structure:** Pure conversion math in `conversion.js`, 7-state mapping and ambient animation engine in `environment.js`, and UI bindings in `script.js`.
* **CSS Variables & Smooth Transitions:** Opacities, color grading filters, tint, fog, haze, accent color, and the bottom spectrum marker are driven through CSS custom properties.
* **Performance & Accessibility:** Pauses `requestAnimationFrame` automatically when idle (Comfortable range), respects `prefers-reduced-motion`, and applies SVG heat displacement strictly to the molten background layer so typography stays sharp.
* **Responsive Glassmorphism UI:** Floating semi-transparent dark panels keep the living-room scene visible across desktop and mobile viewports.

## Project Structure
* `index.html` — Locked scene layers, SVG heat-warp filter, top presets, 3-box converter panel, and bottom status bar
* `style.css` — Glassmorphism theme, transitions, responsive layout, and spectrum bar
* `conversion.js` — Pure C/F/K conversion helpers, formatting, and absolute-zero validation
* `environment.js` — 7-state mapping, continuous keyframe interpolator, and ambient canvas effects
* `script.js` — UI event handlers syncing the three unit boxes, presets, and environment engine
* `assets/` — Pixel-matched living-room window images (`clear.jpg`, `cold.jpg`, `ice.jpg`, `heat.jpg`)
* `server.py` / `start_temp_calc.bat` — Minimal local static file server launcher (ES modules require HTTP rather than `file://`)

## System Requirements
* **Python:** Version 3.6 or higher (standard library only, no third-party packages)
* **Web Browser:** Any modern browser (Chrome, Edge, Firefox, Safari)
* **Operating System:** Windows, macOS, or Linux

## How to Run
1. Open a terminal inside the `Task-1` directory.
2. Start the local static server (opens automatically at `http://localhost:8000`):

   **On Windows (CMD / PowerShell):**
   ```bat
   cd Task-1
   start_temp_calc.bat
   ```

   **On macOS / Linux:**
   ```bash
   cd Task-1
   python3 server.py
   ```
