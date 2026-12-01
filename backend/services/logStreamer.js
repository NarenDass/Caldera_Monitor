/**
 * logStreamer.js — STUB (Docker streaming disabled)
 *
 * Docker-based log streaming was removed because the platform no longer uses
 * Docker containers for victim machines. Victims are real VMs (ubuntu, Windows11)
 * that send logs via:
 *   1. UDP Syslog → syslogListener (port 1514)
 *   2. File watcher → logCollector (chokidar on logs/ directory)
 *
 * This module is kept as a no-op so that existing server.js imports don't crash.
 */

function startStreaming(io) {
  console.log('[logStreamer] Docker streaming disabled — using syslog + file watcher instead');
}

function stopStreaming() {
  console.log('[logStreamer] stopStreaming called (no-op)');
}

module.exports = { startStreaming, stopStreaming };
