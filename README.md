# Deep Cleaner

A cross-platform desktop application for scanning and cleaning unnecessary files from your system, built with Tauri v2, Vite, and Tailwind CSS.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Version](https://img.shields.io/badge/version-0.1.0-green.svg)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg)

## Features

- **Built-in Cleanup Rules** — Pre-defined categories for common junk files:
  - System files: application caches, logs, temp files
  - User files: downloads, desktop clutter, caches
  - Browser caches: Chrome, Edge, Firefox
- **Custom Rules** — Fine-grained control with 10+ configurable sections including developer artifacts (node_modules, Docker, VS Code, Xcode), specific file extensions (.log, .tmp, .bak, .dmp), size thresholds, and scheduled cleanups
- **Safety Profiles** — Choose between Conservative, Balanced, or Maximum Cleanup modes
- **Progress Tracking** — Visual progress bar during scan and clean operations
- **Selective Cleaning** — Review results in a sortable list and choose exactly what to delete
- **Report Generation** — Export cleanup reports for review
- **Custom Window Chrome** — macOS-style traffic light controls with a fully custom titlebar

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop framework | [Tauri v2](https://tauri.app/) |
| Frontend bundler | [Vite v5](https://vitejs.dev/) |
| Styling | [Tailwind CSS v3](https://tailwindcss.com/) |
| Backend | [Rust](https://www.rust-lang.org/) |
| UI logic | Vanilla JavaScript (ES modules) |

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or later
- [Rust](https://rustup.rs/) (stable toolchain)
- [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your platform:
  - **Windows**: Microsoft C++ Build Tools / Visual Studio
  - **macOS**: Xcode Command Line Tools
  - **Linux**: `webkit2gtk`, `libayatana-appindicator` and related packages

## Getting Started

### Install dependencies

```bash
npm install
```

### Run in development mode

```bash
npm run dev        # Vite dev server only (browser preview)
npm run tauri dev  # Full Tauri desktop app with HMR
```

The Tauri dev window listens on `http://localhost:1420`.

### Build for production

```bash
# Current platform
npm run build:desktop

# Specific targets
npm run build:windows   # x86_64 Windows MSVC
npm run build:macos     # Universal macOS (arm64 + x86_64)
npm run build:linux     # x86_64 Linux
```

Build output is placed in `src-tauri/target/release/bundle/`.

## Project Structure

```
deep-cleaner/
├── src/
│   ├── main.js          # UI logic: events, animations, state management
│   └── style.css        # Tailwind + custom component styles
├── src-tauri/
│   ├── src/
│   │   └── main.rs      # Tauri app entry point (Rust backend)
│   ├── capabilities/
│   │   └── default.json # Tauri permission capabilities
│   ├── icons/           # App icons
│   ├── Cargo.toml       # Rust dependencies
│   └── tauri.conf.json  # Tauri window & bundle configuration
├── index.html           # App shell and UI structure
├── vite.config.js       # Vite configuration
├── tailwind.config.js   # Tailwind configuration
└── package.json         # Node scripts and dependencies
```

## Window Configuration

| Property | Value |
|---|---|
| Default size | 1160 × 760 px |
| Minimum size | 920 × 600 px |
| Decorations | Custom (no native titlebar) |
| Background | `#F8F8F6` |
| App identifier | `com.deepcleaner.app` |

## Development Notes

- The frontend uses **ES modules** (`"type": "module"` in package.json).
- Custom titlebar is implemented in HTML/CSS — native window decorations are disabled (`"decorations": false` in `tauri.conf.json`).
- The Rust backend (`main.rs`) is currently minimal boilerplate; system-level scan/clean logic is planned for future implementation.
- Demo file data in `index.html` is static; backend integration will wire up real filesystem results.

## Roadmap

- [ ] Implement Rust backend for actual filesystem scanning
- [ ] Connect frontend results list to real scan output via Tauri commands
- [ ] Add scheduling support (cron-style automatic cleanup)
- [ ] Persist custom rule configurations across sessions
- [ ] Localization / i18n support

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/your-feature`)
3. Commit your changes (`git commit -m 'feat: add your feature'`)
4. Push to the branch (`git push origin feat/your-feature`)
5. Open a Pull Request

## License

This project is licensed under the [MIT License](LICENSE).
