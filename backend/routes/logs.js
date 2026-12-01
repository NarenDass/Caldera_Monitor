const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { guardPath, LOG_BASE } = require('../utils/pathGuard');
const LogEvent = require('../models/LogEvent');
const Target = require('../models/Target');
const { ingestExistingLogFiles } = require('../services/logCollector');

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
  } catch (e) {}
  return { name, path: dirPath, type: 'directory', children };
}

// GET /api/logs/files
router.get('/files', (req, res) => {
  try {
    const tree = buildTree(path.resolve(LOG_BASE));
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
    if (stat.size > 1024 * 1024) return res.status(413).json({ error: 'File too large (max 1MB)' });

    const content = fs.readFileSync(resolved, 'utf8');
    res.json({ path: resolved, size: stat.size, content });
  } catch (err) {
    if (err.message === 'Path traversal detected') return res.status(403).json({ error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// GET /api/logs/events
router.get('/events', async (req, res) => {
  try {
    const {
      hostname, container, severity, techniqueId,
      search, limit = 100, skip = 0, startTime, endTime, path: filterPath, source,
    } = req.query;

    const filter = {};
    if (hostname) filter.hostname = hostname;
    if (container) filter.container = container;
    if (severity) filter.severity = severity;
    if (techniqueId) filter.techniqueId = techniqueId;
    if (search) filter.message = { $regex: search, $options: 'i' };
    if (source) {
      filter.source = { $regex: source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    } else if (filterPath) {
      const normalized = filterPath.replace(/\\/g, '/');
      const baseName = path.basename(filterPath);
      filter.$or = [
        { source: { $regex: normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
        { raw_log_reference: { $regex: baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
      ];
    }
    if (startTime || endTime) {
      filter.timestamp = {};
      if (startTime) filter.timestamp.$gte = new Date(startTime);
      if (endTime) filter.timestamp.$lte = new Date(endTime);
    }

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
// Triggers a manual re-scan of log files on disk and ingests any new entries
router.post('/collect', async (req, res) => {
  try {
    const { hostname } = req.body;

    // Re-ingest log files from disk (file watcher covers live changes;
    // this endpoint handles on-demand manual refresh)
    await ingestExistingLogFiles();

    // Count how many events exist for the requested hostname (or overall)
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
    const {
      hostname, container, severity, techniqueId,
      startTime, endTime,
    } = req.query;

    const filter = {};
    if (hostname) filter.hostname = hostname;
    if (container) filter.container = container;
    if (severity) filter.severity = severity;
    if (techniqueId) filter.techniqueId = techniqueId;
    if (startTime || endTime) {
      filter.timestamp = {};
      if (startTime) filter.timestamp.$gte = new Date(startTime);
      if (endTime) filter.timestamp.$lte = new Date(endTime);
    }

    const events = await LogEvent.find(filter).sort({ timestamp: -1 }).limit(10000);
    const filename = `log-export-${Date.now()}.json`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/json');
    res.json({ exported: events.length, timestamp: new Date(), events });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
