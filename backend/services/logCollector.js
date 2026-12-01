const Docker = require('dockerode');
const LogEvent = require('../models/LogEvent');

const CONTAINERS = [
  { name: 'victim-web',  hostname: 'web-server-01', os: 'Alpine Linux', group: 'web'  },
  { name: 'victim-app',  hostname: 'app-server-02', os: 'Alpine Linux', group: 'app'  },
  { name: 'victim-db',   hostname: 'db-server-03',  os: 'Alpine Linux', group: 'db'   },
  { name: 'victim-iot',  hostname: 'iot-device-04', os: 'Alpine Linux', group: 'iot'  },
];

function getDocker() {
  // Windows named pipe
  return new Docker({ socketPath: '//./pipe/docker_engine' });
}

function parseSeverity(line) {
  const l = line.toLowerCase();
  if (l.includes('crit') || l.includes('emerg') || l.includes('alert')) return 'critical';
  if (l.includes('error') || l.includes('err ') || l.includes('fail')) return 'error';
  if (l.includes('warn')) return 'warning';
  if (l.includes('debug')) return 'debug';
  return 'info';
}

async function collectDockerLogs(containerName, hostname, os, category) {
  const docker = getDocker();
  try {
    const container = docker.getContainer(containerName);
    const logsBuffer = await container.logs({
      stdout: true,
      stderr: true,
      tail: 100,
      timestamps: true,
    });

    const rawLogs = logsBuffer.toString('utf8');
    const lines = rawLogs.split('\n').filter(Boolean);
    const events = [];

    for (const line of lines) {
      // Docker multiplexes: strip first 8-byte header
      const stripped = line.length > 8 ? line.slice(8) : line;
      const msg = stripped.trim();
      if (!msg) continue;

      events.push({
        timestamp: new Date(),
        hostname,
        container: containerName,
        operating_system: os,
        category: category || 'system',
        severity: parseSeverity(msg),
        source: 'docker',
        message: msg,
        raw_log_reference: `docker://${containerName}`,
      });
    }

    if (events.length > 0) {
      await LogEvent.insertMany(events, { ordered: false });
      console.log(`[logCollector] Stored ${events.length} events from ${containerName}`);
    }
    return events;
  } catch (err) {
    console.error(`[logCollector] Error collecting from ${containerName}:`, err.message);
    return [];
  }
}

async function collectAllContainerLogs() {
  for (const c of CONTAINERS) {
    await collectDockerLogs(c.name, c.hostname, c.os, 'system');
  }
}

// File watcher using chokidar
function watchLogFiles(io) {
  const chokidar = require('chokidar');
  const { LOG_BASE } = require('../utils/pathGuard');
  const fs = require('fs');

  const watcher = chokidar.watch(LOG_BASE, {
    persistent: true,
    ignoreInitial: true,
    awaitWriteFinish: { stabilityThreshold: 500, pollInterval: 100 },
  });

  const processFile = async (filePath) => {
    try {
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) return;

      const normalized = filePath.replace(/\\/g, '/');
      let hostname = 'file-watcher';
      let container = 'host';
      let os = 'Unknown';
      let category = 'system';
      let techniqueId = null;

      if (normalized.toLowerCase().includes('ubuntu')) {
        container = ''; hostname = 'ubuntu'; os = 'Ubuntu VM';
      } else if (normalized.toLowerCase().includes('windows11') || normalized.toLowerCase().includes('windows')) {
        container = ''; hostname = 'Windows11'; os = 'Windows VM';
      }

      if (normalized.includes('/network/')) category = 'network';
      else if (normalized.includes('/security/')) category = 'security';
      else if (normalized.includes('/process/')) category = 'process';
      else if (normalized.includes('/application/')) category = 'application';
      else if (normalized.includes('attack-evidence')) category = 'attack-evidence';

      const techMatch = normalized.match(/T\d{4}(\.\d{3})?/i);
      if (techMatch) techniqueId = techMatch[0].toUpperCase();

      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n').filter(Boolean).slice(-20);

      for (const line of lines) {
        const msg = line.trim();
        if (!msg) continue;

        const event = {
          timestamp: new Date(),
          hostname,
          container,
          operating_system: os,
          category,
          severity: parseSeverity(msg),
          source: normalized,
          techniqueId,
          message: msg,
          raw_log_reference: normalized,
        };

        await LogEvent.create(event).catch(() => {});
        if (io) {
          io.to(`logs-${hostname}`).emit('log-event', event);
          io.to('logs-all').emit('log-event', event);
        }
      }
    } catch (e) {
      // Ignore read errors
    }
  };

  watcher.on('add', processFile);
  watcher.on('change', processFile);

  return watcher;
}

