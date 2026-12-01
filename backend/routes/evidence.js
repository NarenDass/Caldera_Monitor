const express = require('express');
const router = express.Router();
const Evidence = require('../models/Evidence');

// GET /api/evidence
router.get('/', async (req, res) => {
  try {
    const { techniqueId, hostname, operationId, type, limit = 100, skip = 0 } = req.query;
    const filter = {};
    if (techniqueId) filter.techniqueId = techniqueId;
    if (hostname) filter.hostname = hostname;
    if (operationId) filter.operationId = operationId;
    if (type) filter.type = type;

    const [records, total] = await Promise.all([
      Evidence.find(filter).sort({ timestamp: -1 }).skip(Number(skip)).limit(Number(limit)),
      Evidence.countDocuments(filter),
    ]);

    res.json({ total, count: records.length, evidence: records });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
