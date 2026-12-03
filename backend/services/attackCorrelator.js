const calderaService = require('./calderaService');
const Execution = require('../models/Execution');
const Technique = require('../models/Technique');
const Evidence = require('../models/Evidence');
const Target = require('../models/Target');
const Operation = require('../models/Operation');
const LogEvent = require('../models/LogEvent');

let globalIo = null;

function setIo(io) {
  globalIo = io;
}

function parseCalderaDate(val, fallback = null) {
  if (!val) return fallback;
  if (val instanceof Date) return val;
  const s = String(val).trim();
  // CALDERA often returns naive UTC strings like "2026-12-03T10:30:00" or "2026-12-03 10:30:00"
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(s)) {
    return new Date(`${s.replace(' ', 'T')}Z`);
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

function mapResult(status) {
  if (status === 0) return 'success';
  if (status === 1) return 'failure';
  return 'unknown';
}

function decodeBase64Safe(val) {
  if (!val || typeof val !== 'string') return '';
  try {
    const decoded = Buffer.from(val, 'base64').toString('utf8');
    // Heuristic: if decoded is mostly printable ASCII/UTF-8 and re-encodes similarly, return decoded
    if (/^[\x09\x0A\x0D\x20-\x7E\u00A0-\uFFFF]+$/.test(decoded)) {
      return decoded;
    }
    return val;
  } catch {
    return val;
  }
}

async function buildPawMap() {
  const pawMap = new Map();
  const dbTargets = await Target.find().lean();
  for (const t of dbTargets) {
    if (t.calderaPaw && t.hostname) {
      pawMap.set(t.calderaPaw, t.hostname);
    }
  }

  const agents = await calderaService.getAgents();
  if (Array.isArray(agents)) {
    for (const a of agents) {
      if (a.paw && a.host) {
        pawMap.set(a.paw, a.host);
      }
    }
  }
  return pawMap;
}

function extractCommandKeywords(cmd) {
  if (!cmd) return [];
  const cleaned = cmd.replace(/["'`|;&><()]/g, ' ').trim();
  const tokens = cleaned.split(/\s+/).filter((t) => t.length >= 4);
  const stopWords = new Set(['echo', 'true', 'false', 'null', 'exit', 'bash', 'powershell', 'cmd.exe']);
  const meaningful = tokens.filter((t) => !stopWords.has(t.toLowerCase()));
  return meaningful.slice(0, 4);
}

function matchesLinkSeed(evt, linkMeta, startMs, endMs) {
  const evtMs = new Date(evt.timestamp).getTime();
  if (evtMs < startMs || evtMs > endMs) return false;

  if (linkMeta.pid && (evt.pid === linkMeta.pid || evt.ppid === linkMeta.pid)) {
    return true;
  }

  const haystack = `${evt.commandLine || ''} ${evt.message || ''} ${evt.processName || ''}`.toLowerCase();
  if (linkMeta.command && linkMeta.command.length >= 5) {
    const exactCmd = linkMeta.command.trim().toLowerCase();
    if (haystack.includes(exactCmd)) return true;
  }

  if (linkMeta.keywords.length > 0) {
    const hitCount = linkMeta.keywords.filter((kw) => haystack.includes(kw.toLowerCase())).length;
    if (hitCount >= Math.min(2, linkMeta.keywords.length)) return true;
  }

  return false;
}

/**
 * Correlate a CALDERA operation:
 * 1) Sync link execution statuses to Execution & Technique (resolving PAW -> VM hostname).
 * 2) Separate VM logs in the operation window into `attack` (with exact tactic/technique/command)
 *    vs `background` (unrelated OS noise during the operation).
 */
async function correlateOperation(operationId) {
  console.log(`[attackCorrelator] Correlating operation: ${operationId}`);

  const [calderaOp, rawLinks, dbOp, pawMap] = await Promise.all([
    calderaService.getOperation(operationId),
    calderaService.getOperationResults(operationId),
    Operation.findOne({ operationId }),
    buildPawMap(),
  ]);

  let links = Array.isArray(rawLinks) ? rawLinks : [];
  if (links.length === 0 && Array.isArray(calderaOp?.chain)) {
    links = calderaOp.chain;
  }

  if (links.length === 0 && rawLinks?.error && calderaOp?.error) {
    console.warn('[attackCorrelator] Cannot fetch operation from CALDERA:', rawLinks.error);
    return { error: rawLinks.error };
  }

  // Ensure Operation record exists in MongoDB
  const opStart = parseCalderaDate(calderaOp?.start, dbOp?.startTime || new Date(Date.now() - 15 * 60 * 1000));
  const opEnd = parseCalderaDate(calderaOp?.finish, new Date());

  if (!dbOp && calderaOp && !calderaOp.error) {
    await Operation.create({
      operationId,
      name: calderaOp.name || `Operation ${operationId}`,
      adversaryId: calderaOp.adversary?.adversary_id,
      adversaryName: calderaOp.adversary?.name,
      groups: [calderaOp.group || 'red'],
      status: calderaOp.state || 'finished',
      startTime: opStart,
      endTime: calderaOp.finish ? parseCalderaDate(calderaOp.finish) : undefined,
      calderaResponse: calderaOp,
    });
  } else if (dbOp && calderaOp && !calderaOp.error) {
    dbOp.status = calderaOp.state || dbOp.status;
    dbOp.adversaryName = calderaOp.adversary?.name || dbOp.adversaryName;
    if (calderaOp.finish) dbOp.endTime = parseCalderaDate(calderaOp.finish);
    await dbOp.save();
  }

  const results = [];
  const parsedLinks = [];
  const hostnamesInOp = new Set();

  for (const link of links) {
    const ability = link.ability || {};
    const paw = link.paw;
    const hostname = pawMap.get(paw) || paw || 'unknown-host';
    hostnamesInOp.add(hostname);

    const abilityId = ability.ability_id || link.ability_id;
    const techniqueId = (ability.technique_id || '').toUpperCase();
    const techniqueName = ability.technique_name || '';
    const tactic = ability.tactic || '';
    const abilityName = ability.name || '';
    const decodedCmd = decodeBase64Safe(link.command || '');
    const decodedOutput = decodeBase64Safe(link.output || '');
    const resultStatus = mapResult(link.status);
    const linkId = link.id || link.unique || `${abilityId}-${paw}`;

    const linkStart = parseCalderaDate(link.collect || link.decide, opStart);
    const linkEnd = parseCalderaDate(link.finish, link.collect ? new Date(linkStart.getTime() + 15000) : opEnd);

    parsedLinks.push({
      linkId,
      paw,
      hostname,
      pid: Number.isFinite(Number(link.pid)) ? Number(link.pid) : null,
      tactic,
      techniqueId,
      techniqueName,
      abilityId,
      abilityName,
      command: decodedCmd,
      keywords: extractCommandKeywords(decodedCmd),
      startMs: linkStart.getTime() - 3000,
      endMs: linkEnd.getTime() + 12000,
      resultStatus,
    });

    if (!techniqueId) continue;

    const exec = await Execution.findOneAndUpdate(
      { operationId, abilityId, hostname },
      {
        operationId,
        techniqueId,
        hostname,
        abilityId,
        result: resultStatus,
        output: decodedOutput,
        timestamp: link.finish ? new Date(link.finish) : new Date(),
      },
      { upsert: true, new: true }
    );

    const mappedStatus = resultStatus === 'success' ? 'successful' : resultStatus === 'failure' ? 'failed' : 'running';
    const updatedTech = await Technique.updateMany(
      { techniqueId, 'targets.hostname': hostname },
      {
        $set: {
          'targets.$.status': mappedStatus,
          'targets.$.operationId': operationId,
          'targets.$.abilityId': abilityId,
          'targets.$.timestamp': new Date(),
          'targets.$.result': exec.output || '',
        },
      }
    );

    if (updatedTech.matchedCount === 0) {
      await Technique.updateMany(
        { techniqueId, 'targets.hostname': { $ne: hostname } },
        {
          $push: {
            targets: {
              hostname,
              container: '',
              status: mappedStatus,
              operationId,
              abilityId,
              timestamp: new Date(),
              result: exec.output || '',
            },
          },
        }
      );
    }

    if (resultStatus === 'success') {
      await Evidence.create({
        techniqueId,
        hostname,
        operationId,
        type: 'caldera_link',
        filePath: `caldera://operations/${operationId}/links/${linkId}`,
      });
    }

    results.push({ techniqueId, tactic, abilityName, hostname, paw, result: resultStatus });

    if (globalIo) {
      globalIo.emit('technique-update', {
        techniqueId,
        hostname,
        status: mappedStatus,
        operationId,
      });
    }
  }

  // Attribute VM logs in the operation window via process tree + command matching
  const windowStart = new Date(opStart.getTime() - 15000);
  const windowEnd = new Date(opEnd.getTime() + 30000);
  const candidateHosts = Array.from(hostnamesInOp);
  const hostRegexes = candidateHosts.map((h) => new RegExp(`^${String(h).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));

  const logQuery = {
    $or: [
      { operationId },
      {
        timestamp: { $gte: windowStart, $lte: windowEnd },
        ...(hostRegexes.length > 0 ? { hostname: { $in: hostRegexes } } : {}),
        label: { $ne: 'normal' },
      },
    ],
  };

  const candidateLogs = await LogEvent.find(logQuery).sort({ timestamp: 1 }).lean();
  const attributedEventIds = new Map(); // event _id -> linkMeta

  for (const linkMeta of parsedLinks) {
    const linkHostLower = String(linkMeta.hostname || '').toLowerCase();
    const hostEvents = candidateLogs.filter((e) => String(e.hostname || '').toLowerCase() === linkHostLower);
    const attackPids = new Set();
    const attackGuids = new Set();

    if (linkMeta.pid) attackPids.add(linkMeta.pid);

    // Seed matches
    for (const evt of hostEvents) {
      if (matchesLinkSeed(evt, linkMeta, linkMeta.startMs, linkMeta.endMs)) {
        attributedEventIds.set(String(evt._id), linkMeta);
        if (evt.pid) attackPids.add(evt.pid);
        if (evt.processGuid) attackGuids.add(evt.processGuid);
      }
    }

    // Walk child/descendant processes (max 4 hops)
    let changed = true;
    let depth = 0;
    while (changed && depth < 4) {
      changed = false;
      depth++;
      for (const evt of hostEvents) {
        const evtMs = new Date(evt.timestamp).getTime();
        if (evtMs < linkMeta.startMs || evtMs > linkMeta.endMs) continue;
        const idStr = String(evt._id);
        if (attributedEventIds.has(idStr)) continue;

        const isDescendant =
          (evt.ppid && attackPids.has(evt.ppid)) ||
          (evt.pid && attackPids.has(evt.pid)) ||
          (evt.parentProcessGuid && attackGuids.has(evt.parentProcessGuid)) ||
          (evt.processGuid && attackGuids.has(evt.processGuid));

        if (isDescendant) {
          attributedEventIds.set(idStr, linkMeta);
          if (evt.pid) attackPids.add(evt.pid);
          if (evt.processGuid) attackGuids.add(evt.processGuid);
          changed = true;
        }
      }
    }
  }

  // Persist attack vs background labels in bulk
  const bulkOps = [];
  let attackLogsCount = 0;
  let backgroundLogsCount = 0;

  for (const evt of candidateLogs) {
    const idStr = String(evt._id);
    const matchedLink = attributedEventIds.get(idStr);

    if (matchedLink) {
      attackLogsCount++;
      bulkOps.push({
        updateOne: {
          filter: { _id: evt._id },
          update: {
            $set: {
              label: 'attack',
              operationId,
              linkId: matchedLink.linkId,
              tactic: matchedLink.tactic,
              techniqueId: matchedLink.techniqueId,
              techniqueName: matchedLink.techniqueName,
              abilityId: matchedLink.abilityId,
              abilityName: matchedLink.abilityName,
              attackCommand: matchedLink.command,
            },
          },
        },
      });
    } else if (evt.label !== 'attack' && evt.label !== 'normal') {
      backgroundLogsCount++;
      bulkOps.push({
        updateOne: {
          filter: { _id: evt._id },
          update: {
            $set: {
              label: 'background',
              operationId,
            },
          },
        },
      });
    }
  }

  if (bulkOps.length > 0) {
    await LogEvent.bulkWrite(bulkOps, { ordered: false });
  }

  return {
    operationId,
    correlated: results.length,
    linksAnalyzed: parsedLinks.length,
    attackLogsTagged: attackLogsCount,
    backgroundLogsTagged: backgroundLogsCount,
    results,
  };
}

module.exports = { correlateOperation, setIo, decodeBase64Safe, buildPawMap };
