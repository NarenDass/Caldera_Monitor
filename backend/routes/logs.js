const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { guardPath, LOG_BASE } = require('../utils/pathGuard');
const LogEvent = require('../models/LogEvent');
const { ingestExistingLogFiles } = require('../services/logCollector');
const { ingestEvents } = require('../services/logIngestor');

// Recursively build directory tree
function buildTree(dirPath) {
  const name = path.basename(dirPath);
  const stat = fs.statSync(dirPath);
  if (stat.isFile()) {
    return { name, path: dirPath, type: 'file', size: stat.size };
  }
  let children = [];
  try {
    children = fs.readdirSync(dirPath).map((child) =>
      buildTree(path.join(dirPath, child))
    );
  } catch {}
  return { name, path: dirPath, type: 'directory', children };
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildEventFilter(query) {
  const {
    hostname, container, severity, techniqueId, tactic,
    label, operationId, sessionId, category,
    search, startTime, endTime, path: filterPath, source,
  } = query;

  const filter = {};
  if (hostname) filter.hostname = { $regex: `^${escapeRegex(hostname)}$`, $options: 'i' };
  if (container) filter.container = container;
  if (category) filter.category = category;
  if (severity) filter.severity = severity;
  if (techniqueId) filter.techniqueId = String(techniqueId).toUpperCase();
  if (tactic) filter.tactic = tactic;
  if (label) filter.label = label;
  if (operationId) filter.operationId = operationId;
  if (sessionId) filter.sessionId = sessionId;

  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ message: rx }, { commandLine: rx }, { processName: rx }, { abilityName: rx }];
  }

  if (source) {
    filter.source = { $regex: escapeRegex(source), $options: 'i' };
  } else if (filterPath) {
    // Only filter by file path when selecting a specific .log/.txt file; folders filter via hostname/category
    const normalized = filterPath.replace(/\\/g, '/');
    const rel = path.relative(path.resolve(LOG_BASE), path.resolve(filterPath)).replace(/\\/g, '/');
    const parts = rel.split('/').filter((p) => p && p !== '.');
    if (/\.(log|txt|jsonl|json)$/i.test(normalized)) {
      if (parts.length >= 2 && !filter.hostname) {
        filter.hostname = { $regex: `^${escapeRegex(parts[1])}$`, $options: 'i' };
      }
      if (parts.length >= 3 && !filter.category && ['system', 'security', 'process', 'network', 'application', 'attack-evidence'].includes(parts[2])) {
        filter.category = parts[2];
      }
    } else if (parts.length > 0) {
      if (parts.length >= 2 && !filter.hostname) {
        filter.hostname = { $regex: `^${escapeRegex(parts[1])}$`, $options: 'i' };
      }
      if (parts.length >= 3 && !filter.category && ['system', 'security', 'process', 'network', 'application', 'attack-evidence'].includes(parts[2])) {
        filter.category = parts[2];
      }
    }
  }

  if (startTime || endTime) {
    filter.timestamp = {};
    if (startTime) filter.timestamp.$gte = new Date(startTime);
    if (endTime) filter.timestamp.$lte = new Date(endTime);
  }

  return filter;
}

function toCsvValue(val) {
  if (val === undefined || val === null) return '';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

// GET /api/logs/files
router.get('/files', (req, res) => {
  try {
    const rootDir = path.resolve(LOG_BASE);
    fs.mkdirSync(rootDir, { recursive: true });
    const tree = buildTree(rootDir);
    res.json(tree);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/logs/files/content?path=...
router.get('/files/content', (req, res) => {
  try {
    const requestedPath = req.query.path;
    if (!requestedPath) return res.status(400).json({ error: 'path query parameter required' });

    const resolved = guardPath(requestedPath);
    const stat = fs.statSync(resolved);

    if (!stat.isFile()) return res.status(400).json({ error: 'Not a file' });
    if (stat.size > 2 * 1024 * 1024) return res.status(413).json({ error: 'File too large (max 2MB)' });

    const content = fs.readFileSync(resolved, 'utf8');
    res.json({ path: resolved, size: stat.size, content });
  } catch (err) {
    if (err.message === 'Path traversal detected') return res.status(403).json({ error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// POST /api/logs/ingest - Structured ingestion from Win11 (Sysmon/EventLog) & Ubuntu (auditd/syslog)
router.post('/ingest', async (req, res) => {
  try {
    const payload = Array.isArray(req.body) ? req.body : (req.body?.events || req.body);
    const remoteIp = req.ip?.replace(/^::ffff:/, '');
    const inserted = await ingestEvents(payload, {
      remoteIp,
      defaultSource: 'http-ingest',
    });
    res.status(201).json({
      ingested: inserted.length,
      message: `Ingested ${inserted.length} structured log event(s)`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/logs/events
router.get('/events', async (req, res) => {
  try {
    const { limit = 100, skip = 0 } = req.query;
    const filter = buildEventFilter(req.query);

    const [events, total] = await Promise.all([
      LogEvent.find(filter)
        .sort({ timestamp: -1 })
        .skip(Number(skip))
        .limit(Number(limit)),
      LogEvent.countDocuments(filter),
    ]);

    res.json({ total, count: events.length, events });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/logs/collect
router.post('/collect', async (req, res) => {
  try {
    const { hostname } = req.body;
    await ingestExistingLogFiles();
    const filter = hostname ? { hostname } : {};
    const count = await LogEvent.countDocuments(filter);
    res.json({
      message: 'Log ingestion triggered',
      hostname: hostname || 'all',
      totalEventsInDb: count,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/logs/export
router.get('/export', async (req, res) => {
  try {
    const format = (req.query.format || 'json').toLowerCase();
    const filter = buildEventFilter(req.query);
    const events = await LogEvent.find(filter).sort({ timestamp: 1 }).limit(50000).lean();

    if (format === 'jsonl') {
      const filename = `log-export-${Date.now()}.jsonl`;
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Type', 'application/x-ndjson');
      const body = events.map((e) => JSON.stringify(e)).join('\n') + (events.length ? '\n' : '');
      return res.send(body);
    }

    if (format === 'csv') {
      const filename = `log-export-${Date.now()}.csv`;
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Type', 'text/csv');
      const headers = [
        'timestamp', 'hostname', 'operating_system', 'label', 'operationId',
        'tactic', 'techniqueId', 'abilityName', 'category', 'severity',
        'eventId', 'pid', 'ppid', 'processName', 'commandLine', 'user', 'source', 'message',
      ];
      const rows = [headers.join(',')];
      for (const e of events) {
        rows.push(headers.map((h) => toCsvValue(e[h])).join(','));
      }
      return res.send(rows.join('\n'));
    }

    const filename = `log-export-${Date.now()}.json`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/json');
    res.json({ exported: events.length, timestamp: new Date(), events });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
