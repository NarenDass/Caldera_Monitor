const mongoose = require('mongoose');

const datasetSessionSchema = new mongoose.Schema({
  sessionId: { type: String, unique: true, required: true, index: true },
  name: { type: String, required: true },
  mode: {
    type: String,
    enum: ['normal', 'attack'],
    required: true,
    index: true,
  },
  operationId: { type: String, index: true },
  status: {
    type: String,
    enum: ['active', 'stopped'],
    default: 'active',
    index: true,
  },
  startTime: { type: Date, default: Date.now },
  endTime: Date,
  notes: String,
  savedPath: String,
  savedAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('DatasetSession', datasetSessionSchema);
