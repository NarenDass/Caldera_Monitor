const fs = require('fs');
const path = require('path');
const LogEvent = require('../models/LogEvent');
const Operation = require('../models/Operation');
const DatasetSession = require('../models/DatasetSession');
const calderaService = require('./calderaService');
const { decodeBase64Safe, buildPawMap } = require('./attackCorrelator');
const { DATASET_BASE } = require('../utils/pathGuard');
const { getTacticRank } = require('../utils/tactics');

const CSV_COLUMNS = [
  'timestamp', 'hostname', 'operating_system', 'label', 'sessionId', 'operationId',
  'linkId', 'tactic', 'techniqueId', 'techniqueName', 'abilityName', 'attackCommand',
  'category', 'severity', 'eventId', 'pid', 'ppid', 'processName', 'parentProcessName',
  'commandLine', 'user', 'source', 'message',
];

function sanitizeName(str) {
  return String(str || 'unnamed')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'unnamed';
}

function toCsvCell(val) {
  if (val === undefined || val === null) return '';
  return `"${String(val).replace(/"/g, '""')}"`;
}

function writeJsonl(filePath, events) {
  const content = events.map((e) => JSON.stringify(e)).join('\n') + (events.length ? '\n' : '');
  fs.writeFileSync(filePath, content, 'utf8');
}

function writeCsv(filePath, events) {
  const lines = [CSV_COLUMNS.join(',')];
  for (const e of events) {
    lines.push(CSV_COLUMNS.map((col) => toCsvCell(e[col])).join(','));
  }
  fs.writeFileSync(filePath, lines.join('\n') + '\n', 'utf8');
}

/**
 * Build a full Attack -> Logs breakdown for a given CALDERA operation,
 * showing exactly which Tactic / Technique / Command generated which VM logs.
 */
async function getOperationBreakdown(operationId) {
  const [dbOp, calderaOp, rawLinks, pawMap, logs] = await Promise.all([
    Operation.findOne({ operationId }).lean(),
    calderaService.getOperation(operationId),
    calderaService.getOperationResults(operationId),
    buildPawMap(),
    LogEvent.find({ operationId }).sort({ timestamp: 1 }).lean(),
  ]);

  let links = Array.isArray(rawLinks) ? rawLinks : [];
  if (links.length === 0 && Array.isArray(calderaOp?.chain)) {
    links = calderaOp.chain;
  }

  const attackLogs = logs.filter((l) => l.label === 'attack');
  const backgroundLogs = logs.filter((l) => l.label === 'background');

  // Group attack logs by linkId (or techniqueId + hostname)
  const logsByLink = new Map();
  const logsByTechHost = new Map();
  for (const log of attackLogs) {
    if (log.linkId) {
      if (!logsByLink.has(log.linkId)) logsByLink.set(log.linkId, []);
      logsByLink.get(log.linkId).push(log);
    }
    const thKey = `${log.techniqueId || ''}:${log.hostname || ''}`;
    if (!logsByTechHost.has(thKey)) logsByTechHost.set(thKey, []);
    logsByTechHost.get(thKey).push(log);
  }

  const attackSteps = links.map((link) => {
    const ability = link.ability || {};
    const linkId = link.id || link.unique || `${ability.ability_id}-${link.paw}`;
    const hostname = pawMap.get(link.paw) || link.paw || 'unknown';
    const techniqueId = (ability.technique_id || '').toUpperCase();
    const matchedLogs = logsByLink.get(linkId) || logsByTechHost.get(`${techniqueId}:${hostname}`) || [];

    return {
      linkId,
      paw: link.paw,
      hostname,
      pid: link.pid || null,
      tactic: ability.tactic || 'unknown',
      techniqueId,
      techniqueName: ability.technique_name || '',
      abilityId: ability.ability_id || link.ability_id || '',
      abilityName: ability.name || '',
      command: decodeBase64Safe(link.command || ''),
      output: decodeBase64Safe(link.output || ''),
      status: link.status === 0 ? 'success' : link.status === 1 ? 'failure' : 'running',
      collectTime: link.collect || link.decide || null,
      finishTime: link.finish || null,
      logCount: matchedLogs.length,
      logs: matchedLogs,
    };
  }).sort((a, b) => {
    const rankDiff = getTacticRank(a.tactic) - getTacticRank(b.tactic);
    if (rankDiff !== 0) return rankDiff;
    return new Date(a.collectTime || 0) - new Date(b.collectTime || 0);
  });

  // Also include any attack logs manually/directly tagged without a live CALDERA link
  const linkedIds = new Set(attackSteps.flatMap((s) => s.logs.map((l) => String(l._id))));
  const unlinkedAttackLogs = attackLogs.filter((l) => !linkedIds.has(String(l._id)));

  const byHost = {};
  for (const l of logs) {
    const h = l.hostname || 'unknown';
    if (!byHost[h]) byHost[h] = { attack: 0, background: 0, total: 0 };
    byHost[h].total++;
    if (l.label === 'attack') byHost[h].attack++;
    if (l.label === 'background') byHost[h].background++;
  }

  return {
    operation: dbOp || {
      operationId,
      name: calderaOp?.name || operationId,
      status: calderaOp?.state || 'unknown',
      startTime: calderaOp?.start,
      endTime: calderaOp?.finish,
    },
    counts: {
      total: logs.length,
      attack: attackLogs.length,
      background: backgroundLogs.length,
      byHost,
    },
    attackSteps,
    unlinkedAttackLogs,
    backgroundLogs,
  };
}

