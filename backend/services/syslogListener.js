const dgram = require('dgram');
const fs = require('fs');
const path = require('path');
const { LOG_BASE } = require('../utils/pathGuard');
const { ingestEvents, setIo } = require('./logIngestor');

let server = null;

function parseSyslogLine(raw) {
  let cleanMsg = raw;
  const priMatch = raw.match(/^<(\d{1,3})>(.*)/);
  if (priMatch) {
    cleanMsg = priMatch[2].trim();
  }

  // Extract optional ISO timestamp at the beginning of the syslog payload
  let timestamp;
  const isoMatch = cleanMsg.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\s+(.*)$/);
  if (isoMatch) {
    timestamp = isoMatch[1];
    cleanMsg = isoMatch[2];
  }

  // Attempt best-effort extraction of pid/process from standard syslog tag `proc[1234]:`
  let processName;
  let pid;
  const tagMatch = cleanMsg.match(/(?:^|\s)([a-zA-Z0-9_.\-/]+)\[(\d+)\]:/);
  if (tagMatch) {
    processName = tagMatch[1];
    pid = Number(tagMatch[2]);
  }

  return { cleanMsg, timestamp, processName, pid };
}

function startSyslogListener(io, port = 1514) {
  setIo(io);
  if (server) return server;

  server = dgram.createSocket('udp4');

  server.on('error', (err) => {
    console.error('[syslogListener] UDP Error:', err.message);
  });

  server.on('message', async (msg, rinfo) => {
    try {
      const raw = msg.toString('utf8').trim();
      if (!raw) return;

      const remoteIp = rinfo.address;
      const { cleanMsg, timestamp, processName, pid } = parseSyslogLine(raw);

      // Support JSON syslog payloads too (e.g. from rsyslog/fluent-bit/winlogbeat)
      let eventPayload;
      if (cleanMsg.startsWith('{')) {
        try {
          eventPayload = JSON.parse(cleanMsg);
        } catch {
          eventPayload = null;
        }
      }

      if (!eventPayload) {
        eventPayload = {
          timestamp,
          processName,
          pid,
          category: cleanMsg.toLowerCase().includes('sudo') || cleanMsg.toLowerCase().includes('sshd') || cleanMsg.toLowerCase().includes('auth')
            ? 'security'
            : 'system',
          source: `udp-syslog://${remoteIp}:${rinfo.port}`,
          message: cleanMsg,
          raw_log_reference: `syslog://${remoteIp}`,
        };
      }

      await ingestEvents(eventPayload, {
        remoteIp,
        defaultSource: `udp-syslog://${remoteIp}:${rinfo.port}`,
        skipDiskWrite: true,
      });

      // Keep human-readable syslog.log on disk for Raw Content view
      try {
        const isWin = (eventPayload.operating_system || '').toLowerCase().includes('win');
        const topDir = isWin ? 'Windows' : 'Linux';
        const hostDir = eventPayload.hostname || `host-${remoteIp.replace(/[^a-zA-Z0-9]/g, '_')}`;
        const folder = path.join(LOG_BASE, topDir, hostDir, 'system');
        fs.mkdirSync(folder, { recursive: true });
        fs.appendFileSync(path.join(folder, 'syslog.log'), `${new Date().toISOString()} ${cleanMsg}\n`);
      } catch {}
    } catch (e) {
      console.warn('[syslogListener] Error handling packet:', e.message);
    }
  });

  server.bind(port, '0.0.0.0', () => {
    console.log(`[syslogListener] Syslog UDP Receiver listening on port ${port}`);
  });

  return server;
}

function stopSyslogListener() {
  if (server) {
    server.close();
    server = null;
  }
}

module.exports = { startSyslogListener, stopSyslogListener };
