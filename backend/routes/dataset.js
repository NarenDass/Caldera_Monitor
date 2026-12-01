const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const DatasetSession = require('../models/DatasetSession');
const LogEvent = require('../models/LogEvent');
const Operation = require('../models/Operation');
const { invalidateSessionCache } = require('../services/logIngestor');
const { correlateOperation } = require('../services/attackCorrelator');
const {
  getOperationBreakdown,
  saveOperationDataset,
  saveNormalBaselineDataset,
} = require('../services/datasetService');

// GET /api/dataset/overview
router.get('/overview', async (req, res) => {
  try {
    const [activeSession, sessions, operations, labelAgg, hostAgg] = await Promise.all([
      DatasetSession.findOne({ status: 'active' }).sort({ startTime: -1 }).lean(),
      DatasetSession.find().sort({ startTime: -1 }).limit(30).lean(),
      Operation.find().sort({ createdAt: -1 }).limit(50).lean(),
      LogEvent.aggregate([{ $group: { _id: '$label', count: { $sum: 1 } } }]),
      LogEvent.aggregate([
        { $group: { _id: { hostname: '$hostname', label: '$label' }, count: { $sum: 1 } } },
      ]),
    ]);

    const labelCounts = { normal: 0, attack: 0, background: 0, unclassified: 0 };
    for (const row of labelAgg) {
      if (row._id && labelCounts[row._id] !== undefined) {
        labelCounts[row._id] = row.count;
      }
    }

    const byHost = {};
    for (const row of hostAgg) {
      const host = row._id?.hostname || 'unknown';
      const lbl = row._id?.label || 'unclassified';
      if (!byHost[host]) byHost[host] = { normal: 0, attack: 0, background: 0, unclassified: 0, total: 0 };
      byHost[host][lbl] = (byHost[host][lbl] || 0) + row.count;
      byHost[host].total += row.count;
    }

    res.json({
      activeSession,
      labelCounts,
      byHost,
      sessions,
      operations,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/dataset/sessions/start
router.post('/sessions/start', async (req, res) => {
  try {
    const { name, mode = 'normal', operationId, notes = '' } = req.body;
    if (!['normal', 'attack'].includes(mode)) {
      return res.status(400).json({ error: 'mode must be "normal" or "attack"' });
    }

    // Stop any currently active session first
    await DatasetSession.updateMany(
      { status: 'active' },
      { $set: { status: 'stopped', endTime: new Date() } }
    );

    const session = await DatasetSession.create({
      sessionId: `sess-${uuidv4().slice(0, 8)}`,
      name: (name || `${mode}-collection-${new Date().toISOString().slice(0, 16)}`).trim(),
      mode,
      operationId: mode === 'attack' ? operationId : undefined,
      status: 'active',
      startTime: new Date(),
      notes,
    });

    invalidateSessionCache();
    res.status(201).json({ session });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/dataset/sessions/:sessionId/stop
router.post('/sessions/:sessionId/stop', async (req, res) => {
  try {
    const session = await DatasetSession.findOneAndUpdate(
      { sessionId: req.params.sessionId },
      { $set: { status: 'stopped', endTime: new Date() } },
      { new: true }
    );
    if (!session) return res.status(404).json({ error: 'Session not found' });

    // Retroactively ensure logs captured during a normal baseline window are tagged normal
    if (session.mode === 'normal') {
      await LogEvent.updateMany(
        {
          timestamp: { $gte: session.startTime, $lte: session.endTime },
          label: 'unclassified',
        },
        { $set: { label: 'normal', sessionId: session.sessionId } }
      );
    }

    invalidateSessionCache();
    res.json({ session });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/dataset/sessions/:sessionId/save
router.post('/sessions/:sessionId/save', async (req, res) => {
  try {
    const summary = await saveNormalBaselineDataset(req.params.sessionId);
    res.json({ message: 'Normal baseline dataset saved', summary });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/dataset/operations/:operationId/breakdown
router.get('/operations/:operationId/breakdown', async (req, res) => {
  try {
    if (req.query.refresh === 'true') {
      await correlateOperation(req.params.operationId);
    }
    const breakdown = await getOperationBreakdown(req.params.operationId);
    res.json(breakdown);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/dataset/operations/:operationId/save
router.post('/operations/:operationId/save', async (req, res) => {
  try {
    const correlation = await correlateOperation(req.params.operationId);
    const summary = await saveOperationDataset(req.params.operationId);
    res.json({
      message: 'Operation dataset separated and saved',
      correlation,
      summary,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/dataset/logs/:logId/label
router.patch('/logs/:logId/label', async (req, res) => {
  try {
    const { label, techniqueId, tactic, operationId } = req.body;
    if (!['normal', 'attack', 'background', 'unclassified'].includes(label)) {
      return res.status(400).json({ error: 'Invalid label' });
    }
    const update = { label };
    if (techniqueId !== undefined) update.techniqueId = techniqueId;
    if (tactic !== undefined) update.tactic = tactic;
    if (operationId !== undefined) update.operationId = operationId;

    const updated = await LogEvent.findByIdAndUpdate(req.params.logId, { $set: update }, { new: true });
    if (!updated) return res.status(404).json({ error: 'Log event not found' });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