// Ingest existing log files on disk if DB is empty
async function ingestExistingLogFiles() {
  try {
    const count = await LogEvent.countDocuments();
    if (count > 0) {
      console.log(`[logCollector] ${count} events already exist in database`);
      return;
    }
    const { LOG_BASE } = require('../utils/pathGuard');
    const fs = require('fs');
    const path = require('path');

    function scan(dir) {
      let files = [];
      if (!fs.existsSync(dir)) return files;
      for (const item of fs.readdirSync(dir)) {
        const p = path.join(dir, item);
        if (fs.statSync(p).isDirectory()) {
          files = files.concat(scan(p));
        } else if (p.endsWith('.log') || p.endsWith('.txt')) {
          files.push(p);
        }
      }
      return files;
    }

    const allFiles = scan(LOG_BASE);
    const events = [];

    for (const filePath of allFiles) {
      const normalized = filePath.replace(/\\/g, '/');
      let hostname = 'file-watcher';
      let container = 'host';
      let os = 'Unknown';
      let category = 'system';
      let techniqueId = null;

      if (normalized.toLowerCase().includes('ubuntu')) {
        container = ''; hostname = 'ubuntu'; os = 'Ubuntu VM';
      } else if (normalized.toLowerCase().includes('windows11') || normalized.toLowerCase().includes('windows')) {
        container = ''; hostname = 'Windows11'; os = 'Windows VM';
      }

      if (normalized.includes('/network/')) category = 'network';
      else if (normalized.includes('/security/')) category = 'security';
      else if (normalized.includes('/process/')) category = 'process';
      else if (normalized.includes('/application/')) category = 'application';
      else if (normalized.includes('attack-evidence')) category = 'attack-evidence';

      const techMatch = normalized.match(/T\d{4}(\.\d{3})?/i);
      if (techMatch) techniqueId = techMatch[0].toUpperCase();

      const content = fs.readFileSync(filePath, 'utf8');
      const lines = content.split('\n').filter(Boolean);

      for (const line of lines) {
        const msg = line.trim();
        if (!msg) continue;
        events.push({
          timestamp: new Date(),
          hostname,
          container,
          operating_system: os,
          category,
          severity: parseSeverity(msg),
          source: normalized,
          techniqueId,
          message: msg,
          raw_log_reference: normalized,
        });
      }
    }

    if (events.length > 0) {
      await LogEvent.insertMany(events, { ordered: false });
      console.log(`[logCollector] Ingested ${events.length} initial log events`);
    }
  } catch (err) {
    console.error('[logCollector] Failed to ingest existing logs:', err.message);
  }
}

async function syncContainerSyslogs(io) {
  const docker = getDocker();
  const fs = require('fs');
  const path = require('path');
  const { LOG_BASE } = require('../utils/pathGuard');

  for (const c of CONTAINERS) {
    try {
      const container = docker.getContainer(c.name);
      const exec = await container.exec({
        Cmd: ['cat', '/var/log/messages'],
        AttachStdout: true,
        AttachStderr: true,
      });
      const stream = await exec.start();

      let raw = '';
      stream.on('data', (chunk) => { raw += chunk.toString('utf8'); });
      await new Promise((resolve) => stream.on('end', resolve));

      const lines = raw
        .split('\n')
        .map((line) => line.replace(/^[\x00-\x1F\x7F-\x9F]+/, '').trim())
        .filter((line) => line.length > 0 && /^\d{4}-\d{2}-\d{2}/.test(line));

      if (lines.length > 0) {
        const folder = c.group === 'iot'
          ? path.join(LOG_BASE, 'IoT', c.name, 'system')
          : path.join(LOG_BASE, 'Linux', c.name, 'system');

        fs.mkdirSync(folder, { recursive: true });
        const filePath = path.join(folder, 'syslog.log');
        fs.writeFileSync(filePath, lines.join('\n') + '\n', 'utf8');

        const events = lines.map((line) => ({
          timestamp: new Date(),
          hostname: c.hostname,
          container: c.name,
          operating_system: c.os,
          category: 'system',
          severity: parseSeverity(line),
          source: filePath.replace(/\\/g, '/'),
          message: line,
          raw_log_reference: filePath.replace(/\\/g, '/'),
        }));

        await LogEvent.insertMany(events, { ordered: false }).catch(() => {});
        console.log(`[logCollector] Synced ${lines.length} real syslog entries from ${c.name}`);
      }
    } catch (e) {
      console.warn(`[logCollector] Could not sync syslog from ${c.name}:`, e.message);
    }
  }
}

module.exports = {
  collectDockerLogs,
  collectAllContainerLogs,
  watchLogFiles,
  ingestExistingLogFiles,
  syncContainerSyslogs,
  CONTAINERS,
};
