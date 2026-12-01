const express = require('express');
const router = express.Router();
const { validationResult } = require('express-validator');
const { validateCreateOperation } = require('../middleware/validation');
const calderaService = require('../services/calderaService');
const { correlateOperation } = require('../services/attackCorrelator');
const { invalidateSessionCache } = require('../services/logIngestor');
const Operation = require('../models/Operation');
const { v4: uuidv4 } = require('uuid');

function groupToCalderaGroup(group) {
  const mapping = {
    ubuntu: 'red',
    windows: 'red',
    Windows11: 'red',
    red: 'red',
  };
  return mapping[group] || group;
}

// GET /api/operations (pass ?sync=true to import operations started directly in CALDERA UI)
router.get('/', async (req, res) => {
  try {
    if (req.query.sync === 'true') {
      const calderaOps = await calderaService.getOperations();
      if (Array.isArray(calderaOps)) {
        for (const cOp of calderaOps) {
          if (!cOp.id) continue;
          await Operation.findOneAndUpdate(
            { operationId: cOp.id },
            {
              $set: {
                operationId: cOp.id,
                name: cOp.name || cOp.id,
                adversaryId: cOp.adversary?.adversary_id,
                adversaryName: cOp.adversary?.name,
                groups: cOp.group ? [cOp.group] : ['red'],
                status: cOp.state || 'finished',
                startTime: cOp.start ? new Date(cOp.start) : new Date(),
                endTime: cOp.finish ? new Date(cOp.finish) : undefined,
                calderaResponse: cOp,
              },
            },
            { upsert: true }
          );
        }
      }
    }

    const ops = await Operation.find().sort({ createdAt: -1 });
    res.json({ count: ops.length, operations: ops });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/operations
router.post('/', validateCreateOperation, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  const { name, adversaryId, groups, techniques = [] } = req.body;

  try {
    const createdOperations = [];

    for (const group of groups) {
      const calderaGroup = groupToCalderaGroup(group);
      const opName = groups.length > 1 ? `${name} [${group}]` : name;

      const calderaPayload = {
        name: opName,
        adversary: { adversary_id: adversaryId },
        group: calderaGroup,
        auto_close: false,
        state: 'running',
        planner: { id: 'atomic' },
      };

      const calderaResponse = await calderaService.createOperation(calderaPayload);
      const operationId = calderaResponse.id || calderaResponse.operation_id || uuidv4();

      const op = await Operation.create({
        operationId,
        name: opName,
        adversaryId,
        adversaryName: calderaResponse.adversary?.name,
        groups: [group],
        status: calderaResponse.error ? 'offline_queued' : (calderaResponse.state || 'running'),
        startTime: new Date(),
        techniques,
        calderaResponse,
      });

      createdOperations.push(op);
    }

    invalidateSessionCache();

    res.status(201).json({
      count: createdOperations.length,
      operations: createdOperations,
      message: groups.length > 1 ? `Created ${createdOperations.length} operations (one per group)` : 'Operation created',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/operations/:id
router.get('/:id', async (req, res) => {
  try {
    const dbOp = await Operation.findOne({ operationId: req.params.id });
    const calderaOp = await calderaService.getOperation(req.params.id);

    if (!dbOp && calderaOp.error) {
      return res.status(404).json({ error: 'Operation not found' });
    }

    res.json({
      db: dbOp,
      caldera: calderaOp.error ? null : calderaOp,
      calderaStatus: calderaOp.error ? 'offline' : 'online',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/operations/:id/correlate
router.post('/:id/correlate', async (req, res) => {
  try {
    const result = await correlateOperation(req.params.id);
    invalidateSessionCache();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
