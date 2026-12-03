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

    const techniques = await Technique.find(filter).sort({ name: 1, techniqueId: 1 });
    techniques.sort((a, b) => {
      const diff = getTacticRank(a.tacticId) - getTacticRank(b.tacticId);
      if (diff !== 0) return diff;
      const nameDiff = String(a.name || '').localeCompare(String(b.name || ''));
      if (nameDiff !== 0) return nameDiff;
      return String(a.techniqueId).localeCompare(String(b.techniqueId));
    });
    res.json({ count: techniques.length, techniques });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/techniques/:id
router.get('/:id', async (req, res) => {
  try {
    const technique = await Technique.findOne({ techniqueId: req.params.id });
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
    const { status, operationId, abilityId, result, evidence } = req.body;

    // Try to update existing target entry
    let technique = await Technique.findOneAndUpdate(
      { techniqueId: id, 'targets.hostname': hostname },
      {
        $set: {
          'targets.$.status': status,
          'targets.$.timestamp': new Date(),
          ...(operationId && { 'targets.$.operationId': operationId }),
          ...(abilityId && { 'targets.$.abilityId': abilityId }),
          ...(result && { 'targets.$.result': result }),
          ...(evidence && { 'targets.$.evidence': evidence }),
        },
      },
      { new: true }
    );

    // If target doesn't exist yet, push a new entry
    if (!technique) {
      technique = await Technique.findOneAndUpdate(
        { techniqueId: id },
        {
          $push: {
            targets: { hostname, status, operationId, abilityId, result, evidence, timestamp: new Date() },
          },
        },
        { new: true }
      );
    }

    if (!technique) return res.status(404).json({ error: 'Technique not found' });
    res.json(technique);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
