require('dotenv').config();
const { connectDB } = require('./config/db');
const Docker = require('dockerode');
const fs = require('fs');
const path = require('path');
const LogEvent = require('./models/LogEvent');

const docker = new Docker({ socketPath: '//./pipe/docker_engine' });

const TARGETS = [
  {
    name: 'victim-web',
    hostname: 'web-server-01',
    os: 'Alpine Linux',
    relPath: 'Linux/victim-web/system/syslog.log'
  },
  {
    name: 'victim-app',
    hostname: 'app-server-02',
    os: 'Alpine Linux',
    relPath: 'Linux/victim-app/system/syslog.log'
  },
  {
    name: 'victim-db',
    hostname: 'db-server-03',
    os: 'Alpine Linux',
    relPath: 'Linux/victim-db/system/syslog.log'
  },
  {
    name: 'victim-iot',
    hostname: 'iot-device-04',
    os: 'Alpine Linux',
    relPath: 'IoT/victim-iot/system/syslog.log'
  },
];

function parseSyslogPriority(line) {
  const l = line.toLowerCase();
  if (l.includes('.emerg') || l.includes('.alert') || l.includes('.crit')) return 'critical';
  if (l.includes('.err') || l.includes('cannot open') || l.includes('failed')) return 'error';
  if (l.includes('.warn')) return 'warning';
  if (l.includes('.debug')) return 'debug';
  return 'info';
}

function parseSyslogTimestamp(line) {
  // Format: "YYYY-MM-DD HH:MM:SS"
  const match = line.match(/^(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})/);
  if (match) {
    const d = new Date(match[1].replace(' ', 'T') + 'Z');
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
}

async function getContainerSyslog(containerName) {
  try {
    const container = docker.getContainer(containerName);
    const exec = await container.exec({
      Cmd: ['cat', '/var/log/messages'],
      AttachStdout: true,
      AttachStderr: true,
    });
    const stream = await exec.start();

    return new Promise((resolve) => {
      let raw = '';
      stream.on('data', (chunk) => {
        // Docker header: skip if chunk contains multiplex header, or keep plain text
        raw += chunk.toString('utf8');
      });
      stream.on('end', () => {
        // Clean any binary headers (bytes 0-7) if present in lines
        const cleanLines = raw
          .split('\n')
          .map((line) => line.replace(/^[\x00-\x1F\x7F-\x9F]+/, '').trim())
          .filter((line) => line.length > 0 && /^\d{4}-\d{2}-\d{2}/.test(line));
        resolve(cleanLines);
      });
      stream.on('error', () => resolve([]));
    });
  } catch (err) {
    console.warn(`[sync] Could not read /var/log/messages from ${containerName}:`, err.message);
    return [];
  }
}

async function syncActualSyslogs() {
  await connectDB();

  // 1. Delete attack-evidence directory if exists
  const attackEvidencePath = path.resolve('N:/Test_Tool/attack-platform/logs/attack-evidence');
  if (fs.existsSync(attackEvidencePath)) {
    fs.rmSync(attackEvidencePath, { recursive: true, force: true });
    console.log('[+] Removed attack-evidence folder completely');
  }

  // 2. Clear old LogEvent documents from MongoDB
  const del = await LogEvent.deleteMany({});
  console.log(`[+] Cleared ${del.deletedCount} old log events from DB`);

  const LOG_ROOT = path.resolve('N:/Test_Tool/attack-platform/logs');
  let totalSaved = 0;

  for (const t of TARGETS) {
    console.log(`[*] Fetching real syslog from ${t.name}...`);
    const lines = await getContainerSyslog(t.name);

    if (lines.length === 0) {
      console.warn(`[!] No lines returned from ${t.name}`);
      continue;
    }

    // Write real syslog to disk file
    const filePath = path.join(LOG_ROOT, t.relPath);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, lines.join('\n') + '\n', 'utf8');
    console.log(`[+] Saved ${lines.length} lines of real syslog to ${t.relPath}`);

    // Ingest into MongoDB LogEvent
    const events = lines.map((line) => ({
      timestamp: parseSyslogTimestamp(line),
      hostname: t.hostname,
      container: t.name,
      operating_system: t.os,
      category: 'system',
      severity: parseSyslogPriority(line),
      source: t.relPath.replace(/\\/g, '/'),
      message: line,
      raw_log_reference: filePath.replace(/\\/g, '/'),
    }));

    await LogEvent.insertMany(events, { ordered: false });
    totalSaved += events.length;
  }

  console.log(`\n[SUCCESS] Ingested ${totalSaved} actual system logs from all victim containers into database!`);
  process.exit(0);
}

syncActualSyslogs().catch((err) => {
  console.error('[!] Fatal error:', err);
  process.exit(1);
});
