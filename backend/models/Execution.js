const mongoose = require('mongoose');

const executionSchema = new mongoose.Schema({
  operationId: { type: String, index: true },
  techniqueId: { type: String, index: true },
  hostname: { type: String, index: true },
  abilityId: String,
  result: {
    type: String,
    enum: ['success', 'failure', 'unknown'],
    default: 'unknown',
  },
  output: String,
  timestamp: { type: Date, index: true, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model('Execution', executionSchema);
