const calderaService = require('./calderaService');
const Execution = require('../models/Execution');
const Technique = require('../models/Technique');
const Evidence = require('../models/Evidence');

let globalIo = null;

function setIo(io) {
  globalIo = io;
}

function mapResult(status) {
  if (status === 0) return 'success';
  if (status === 1) return 'failure';
  return 'unknown';
}

async function correlateOperation(operationId) {
  console.log(`[attackCorrelator] Correlating operation: ${operationId}`);

  const links = await calderaService.getOperationResults(operationId);
  if (links.error) {
    console.warn('[attackCorrelator] Cannot fetch links:', links.error);
    return { error: links.error };
  }

  const results = [];

  for (const link of (Array.isArray(links) ? links : [])) {
    const {
      ability = {},
      paw,
      finish,
      output,
      status,
    } = link;

    const abilityId = ability.ability_id || link.ability_id;
    const techniqueId = ability.technique_id || ability.technique_tactic_id;

    if (!techniqueId) continue;

    const resultStatus = mapResult(status);

    // Upsert Execution record
    const exec = await Execution.findOneAndUpdate(
      { operationId, abilityId, hostname: paw },
      {
        operationId,
        techniqueId,
        hostname: paw,
        abilityId,
        result: resultStatus,
        output: output ? Buffer.from(output, 'base64').toString('utf8') : '',
        timestamp: finish ? new Date(finish) : new Date(),
      },
      { upsert: true, new: true }
    );

    // Update Technique target status
    await Technique.updateOne(
      { techniqueId, 'targets.hostname': paw },
      {
        $set: {
          'targets.$.status': resultStatus === 'success' ? 'successful' : resultStatus === 'failure' ? 'failed' : 'running',
          'targets.$.operationId': operationId,
          'targets.$.abilityId': abilityId,
          'targets.$.timestamp': new Date(),
          'targets.$.result': exec.output || '',
        },
      }
    );

    // Create Evidence
    if (resultStatus === 'success') {
      await Evidence.create({
        techniqueId,
        hostname: paw,
        operationId,
        type: 'caldera_link',
        filePath: `caldera://operations/${operationId}/links/${link.id}`,
      });
    }

    results.push({ techniqueId, hostname: paw, result: resultStatus });

    // Emit update
    if (globalIo) {
      globalIo.emit('technique-update', {
        techniqueId,
        hostname: paw,
        status: resultStatus,
        operationId,
      });
    }
  }

  return { correlated: results.length, results };
}

module.exports = { correlateOperation, setIo };
