const express = require('express');
const router = express.Router();
const { validationResult } = require('express-validator');
const { validateUpdateTargetStatus } = require('../middleware/validation');
const Technique = require('../models/Technique');
const { getTacticRank } = require('../utils/tactics');

// GET /api/techniques
router.get('/', async (req, res) => {
  try {
    const { tactic, platform, status, search, hostname } = req.query;
    const filter = {};

    if (tactic) filter.tacticId = tactic;
    if (platform) filter.platforms = platform;
    if (search) filter.name = { $regex: search, $options: 'i' };

    if (status && hostname) {
      filter['targets'] = {
        $elemMatch: { hostname, status },
      };
    } else if (status) {
      filter['targets.status'] = status;
    } else if (hostname) {
      filter['targets.hostname'] = hostname;
    }

    const techniques = await Technique.find(filter).sort({ matrixOrder: 1, name: 1 });
    techniques.sort((a, b) => {
      const diff = getTacticRank(a.tacticId) - getTacticRank(b.tacticId);
      if (diff !== 0) return diff;
      const orderDiff = (a.matrixOrder ?? 9999) - (b.matrixOrder ?? 9999);
      if (orderDiff !== 0) return orderDiff;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    res.json({ count: techniques.length, techniques });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/techniques/:id
router.get('/:id', async (req, res) => {
  try {
    const query = { techniqueId: req.params.id };
    if (req.query.tacticId) query.tacticId = req.query.tacticId;
    const technique = await Technique.findOne(query);
    if (!technique) return res.status(404).json({ error: 'Technique not found' });
    res.json(technique);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/techniques/:id/targets/:hostname
router.patch('/:id/targets/:hostname', validateUpdateTargetStatus, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

  try {
    const { id, hostname } = req.params;
    const { status, tacticId, operationId, abilityId, result, evidence } = req.body;

    const baseFilter = { techniqueId: id, ...(tacticId ? { tacticId } : {}) };
    const setPayload = {
      'targets.$.status': status,
      'targets.$.timestamp': new Date(),
      ...(operationId && { 'targets.$.operationId': operationId }),
      ...(abilityId && { 'targets.$.abilityId': abilityId }),
      ...(result && { 'targets.$.result': result }),
      ...(evidence && { 'targets.$.evidence': evidence }),
    };

    const updateRes = await Technique.updateMany(
      { ...baseFilter, 'targets.hostname': hostname },
      { $set: setPayload }
    );

    if (updateRes.matchedCount === 0) {
      await Technique.updateMany(
        { ...baseFilter, 'targets.hostname': { $ne: hostname } },
        {
          $push: {
            targets: { hostname, status, operationId, abilityId, result, evidence, timestamp: new Date() },
          },
        }
      );
    }

    const technique = await Technique.findOne(baseFilter);
    if (!technique) return res.status(404).json({ error: 'Technique not found' });
    res.json(technique);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
