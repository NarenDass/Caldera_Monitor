# Caldera_Monitor — Attack Emulation, Dataset Separation & Log Monitoring Platform

A full-stack MITRE ATT&CK + **CALDERA** monitoring and dataset collection platform for **Windows 11** and **Ubuntu** VMs. Designed to separate **attack logs** from **normal/background logs** per operation and map exactly which attack tactic/technique/command generated which VM logs.

---

## Key Capabilities

### 1. MITRE ATT&CK Tracker & CALDERA Integration
- Tracks 14 MITRE ATT&CK tactics across **Ubuntu VM (`ubuntu`)** and **Windows 11 VM (`Windows11`)**.
- Syncs operations and agents from CALDERA (`CALDERA_URL`, default `http://172.24.16.101:8888`) and resolves agent PAW IDs to VM hostnames.

### 2. Structured Log Ingestion (`Windows 11` + `Ubuntu`)
- **HTTP JSON Ingestion (`POST /api/logs/ingest`)**: Preserves real VM timestamps, `eventId`, `pid`, `ppid`, `processName`, `parentProcessName`, `processGuid`, `parentProcessGuid`, `commandLine`, and `user`.
- **UDP Syslog Receiver (port `1514`)**: Ingests syslog streams directly from Linux/Ubuntu (`rsyslog`) or JSON syslog forwarders.
- **Ready-to-Run VM Forwarders**: Available inside **Victim Config → Setup Script** for Windows 11 (Sysmon + Security + PowerShell) and Ubuntu (`audit.log` + `auth.log` + `syslog`).

### 3. Dataset Separation & Attack-to-Log Mapper (`/dataset`)
- **Normal Baseline Sessions**: Start/stop a normal baseline window (no active CALDERA attacks) to capture and export clean `win11_normal.jsonl`, `ubuntu_normal.jsonl`, and `normal_dataset.csv`.
- **Per-Operation Attack Attribution**: Correlates CALDERA operation links (`pid`, `command`, execution timestamps, and descendant process trees) to tag logs as `attack` (with `tactic`, `techniqueId`, `abilityName`, `attackCommand`) vs. `background` noise during the operation.
- **Tactic → Technique → Command → Generated Logs View**: Expand any executed attack step to inspect the exact Windows 11 and Ubuntu logs it produced, and save clean per-operation folders under `backend/datasets/operations/<op_name>_<op_id>/`.

---

## Quick Start (On Your Laptop with MongoDB Running)

### 1. Backend
```powershell
cd backend
npm install
npm run dev
```
- Runs on `http://localhost:3001`
- Uses `backend/.env` (`MONGODB_URI=mongodb://localhost:27017/attack_platform`, `CALDERA_URL=http://172.24.16.101:8888`)

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```
- Open `http://localhost:5173`

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check |
| `POST` | `/api/logs/ingest` | Ingest structured JSON logs from Win11 / Ubuntu forwarders |
| `GET` | `/api/logs/events` | Query logs with `hostname`, `label`, `operationId`, `techniqueId`, `severity`, `search` |
| `GET` | `/api/logs/export` | Export filtered logs as `jsonl`, `csv`, or `json` |
| `GET` | `/api/operations?sync=true` | List operations (optionally sync from CALDERA) |
| `POST` | `/api/operations/:id/correlate` | Correlate operation links & separate `attack` vs `background` logs |
| `GET` | `/api/dataset/overview` | Dataset label counts, host breakdown, sessions, operations |
| `POST` | `/api/dataset/sessions/start` | Start a `normal` baseline capture session |
| `POST` | `/api/dataset/sessions/:id/stop` | Stop active capture session |
| `POST` | `/api/dataset/sessions/:id/save` | Save normal baseline dataset to `backend/datasets/normal/` |
| `GET` | `/api/dataset/operations/:id/breakdown` | Inspect per-step Attack → Generated Logs mapping |
| `POST` | `/api/dataset/operations/:id/save` | Correlate and save per-operation dataset to `backend/datasets/operations/` |
| `PATCH` | `/api/dataset/logs/:logId/label` | Manually re-label a log (`normal`, `attack`, `background`) |
