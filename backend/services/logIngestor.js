const fs = require('fs');
const path = require('path');
const LogEvent = require('../models/LogEvent');
const Target = require('../models/Target');
const DatasetSession = require('../models/DatasetSession');
const Operation = require('../models/Operation');
const { LOG_BASE } = require('../utils/pathGuard');

let globalIo = null;
let sessionCache = { fetchedAt: 0, session: null, runningOp: null };
const TARGET_CACHE_TTL_MS = 10000;
let targetCache = { fetchedAt: 0, list: [] };

function setIo(io) {
  globalIo = io;
}

function invalidateSessionCache() {
  sessionCache.fetchedAt = 0;
}

function parseSeverity(text = '', explicitSeverity = null) {
  if (explicitSeverity && ['info', 'warning', 'error', 'critical', 'debug'].includes(String(explicitSeverity).toLowerCase())) {
    return String(explicitSeverity).toLowerCase();
  }
  const l = String(text).toLowerCase();
  if (l.includes('crit') || l.includes('emerg') || l.includes('alert')) return 'critical';
  if (l.includes('error') || l.includes('err ') || l.includes('.err') || l.includes('fail')) return 'error';
  if (l.includes('warn')) return 'warning';
  if (l.includes('debug')) return 'debug';
  return 'info';
}

function parseOptionalInt(val) {
  if (val === undefined || val === null || val === '') return undefined;
  const n = Number(val);
  return Number.isFinite(n) ? n : undefined;
}

