const dgram = require('dgram');
const fs = require('fs');
const path = require('path');
const Target = require('../models/Target');
const LogEvent = require('../models/LogEvent');
const { LOG_BASE } = require('../utils/pathGuard');

let server = null;
let globalIo = null;

function parseSeverity(line) {
  const l = line.toLowerCase();
  if (l.includes('crit') || l.includes('emerg') || l.includes('alert')) return 'critical';
  if (l.includes('err ') || l.includes('.err') || l.includes('fail') || l.includes('error')) return 'error';
  if (l.includes('warn')) return 'warning';
  if (l.includes('debug')) return 'debug';
  return 'info';
}

function startSyslogListener(io, port = 1514) {
  globalIo = io;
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
      // Try to find matching target by IP or fallback
      let target = await Target.findOne({
        $or: [{ ip: remoteIp }, { hostname: remoteIp }]
      });

      let hostname = target ? target.hostname : `host-${remoteIp.replace(/[^a-zA-Z0-9]/g, '_')}`;
      let os = target ? target.os : 'Linux';
      let group = target ? target.group : 'external';

      // Parse syslog format: <134>Nov 25 10:15:00 myhost tag: msg
      let cleanMsg = raw;
      const priMatch = raw.match(/^<(\d{1,3})>(.*)/);
      if (priMatch) {
        cleanMsg = priMatch[2];
      }

      const event = {
        timestamp: new Date(),
        hostname,
        container: target?.container || 'remote',
        operating_system: os,
        category: 'system',
        severity: parseSeverity(cleanMsg),
        source: `udp-syslog://${remoteIp}:${rinfo.port}`,
        message: cleanMsg,
        raw_log_reference: `syslog://${remoteIp}`,
      };

      await LogEvent.create(event).catch(() => {});

      // Append to target syslog file on disk
      try {
        const topDir = (os && os.toLowerCase().includes('win')) ? 'Windows' : 'Linux';
        const folder = path.join(LOG_BASE, topDir, hostname, 'system');
        fs.mkdirSync(folder, { recursive: true });
        fs.appendFileSync(path.join(folder, 'syslog.log'), `${new Date().toISOString()} ${cleanMsg}\n`);
      } catch (e) {}

      // Update target lastSeen
      if (target) {
        await Target.updateOne({ _id: target._id }, { $set: { lastSeen: new Date(), status: 'online' } });
      }

      // Emit live event
      if (globalIo) {
        globalIo.to(`logs-${hostname}`).emit('log-event', event);
        globalIo.to('logs-all').emit('log-event', event);
      }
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