/**
 * Save clean per-operation dataset files (JSONL + CSV + CALDERA report) to disk.
 */
async function saveOperationDataset(operationId) {
  const breakdown = await getOperationBreakdown(operationId);
  const opName = sanitizeName(breakdown.operation?.name || operationId);
  const folderName = `${opName}_${sanitizeName(operationId)}`;
  const outDir = path.join(DATASET_BASE, 'operations', folderName);
  fs.mkdirSync(outDir, { recursive: true });

  const allLogs = await LogEvent.find({ operationId }).sort({ timestamp: 1 }).lean();
  const attackLogs = allLogs.filter((l) => l.label === 'attack');
  const backgroundLogs = allLogs.filter((l) => l.label === 'background');
  const win11Attack = attackLogs.filter((l) => (l.operating_system || '').toLowerCase().includes('win') || l.hostname === 'Windows11');
  const ubuntuAttack = attackLogs.filter((l) => (l.operating_system || '').toLowerCase().includes('ubuntu') || l.hostname === 'ubuntu');

  const calderaReport = await calderaService.getOperationReport(operationId);

  fs.writeFileSync(
    path.join(outDir, 'caldera_report.json'),
    JSON.stringify({
      operation: breakdown.operation,
      calderaReport: calderaReport?.error ? null : calderaReport,
      attackSteps: breakdown.attackSteps.map(({ logs, ...meta }) => meta),
    }, null, 2),
    'utf8'
  );

  writeJsonl(path.join(outDir, 'attack_logs.jsonl'), attackLogs);
  writeJsonl(path.join(outDir, 'win11_attack.jsonl'), win11Attack);
  writeJsonl(path.join(outDir, 'ubuntu_attack.jsonl'), ubuntuAttack);
  writeJsonl(path.join(outDir, 'background_during_op.jsonl'), backgroundLogs);
  writeCsv(path.join(outDir, 'dataset.csv'), [...attackLogs, ...backgroundLogs]);

  const summary = {
    operationId,
    operationName: breakdown.operation?.name,
    savedAt: new Date().toISOString(),
    outputDirectory: outDir,
    counts: {
      attackTotal: attackLogs.length,
      win11Attack: win11Attack.length,
      ubuntuAttack: ubuntuAttack.length,
      backgroundDuringOp: backgroundLogs.length,
    },
  };
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2), 'utf8');

  await Operation.updateOne(
    { operationId },
    { $set: { datasetPath: outDir, datasetSavedAt: new Date() } }
  );

  return summary;
}

/**
 * Save a Normal Baseline session dataset to disk.
 */
async function saveNormalBaselineDataset(sessionId) {
  const session = await DatasetSession.findOne({ sessionId }).lean();
  if (!session) throw new Error('Dataset session not found');

  const logs = await LogEvent.find({
    $or: [{ sessionId }, { label: 'normal', timestamp: { $gte: session.startTime, ...(session.endTime ? { $lte: session.endTime } : {}) } }],
  }).sort({ timestamp: 1 }).lean();

  const normalLogs = logs.filter((l) => l.label === 'normal');
  const win11Normal = normalLogs.filter((l) => (l.operating_system || '').toLowerCase().includes('win') || l.hostname === 'Windows11');
  const ubuntuNormal = normalLogs.filter((l) => (l.operating_system || '').toLowerCase().includes('ubuntu') || l.hostname === 'ubuntu');

  const folderName = `${sanitizeName(session.name)}_${sanitizeName(sessionId)}`;
  const outDir = path.join(DATASET_BASE, 'normal', folderName);
  fs.mkdirSync(outDir, { recursive: true });

  writeJsonl(path.join(outDir, 'normal_all.jsonl'), normalLogs);
  writeJsonl(path.join(outDir, 'win11_normal.jsonl'), win11Normal);
  writeJsonl(path.join(outDir, 'ubuntu_normal.jsonl'), ubuntuNormal);
  writeCsv(path.join(outDir, 'normal_dataset.csv'), normalLogs);

  const summary = {
    sessionId,
    name: session.name,
    savedAt: new Date().toISOString(),
    outputDirectory: outDir,
    counts: {
      total: normalLogs.length,
      win11Normal: win11Normal.length,
      ubuntuNormal: ubuntuNormal.length,
    },
  };
  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2), 'utf8');

  await DatasetSession.updateOne(
    { sessionId },
    { $set: { savedPath: outDir, savedAt: new Date() } }
  );

  return summary;
}

module.exports = {
  getOperationBreakdown,
  saveOperationDataset,
  saveNormalBaselineDataset,
};