function parseTimestamp(val) {
  if (!val) return new Date();
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

async function getCachedTargets() {
  const now = Date.now();
  if (now - targetCache.fetchedAt < TARGET_CACHE_TTL_MS && targetCache.list.length > 0) {
    return targetCache.list;
  }
  try {
    targetCache = { fetchedAt: now, list: await Target.find().lean() };
  } catch {
    // Keep previous cache on transient DB error
  }
  return targetCache.list;
}

async function getActiveContext() {
  const now = Date.now();
  if (now - sessionCache.fetchedAt < 2000) {
    return sessionCache;
  }
  const [session, runningOp] = await Promise.all([
    DatasetSession.findOne({ status: 'active' }).sort({ startTime: -1 }).lean().catch(() => null),
    Operation.findOne({ status: 'running' }).sort({ startTime: -1 }).lean().catch(() => null),
  ]);
  sessionCache = { fetchedAt: now, session, runningOp };
  return sessionCache;
}

function resolveTargetMetadata(rawEvent, targets, remoteIp) {
  const hostHint = (rawEvent.hostname || rawEvent.host || '').trim();
  const osHint = (rawEvent.operating_system || rawEvent.os || '').toLowerCase();

  let matched = targets.find((t) =>
    (hostHint && t.hostname.toLowerCase() === hostHint.toLowerCase()) ||
    (remoteIp && t.ip === remoteIp)
  );

  if (!matched && hostHint) {
    if (hostHint.toLowerCase().includes('win')) {
      matched = targets.find((t) => t.platform === 'windows');
    } else if (hostHint.toLowerCase().includes('ubuntu') || hostHint.toLowerCase().includes('linux')) {
      matched = targets.find((t) => t.platform === 'linux');
    }
  }

  const hostname = matched ? matched.hostname : (hostHint || (remoteIp ? `host-${remoteIp.replace(/[^a-zA-Z0-9]/g, '_')}` : 'unknown-host'));
  const os = matched ? matched.os : (osHint.includes('win') ? 'Windows VM' : 'Ubuntu VM');

  return { matched, hostname, os };
}

function appendToStructuredDiskLog(event) {
  try {
    const topDir = (event.operating_system || '').toLowerCase().includes('win') ? 'Windows' : 'Linux';
    const category = event.category || 'system';
    const folder = path.join(LOG_BASE, topDir, event.hostname, category);
    fs.mkdirSync(folder, { recursive: true });
    // Store structured JSONL in .jsonl (ignored by file watcher loop to prevent re-ingestion)
    const jsonlPath = path.join(folder, 'events.jsonl');
    fs.appendFileSync(jsonlPath, `${JSON.stringify(event)}\n`, 'utf8');
  } catch {
    // Non-fatal disk write error
  }
}

/**
 * Unified ingestion pipeline for HTTP JSON logs, Sysmon/WinEvent, auditd, and UDP syslog.
 */
async function ingestEvents(rawEvents, options = {}) {
  const list = Array.isArray(rawEvents) ? rawEvents : [rawEvents];
  if (list.length === 0) return [];

  const [targets, activeCtx] = await Promise.all([
    getCachedTargets(),
    getActiveContext(),
  ]);

  const docs = [];
  const touchedTargetIds = new Set();

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const { matched, hostname, os } = resolveTargetMetadata(item, targets, options.remoteIp);
    if (matched?._id) touchedTargetIds.add(String(matched._id));

    const message = item.message || item.msg || item.commandLine || JSON.stringify(item);
    const activeSession = activeCtx.session;
    const activeOp = activeCtx.runningOp;

    let label = item.label || 'unclassified';
    let sessionId = item.sessionId || activeSession?.sessionId || undefined;
    let operationId = item.operationId || (activeSession?.mode === 'attack' ? activeSession.operationId : undefined) || activeOp?.operationId || undefined;

    if (!item.label) {
      if (activeSession?.mode === 'normal') {
        label = 'normal';
        operationId = undefined;
      } else if (item.techniqueId) {
        label = 'attack';
      }
    }

    const doc = {
      timestamp: parseTimestamp(item.timestamp || item.time || item['@timestamp']),
      hostname,
      container: item.container ?? matched?.container ?? '',
      operating_system: os,
      category: item.category || (item.eventId ? 'security' : 'system'),
      severity: parseSeverity(message, item.severity),
      source: item.source || options.defaultSource || 'http-ingest',
      label,
      sessionId,
      operationId,
      linkId: item.linkId || undefined,
      tactic: item.tactic || undefined,
      techniqueId: item.techniqueId ? String(item.techniqueId).toUpperCase() : undefined,
      techniqueName: item.techniqueName || undefined,
      abilityId: item.abilityId || undefined,
      abilityName: item.abilityName || undefined,
      attackCommand: item.attackCommand || undefined,
      eventId: item.eventId !== undefined ? String(item.eventId) : undefined,
      pid: parseOptionalInt(item.pid),
      ppid: parseOptionalInt(item.ppid),
      processName: item.processName || item.image || undefined,
      parentProcessName: item.parentProcessName || item.parentImage || undefined,
      processGuid: item.processGuid || undefined,
      parentProcessGuid: item.parentProcessGuid || undefined,
      commandLine: item.commandLine || undefined,
      user: item.user || undefined,
      message: String(message),
      raw_log_reference: item.raw_log_reference || options.defaultSource || 'http-ingest',
      raw: item.raw || (options.storeRaw ? item : undefined),
    };

    docs.push(doc);
    if (!options.skipDiskWrite) {
      appendToStructuredDiskLog(doc);
    }
  }

  if (docs.length === 0) return [];

  const inserted = await LogEvent.insertMany(docs, { ordered: false }).catch((err) => {
    console.warn('[logIngestor] insertMany partial warning:', err.message);
    return docs;
  });

  if (touchedTargetIds.size > 0) {
    await Target.updateMany(
      { _id: { $in: Array.from(touchedTargetIds) } },
      { $set: { lastSeen: new Date(), status: 'online' } }
    ).catch(() => {});
  }

  if (globalIo) {
    for (const evt of docs) {
      globalIo.to(`logs-${evt.hostname}`).emit('log-event', evt);
      globalIo.to('logs-all').emit('log-event', evt);
    }
  }

  return inserted;
}

module.exports = {
  setIo,
  ingestEvents,
  invalidateSessionCache,
  parseSeverity,
};
