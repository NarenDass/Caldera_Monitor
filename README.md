<<<<<<< HEAD
# Cyber Attack Emulation & Centralized Log Monitoring Platform

A full-stack red-teaming and blue-teaming platform integrating **MITRE ATT&CK**, **CALDERA C2**, and **Centralized Multi-Platform Log Monitoring** across containerized target hosts (Linux, Windows, macOS, and IoT).

---

## 🌟 Key Architecture & Capabilities

### 1. MITRE ATT&CK Tracker & Execution Matrix
- **Technique Coverage**: Tracks 14 MITRE tactics across 4 victim target nodes (`web-server-01`, `app-server-02`, `db-server-03`, `iot-device-04`).
- **Interactive Coverage Dashboard**: Real-time coverage percentages by target and tactic with Recharts visualization.
- **Technique Deep-Dive**: Expandable sub-techniques, execution history, evidence mapping, and manual status overrides.
- **Attack Launcher**: Integrates with CALDERA REST API to launch adversarial operations against target agent groups (`web`, `app`, `db`, `iot`) with fallback profiles for offline testing.

### 2. Victim Systems Configuration & Orchestration Engine
- **Dynamic Multi-Platform Onboarding**: Easily configure, connect, test, and manage any victim host (Docker, Remote SSH Linux/macOS/IoT, Windows, or Cloud VM).
- **One-Click Deployment Scripts**: Automatic generation of copy-paste one-liners for:
  - Linux / IoT (`curl | bash`)
  - Docker (`docker run -d ...`)
  - Windows (`PowerShell` agent launch)
  - Rsyslog forwarder (`*.* @<HOST>:1514`)
- **Native UDP Syslog Receiver**: Built-in UDP listener on port `1514` to ingest real, authentic syslog streams directly from victim machines without heavy agents.
- **Live Diagnostics**: One-click reachability, latency probe, and container inspection.

### 3. Centralized Log Monitor & File Explorer
- **Multi-OS Target Hierarchy**: Hierarchical folder tree explorer covering:
  - `Linux/` (`victim-web`, `victim-app`, `victim-db`)
  - `Windows/` (`windows-target-01`)
  - `macOS/` (`macos-target-01`)
  - `IoT/` (`victim-iot`)
  - `attack-evidence/` (Reconnaissance, Execution, Privilege Escalation, Credential Access, etc.)
- **Real-Time Streaming**: Live log ingestion via Docker container streams and filesystem event watching (`chokidar`).
- **Dual View Modes**:
  - **Structured Event View**: Sortable, filterable event table with severity, source, technique ID, and expander.
  - **Raw Content View**: Direct inspection of underlying `.log` and `.txt` files on disk with syntax highlighting.
- **Export & Download**: One-click raw log file downloads and JSON export with date/severity filtering.

---

## 🚀 Quick Start Guide

### One-Click Startup (Recommended)
You can launch both the backend and frontend alongside the required Docker containers with a single command:
```powershell
powershell -ExecutionPolicy Bypass -File .\start-platform.ps1
```

### Manual Startup

#### 1. Backend Setup & Startup
```powershell
cd N:\Test_Tool\attack-platform\backend
npm install
npm run dev
```
- Server starts on `http://localhost:3001`
- Seeds MITRE ATT&CK techniques automatically from `backend/data/attack_techniques.json`
- Initializes default targets and starts the centralized log directory watcher
- Auto-ingests initial log events from disk

#### 2. Frontend Setup & Startup
```powershell
cd N:\Test_Tool\attack-platform\frontend
npm install
npm run dev
```
- Open `http://localhost:5173` in your browser.

---

## 🔌 API Endpoints Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check (public) |
| `GET` | `/api/techniques` | Fetch all MITRE techniques with optional filters (`tactic`, `platform`, `status`, `search`) |
| `PATCH` | `/api/techniques/:id/targets/:hostname` | Update technique status for a target |
| `GET` | `/api/stats` | Overall coverage, per-target badges, and tactic coverage data |
| `GET` | `/api/agents` | CALDERA agents and target sync status |
| `GET` | `/api/agents/adversaries` | Available adversary profiles (online or fallback) |
| `POST` | `/api/operations` | Launch an attack operation against target groups |
| `POST` | `/api/operations/:id/correlate` | Correlate operation results with MITRE techniques and evidence |
| `GET` | `/api/logs/files` | Recursive directory tree of centralized log repository |
| `GET` | `/api/logs/files/content` | Read raw log file content from disk |
| `GET` | `/api/logs/events` | Query structured log events with filters (`hostname`, `container`, `severity`, `techniqueId`, `path`) |
| `GET` | `/api/logs/export` | Export filtered logs as downloadable JSON |
=======
# Caldera_Monitor
used to monitor the victim machine logs and mitre caldera attack checklist
>>>>>>> 1c2ad93eeba624f8fda35a4bf52ee3fa0a3b1d12
